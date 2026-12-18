import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { SpendingLimit, type LimitPeriod } from '../../entities/spending-limit.entity.js';
import { CreateSpendingLimitDto } from './dto/create-spending-limit.dto.js';
import { UpdateSpendingLimitDto } from './dto/update-spending-limit.dto.js';

const UNIQUE_LIMIT = 'UQ_spending_limits_family_category_period';

export type LimitStatus = 'ok' | 'near' | 'over';

export type LimitView = {
  id: string;
  categoryId: string;
  period: LimitPeriod;
  amountMinor: number;
  alertPercent: number;
  spentMinor: number;
  usedPercent: number;
  status: LimitStatus;
};

export type LimitsView = {
  year: number;
  month: number;
  items: LimitView[];
};

@Injectable()
export class LimitsService {
  constructor(
    @InjectRepository(SpendingLimit)
    private readonly limits: Repository<SpendingLimit>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Expense)
    private readonly expenses: Repository<Expense>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
  ) {}

  async list(userId: string, yearText?: string, monthText?: string): Promise<LimitsView> {
    const membership = await this.requireActive(userId);
    const period = resolvePeriod(yearText, monthText);
    const rows = await this.limits.find({ where: { familyId: membership.familyId }, order: { createdAt: 'ASC' } });
    return { ...period, items: await this.present(membership.familyId, rows, period) };
  }

  async create(userId: string, dto: CreateSpendingLimitDto): Promise<LimitView> {
    const membership = await this.requireOwner(userId);
    const category = await this.categories.findOne({ where: { id: dto.categoryId, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();
    if (category.direction !== 'out') throw new BadRequestException('Limit is only for an outflow');
    try {
      const saved = await this.limits.save(
        this.limits.create({
          familyId: membership.familyId,
          categoryId: category.id,
          period: dto.period,
          amountMinor: dto.amountMinor,
          alertPercent: dto.alertPercent ?? 80,
          createdByUserId: userId,
        }),
      );
      const [view] = await this.present(membership.familyId, [saved], resolvePeriod());
      if (!view) throw new NotFoundException();
      return view;
    } catch (error) {
      if (isUniqueViolation(error, UNIQUE_LIMIT)) throw new ConflictException('Limit already exists');
      throw error;
    }
  }

  async update(userId: string, id: string, dto: UpdateSpendingLimitDto): Promise<LimitView> {
    const membership = await this.requireOwner(userId);
    const limit = await this.limits.findOne({ where: { id, familyId: membership.familyId } });
    if (!limit) throw new NotFoundException();
    if (dto.amountMinor !== undefined) limit.amountMinor = dto.amountMinor;
    if (dto.alertPercent !== undefined) limit.alertPercent = dto.alertPercent;
    const saved = await this.limits.save(limit);
    const [view] = await this.present(membership.familyId, [saved], resolvePeriod());
    if (!view) throw new NotFoundException();
    return view;
  }

  async remove(userId: string, id: string): Promise<{ removed: true }> {
    const membership = await this.requireOwner(userId);
    const limit = await this.limits.findOne({ where: { id, familyId: membership.familyId } });
    if (!limit) throw new NotFoundException();
    await this.limits.remove(limit);
    return { removed: true };
  }

  private async present(familyId: string, rows: SpendingLimit[], period: { year: number; month: number }): Promise<LimitView[]> {
    if (rows.length === 0) return [];
    const categories = await this.categories.find({ where: { id: In(rows.map((row) => row.categoryId)), familyId } });
    const outflow = new Map(categories.filter((category) => category.direction === 'out').map((category) => [category.id, category]));
    const active = rows.filter((row) => outflow.has(row.categoryId));
    const spent = await this.spent(familyId, active, period);
    const items = active.map((row) => {
      const spentMinor = spent.get(`${row.period}:${row.categoryId}`) ?? 0;
      const category = outflow.get(row.categoryId);
      return {
        id: row.id,
        categoryId: row.categoryId,
        period: row.period,
        amountMinor: row.amountMinor,
        alertPercent: row.alertPercent,
        spentMinor,
        usedPercent: row.amountMinor === 0 ? 0 : Math.round((spentMinor * 100) / row.amountMinor),
        status: limitStatus(spentMinor, row.amountMinor, row.alertPercent),
        name: category?.name ?? '',
      };
    });
    const rank: Record<LimitStatus, number> = { over: 0, near: 1, ok: 2 };
    items.sort((left, right) => rank[left.status] - rank[right.status] || left.name.localeCompare(right.name, 'fr'));
    return items.map(({ name: _name, ...view }) => view);
  }

  private async spent(familyId: string, rows: SpendingLimit[], period: { year: number; month: number }): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    for (const scope of ['month', 'year'] as const) {
      const ids = rows.filter((row) => row.period === scope).map((row) => row.categoryId);
      if (ids.length === 0) continue;
      const window = scope === 'month' ? monthWindow(period.year, period.month) : yearWindow(period.year);
      const raw = await this.expenses
        .createQueryBuilder('expense')
        .select('expense.categoryId', 'categoryId')
        .addSelect('SUM(expense.amountMinor)::int', 'total')
        .where('expense.familyId = :familyId', { familyId })
        .andWhere('expense.status = :status', { status: 'posted' })
        .andWhere('expense.categoryId IN (:...ids)', { ids })
        .andWhere('expense.spentOn >= :start', { start: window.start })
        .andWhere('expense.spentOn < :end', { end: window.end })
        .groupBy('expense.categoryId')
        .getRawMany<{ categoryId: string; total: string | number }>();
      for (const row of raw) totals.set(`${scope}:${row.categoryId}`, Number(row.total) || 0);
    }
    return totals;
  }

  private async requireActive(userId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    return membership;
  }

  private async requireOwner(userId: string): Promise<Membership> {
    const membership = await this.requireActive(userId);
    if (membership.role !== 'owner') throw new ForbiddenException('Owner role required');
    return membership;
  }
}

export function limitStatus(spentMinor: number, amountMinor: number, alertPercent: number): LimitStatus {
  if (spentMinor >= amountMinor) return 'over';
  if (spentMinor * 100 >= amountMinor * alertPercent) return 'near';
  return 'ok';
}

function resolvePeriod(yearText?: string, monthText?: string): { year: number; month: number } {
  if (yearText === undefined && monthText === undefined) {
    const today = todayStamp();
    return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  }
  if (!yearText || !monthText || !/^\d{4}$/.test(yearText) || !/^\d{1,2}$/.test(monthText)) {
    throw new BadRequestException('Year is invalid');
  }
  const year = Number(yearText);
  const month = Number(monthText);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new BadRequestException('Year is invalid');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new BadRequestException('Month is invalid');
  return { year, month };
}

function monthWindow(year: number, month: number): { start: string; end: string } {
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    start: `${year}-${String(month).padStart(2, '0')}-01`,
    end: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
  };
}

function yearWindow(year: number): { start: string; end: string } {
  return { start: `${year}-01-01`, end: `${year + 1}-01-01` };
}

function todayStamp(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { code?: string; constraint?: string; driverError?: { code?: string; constraint?: string } };
  const code = candidate.code ?? candidate.driverError?.code;
  const name = candidate.constraint ?? candidate.driverError?.constraint;
  return code === '23505' && name === constraint;
}
