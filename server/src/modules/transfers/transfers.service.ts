import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { Category, type CategoryGroup } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { parseWorkbook } from '../../workbook/parse-expenses.js';
import { writeXlsx } from '../../workbook/xlsx.js';
import { CarryBalanceDto } from './dto/carry-balance.dto.js';
import { ImportWorkbookDto } from './dto/import-workbook.dto.js';

const DEFICIT_CATEGORY = 'Deficit Annee Precedent';
const GROUP_COLOR: Record<CategoryGroup, string> = {
  income: '#0f766e',
  fixed: '#1d4ed8',
  flexible: '#0369a1',
  extra: '#b45309',
  savings: '#7c3aed',
  tontine: '#be123c',
  investment: '#334155',
};
const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

@Injectable()
export class TransfersService {
  constructor(
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async preview(userId: string, content: string) {
    const membership = await this.requireOwner(userId);
    const parsed = this.read(content);
    const existing = await this.categories.find({ where: { familyId: membership.familyId } });
    const known = new Set(existing.map((category) => normalize(category.name)));
    return {
      years: [...new Set(parsed.movements.map((row) => row.year))].sort(),
      assignees: parsed.assignees,
      categories: parsed.categories.map((category) => ({ ...category, existing: known.has(normalize(category.name)) })),
      movements: parsed.movements.length,
      skippedRef: parsed.skippedRef,
    };
  }

  async import(userId: string, dto: ImportWorkbookDto) {
    const membership = await this.requireOwner(userId);
    const parsed = this.read(dto.content);
    const mapped = new Map(dto.mapping.map((item) => [item.label, item.userId ?? null]));
    for (const label of parsed.assignees) {
      if (!mapped.has(label)) throw new BadRequestException('Assignee is not mapped');
    }
    for (const user of mapped.values()) {
      if (!user) continue;
      const member = await this.memberships.findOne({ where: { userId: user, familyId: membership.familyId, leftAt: IsNull() } });
      if (!member) throw new BadRequestException('This member is not part of the household.');
    }
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    return this.dataSource.transaction(async (manager) => {
      const categories = await manager.find(Category, { where: { familyId: membership.familyId } });
      const byName = new Map(categories.map((category) => [normalize(category.name), category]));
      let categoriesCreated = 0;
      for (const row of parsed.categories) {
        if (byName.has(normalize(row.name))) continue;
        const saved = await manager.save(
          manager.create(Category, {
            familyId: membership.familyId,
            name: row.name,
            color: GROUP_COLOR[row.group],
            direction: row.direction,
            group: row.group,
            parentId: null,
            createdByUserId: userId,
          }),
        );
        byName.set(normalize(row.name), saved);
        categoriesCreated += 1;
      }
      const years = parsed.movements.map((row) => row.year);
      const existing = await manager
        .createQueryBuilder(Expense, 'expense')
        .where('expense.familyId = :familyId', { familyId: membership.familyId })
        .andWhere('expense.status = :status', { status: 'posted' })
        .andWhere('expense.spentOn >= :start', { start: `${Math.min(...years)}-01-01` })
        .andWhere('expense.spentOn < :end', { end: `${Math.max(...years) + 1}-01-01` })
        .getMany();
      const posted = new Set(existing.map((row) => movementKey(row.categoryId, row.assigneeUserId, String(row.spentOn).slice(0, 7))));
      const today = todayStamp();
      let created = 0;
      let skipped = 0;
      for (const row of parsed.movements) {
        const category = byName.get(normalize(row.category));
        if (!category) continue;
        const spentOn = `${row.year}-${String(row.month).padStart(2, '0')}-01`;
        const assigneeUserId = mapped.get(row.assignee) ?? null;
        if (spentOn > today || posted.has(movementKey(category.id, assigneeUserId, spentOn.slice(0, 7)))) {
          skipped += 1;
          continue;
        }
        await manager.save(
          manager.create(Expense, {
            familyId: membership.familyId,
            categoryId: category.id,
            authorUserId: userId,
            assigneeUserId,
            amountMinor: row.amountMinor,
            currency: family.currency,
            spentOn,
            status: 'posted',
            note: 'import',
            recurrenceId: null,
            voidedAt: null,
          }),
        );
        posted.add(movementKey(category.id, assigneeUserId, spentOn.slice(0, 7)));
        created += 1;
      }
      return { created, skipped, categoriesCreated, skippedRef: parsed.skippedRef };
    });
  }

  async carry(userId: string, dto: CarryBalanceDto) {
    const membership = await this.requireOwner(userId);
    const spentOn = `${dto.year}-01-01`;
    if (spentOn > todayStamp()) throw new BadRequestException('Date is in the future');
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const totals = await this.dataSource.query<{ direction: 'in' | 'out'; total: string }[]>(
      `SELECT category.direction AS direction, COALESCE(SUM(expense."amountMinor"), 0)::text AS total
       FROM expenses expense
       JOIN categories category ON category.id = expense."categoryId"
       WHERE expense."familyId" = $1 AND expense.status = 'posted'
         AND expense."spentOn" >= $2 AND expense."spentOn" < $3
       GROUP BY category.direction`,
      [membership.familyId, `${dto.year - 1}-01-01`, `${dto.year}-01-01`],
    );
    const income = Number(totals.find((row) => row.direction === 'in')?.total ?? 0);
    const outflow = Number(totals.find((row) => row.direction === 'out')?.total ?? 0);
    const balanceMinor = income - outflow;
    if (balanceMinor >= 0) return { carried: false, already: false, balanceMinor, amountMinor: 0 };
    return this.dataSource.transaction(async (manager) => {
      let category = await manager.findOne(Category, { where: { familyId: membership.familyId, name: DEFICIT_CATEGORY } });
      if (!category) {
        category = await manager.save(
          manager.create(Category, {
            familyId: membership.familyId,
            name: DEFICIT_CATEGORY,
            color: GROUP_COLOR.flexible,
            direction: 'out',
            group: 'flexible',
            parentId: null,
            createdByUserId: userId,
          }),
        );
      }
      const existing = await manager
        .createQueryBuilder(Expense, 'expense')
        .where('expense.familyId = :familyId', { familyId: membership.familyId })
        .andWhere('expense.categoryId = :categoryId', { categoryId: category.id })
        .andWhere('expense.status = :status', { status: 'posted' })
        .andWhere('expense.spentOn >= :start AND expense.spentOn < :end', { start: spentOn, end: `${dto.year}-02-01` })
        .getOne();
      if (existing) return { carried: false, already: true, balanceMinor, amountMinor: 0 };
      const amountMinor = -balanceMinor;
      await manager.save(
        manager.create(Expense, {
          familyId: membership.familyId,
          categoryId: category.id,
          authorUserId: userId,
          assigneeUserId: null,
          amountMinor,
          currency: family.currency,
          spentOn,
          status: 'posted',
          note: 'carry',
          recurrenceId: null,
          voidedAt: null,
        }),
      );
      return { carried: true, already: false, balanceMinor, amountMinor };
    });
  }

  async export(userId: string, year: number, locale: string) {
    const membership = await this.requireActive(userId);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new BadRequestException('Year is invalid');
    const [categories, members] = await Promise.all([
      this.categories.find({ where: { familyId: membership.familyId }, order: { name: 'ASC' } }),
      this.memberships.find({ where: { familyId: membership.familyId, leftAt: IsNull() } }),
    ]);
    const people = members.length === 0 ? [] : await this.users.find({ where: { id: In(members.map((member) => member.userId)) } });
    const names = new Map(people.map((person) => [person.id, personName(person)]));
    const rows = await this.expenses
      .createQueryBuilder('expense')
      .select('expense.categoryId', 'categoryId')
      .addSelect('expense.assigneeUserId', 'assigneeUserId')
      .addSelect('EXTRACT(MONTH FROM expense.spentOn)::int', 'month')
      .addSelect('SUM(expense.amountMinor)::int', 'amountMinor')
      .where('expense.familyId = :familyId', { familyId: membership.familyId })
      .andWhere('expense.status = :status', { status: 'posted' })
      .andWhere('expense.spentOn >= :start', { start: `${year}-01-01` })
      .andWhere('expense.spentOn < :end', { end: `${year + 1}-01-01` })
      .groupBy('expense.categoryId')
      .addGroupBy('expense.assigneeUserId')
      .addGroupBy('EXTRACT(MONTH FROM expense.spentOn)')
      .getRawMany<{ categoryId: string; assigneeUserId: string | null; month: number; amountMinor: number }>();
    const byKey = new Map<string, number[]>();
    for (const row of rows) {
      const key = `${row.categoryId}|${row.assigneeUserId ?? ''}`;
      const months = byKey.get(key) ?? Array.from({ length: 12 }, () => 0);
      if (row.month >= 1 && row.month <= 12) months[row.month - 1] += Number(row.amountMinor);
      byKey.set(key, months);
    }
    const french = locale !== 'en';
    const monthNames = french ? MONTHS_FR : MONTHS_EN;
    const header = [french ? 'Catégorie' : 'Category', french ? 'Affectataire' : 'Assignee', ...monthNames, french ? 'Total' : 'Total', french ? 'Moyenne' : 'Average'];
    const income = Array.from({ length: 12 }, () => 0);
    const outflow = Array.from({ length: 12 }, () => 0);
    const lines: (string | number | null)[][] = [header];
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const keys = [...byKey.keys()].sort((left, right) => {
      const [leftCategory, leftAssignee] = left.split('|');
      const [rightCategory, rightAssignee] = right.split('|');
      const byCategory = (categoryById.get(leftCategory ?? '')?.name ?? '').localeCompare(categoryById.get(rightCategory ?? '')?.name ?? '');
      return byCategory || (leftAssignee ?? '').localeCompare(rightAssignee ?? '');
    });
    for (const key of keys) {
      const [categoryId, assigneeId] = key.split('|');
      const category = categoryById.get(categoryId ?? '');
      const months = byKey.get(key) ?? Array.from({ length: 12 }, () => 0);
      const target = category?.direction === 'in' ? income : outflow;
      months.forEach((amount, index) => {
        target[index] = (target[index] ?? 0) + amount;
      });
      const total = months.reduce((sum, amount) => sum + amount, 0);
      lines.push([
        category?.name ?? categoryId ?? '',
        assigneeId ? (names.get(assigneeId) ?? assigneeId) : 'General',
        ...months.map((amount) => amount / 100),
        total / 100,
        Math.round(total / 12) / 100,
      ]);
    }
    const summary = (label: string, months: number[]) => {
      const total = months.reduce((sum, amount) => sum + amount, 0);
      return [label, '', ...months.map((amount) => amount / 100), total / 100, Math.round(total / 12) / 100];
    };
    lines.push(summary(french ? 'Entrées' : 'Income', income), summary(french ? 'Sorties' : 'Spending', outflow));
    return { filename: `foyer-${year}.xlsx`, buffer: writeXlsx([{ name: String(year), rows: lines }]) };
  }

  private read(content: string) {
    const buffer = Buffer.from(content, 'base64');
    if (buffer.length === 0 || buffer.length > 8_000_000) throw new BadRequestException('Workbook is invalid');
    try {
      return parseWorkbook(buffer);
    } catch (error) {
      if (error instanceof Error && error.message === 'Workbook is invalid') throw new BadRequestException('Workbook is invalid');
      throw error;
    }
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

function movementKey(categoryId: string, assigneeUserId: string | null, month: string): string {
  return `${categoryId}|${assigneeUserId ?? ''}|${month}`;
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().trim();
}

function personName(person: Pick<User, 'firstName' | 'lastName' | 'displayName'>): string {
  const named = [person.lastName, person.firstName].map((part) => part.trim()).filter(Boolean).join(' ');
  return named || person.displayName;
}

function todayStamp(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
