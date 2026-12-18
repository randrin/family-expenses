import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { Recurrence } from '../../entities/recurrence.entity.js';
import { CreateRecurrenceDto } from './dto/create-recurrence.dto.js';

export type RecurrenceView = {
  id: string;
  categoryId: string;
  assigneeUserId: string | null;
  amountMinor: number;
  day: number;
  startOn: string;
  endOn: string;
};

@Injectable()
export class RecurrencesService {
  constructor(
    @InjectRepository(Recurrence) private readonly recurrences: Repository<Recurrence>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
  ) {}

  async list(userId: string): Promise<RecurrenceView[]> {
    const membership = await this.requireActive(userId);
    const rows = await this.recurrences.find({
      where: { familyId: membership.familyId },
      order: { startOn: 'ASC', day: 'ASC' },
    });
    return rows.map((row) => this.toView(row));
  }

  async create(userId: string, dto: CreateRecurrenceDto): Promise<RecurrenceView> {
    const membership = await this.requireOwner(userId);
    if (dto.endMonth < dto.startMonth) throw new BadRequestException('End month is before the start month');
    const category = await this.categories.findOne({ where: { id: dto.categoryId, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();
    const assigneeUserId = await this.resolveAssignee(membership.familyId, dto.assigneeUserId);
    const saved = await this.recurrences.save(
      this.recurrences.create({
        familyId: membership.familyId,
        categoryId: category.id,
        assigneeUserId,
        amountMinor: dto.amountMinor,
        day: dto.day,
        startOn: `${dto.startMonth}-01`,
        endOn: `${dto.endMonth}-01`,
        createdByUserId: userId,
      }),
    );
    return this.toView(saved);
  }

  async remove(userId: string, id: string): Promise<{ removed: true }> {
    const membership = await this.requireOwner(userId);
    const recurrence = await this.recurrences.findOne({ where: { id, familyId: membership.familyId } });
    if (!recurrence) throw new NotFoundException();
    await this.recurrences.remove(recurrence);
    return { removed: true };
  }

  async generate(userId: string, year: number, month: number): Promise<{ created: number; skipped: number }> {
    const membership = await this.requireActive(userId);
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const start = monthStamp(year, month);
    const end = nextMonthStamp(year, month);
    const today = todayStamp();
    const rows = await this.recurrences.find({ where: { familyId: membership.familyId } });
    let created = 0;
    let skipped = 0;

    for (const recurrence of rows) {
      if (!covers(recurrence, start)) continue;
      const spentOn = occurrenceDate(year, month, recurrence.day);
      if (spentOn > today) {
        skipped += 1;
        continue;
      }
      if (recurrence.assigneeUserId) {
        const member = await this.memberships.findOne({
          where: { userId: recurrence.assigneeUserId, familyId: membership.familyId, leftAt: IsNull() },
        });
        if (!member) {
          skipped += 1;
          continue;
        }
      }
      const existing = await this.expenses
        .createQueryBuilder('expense')
        .where('expense.recurrenceId = :recurrenceId', { recurrenceId: recurrence.id })
        .andWhere('expense.status = :status', { status: 'posted' })
        .andWhere('expense.spentOn >= :start', { start })
        .andWhere('expense.spentOn < :end', { end })
        .getOne();
      if (existing) {
        skipped += 1;
        continue;
      }
      try {
        await this.expenses.save(
          this.expenses.create({
            familyId: membership.familyId,
            categoryId: recurrence.categoryId,
            authorUserId: userId,
            assigneeUserId: recurrence.assigneeUserId,
            amountMinor: recurrence.amountMinor,
            currency: family.currency,
            spentOn,
            status: 'posted',
            note: null,
            recurrenceId: recurrence.id,
            voidedAt: null,
          }),
        );
        created += 1;
      } catch (error) {
        if (isUniqueViolation(error)) {
          skipped += 1;
          continue;
        }
        throw error;
      }
    }

    return { created, skipped };
  }

  private async resolveAssignee(familyId: string, assigneeUserId: string | null | undefined): Promise<string | null> {
    if (!assigneeUserId) return null;
    const member = await this.memberships.findOne({ where: { userId: assigneeUserId, familyId, leftAt: IsNull() } });
    if (!member) throw new BadRequestException('This member is not part of the household.');
    return assigneeUserId;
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

  private toView(recurrence: Recurrence): RecurrenceView {
    return {
      id: recurrence.id,
      categoryId: recurrence.categoryId,
      assigneeUserId: recurrence.assigneeUserId,
      amountMinor: recurrence.amountMinor,
      day: recurrence.day,
      startOn: String(recurrence.startOn).slice(0, 10),
      endOn: String(recurrence.endOn).slice(0, 10),
    };
  }
}

function covers(recurrence: { startOn: string; endOn: string }, start: string): boolean {
  return String(recurrence.startOn).slice(0, 10) <= start && String(recurrence.endOn).slice(0, 10) >= start;
}

function monthStamp(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

function nextMonthStamp(year: number, month: number): string {
  return month === 12 ? `${year + 1}-01-01` : monthStamp(year, month + 1);
}

function occurrenceDate(year: number, month: number, day: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const clamped = Math.min(day, last);
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

function todayStamp(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { code?: string; driverError?: { code?: string } };
  return (candidate.code ?? candidate.driverError?.code) === '23505';
}
