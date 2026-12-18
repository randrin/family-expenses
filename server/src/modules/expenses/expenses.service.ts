import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { CategoryLayout } from '../../entities/category-layout.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { ListExpensesDto } from './dto/list-expenses.dto.js';

export type LedgerCell = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number;
  amountMinor: number;
};

export type LedgerView = {
  year: number;
  currency: string;
  cells: LedgerCell[];
};

type LedgerRaw = {
  categoryId: string;
  assigneeUserId: string | null;
  month: number | string;
  amountMinor: number | string;
};

export type ExpenseView = {
  id: string;
  categoryId: string;
  assigneeUserId: string | null;
  amountMinor: number;
  currency: string;
  spentOn: string;
  status: Expense['status'];
  note: string | null;
  authorUserId: string;
  recurrenceId: string | null;
  voidedAt: string | null;
};

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(CategoryLayout) private readonly layouts: Repository<CategoryLayout>,
  ) {}

  async create(userId: string, dto: CreateExpenseDto): Promise<ExpenseView> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    if (!isCalendarDate(dto.spentOn)) throw new BadRequestException('Date is invalid');
    if (dto.spentOn > todayStamp()) throw new BadRequestException('Date is in the future');

    const category = await this.categories.findOne({ where: { id: dto.categoryId, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();
    if (!category.parentId) throw new BadRequestException('Only a subcategory can receive an amount');
    if (dto.assigneeUserId !== userId) {
      throw new ForbiddenException('Only your own row can receive an amount');
    }
    const placement = await this.layouts.findOne({
      where: { familyId: membership.familyId, categoryId: category.id, memberUserId: userId },
    });
    if (!placement) throw new ForbiddenException('Only your own row can receive an amount');

    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const { start, end } = monthBounds(dto.spentOn);
    const posted = (
      await this.expenses.find({
        where: {
          familyId: membership.familyId,
          categoryId: category.id,
          status: 'posted',
          assigneeUserId: dto.assigneeUserId ?? IsNull(),
        },
      })
    ).filter((row) => {
      const day = row.spentOn.slice(0, 10);
      return day >= start && day < end;
    });
    if (posted.length === 1 && posted[0].amountMinor === dto.amountMinor) {
      return this.toView(posted[0]);
    }
    if (posted.length > 0) {
      await this.expenses.update({ id: In(posted.map((row) => row.id)) }, { status: 'void', voidedAt: new Date() });
    }
    if (dto.amountMinor === 0) {
      return {
        id: posted[0]?.id ?? category.id,
        categoryId: category.id,
        assigneeUserId: dto.assigneeUserId ?? null,
        amountMinor: 0,
        currency: family.currency,
        spentOn: dto.spentOn,
        status: 'posted',
        note: null,
        authorUserId: userId,
        recurrenceId: null,
        voidedAt: null,
      };
    }

    const saved = await this.expenses.save(
      this.expenses.create({
        familyId: membership.familyId,
        categoryId: category.id,
        authorUserId: userId,
        assigneeUserId: dto.assigneeUserId ?? null,
        amountMinor: dto.amountMinor,
        currency: family.currency,
        spentOn: dto.spentOn,
        status: 'posted',
        note: null,
        voidedAt: null,
      }),
    );
    return this.toView(saved);
  }

  async record(userId: string, dto: CreateExpenseDto): Promise<ExpenseView> {
    const membership = await this.requireMembership(userId);
    this.assertDate(dto.spentOn);
    if (dto.amountMinor <= 0) throw new BadRequestException('Amount is invalid');

    const category = await this.categories.findOne({ where: { id: dto.categoryId, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();
    const assigneeUserId = await this.resolveAssignee(membership.familyId, userId, dto.assigneeUserId);
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const saved = await this.expenses.save(
      this.expenses.create({
        familyId: membership.familyId,
        categoryId: category.id,
        authorUserId: userId,
        assigneeUserId,
        amountMinor: dto.amountMinor,
        currency: family.currency,
        spentOn: dto.spentOn,
        status: 'posted',
        note: dto.note?.trim() ? dto.note.trim() : null,
        voidedAt: null,
      }),
    );
    return this.toView(saved);
  }

  async list(userId: string, query: ListExpensesDto): Promise<ExpenseView[]> {
    const membership = await this.requireMembership(userId);
    if (query.categoryId) {
      const category = await this.categories.findOne({ where: { id: query.categoryId, familyId: membership.familyId } });
      if (!category) throw new NotFoundException();
    }
    if (query.assignee) await this.assertKnownAssignee(membership.familyId, query.assignee);

    const rows = this.expenses
      .createQueryBuilder('expense')
      .where('expense.familyId = :familyId', { familyId: membership.familyId })
      .orderBy('expense.spentOn', 'DESC')
      .addOrderBy('expense.createdAt', 'DESC');
    if (query.year && query.month) {
      const { start, end } = monthBounds(`${query.year}-${String(query.month).padStart(2, '0')}-01`);
      rows.andWhere('expense.spentOn >= :start AND expense.spentOn < :end', { start, end });
    } else if (query.year) {
      rows.andWhere('expense.spentOn >= :start AND expense.spentOn < :end', {
        start: `${query.year}-01-01`,
        end: `${query.year + 1}-01-01`,
      });
    } else if (query.month) {
      rows.andWhere('EXTRACT(MONTH FROM expense.spentOn)::int = :month', { month: query.month });
    }
    if (query.categoryId) rows.andWhere('expense.categoryId = :categoryId', { categoryId: query.categoryId });
    if (query.assignee === 'general') rows.andWhere('expense.assigneeUserId IS NULL');
    else if (query.assignee) rows.andWhere('expense.assigneeUserId = :assignee', { assignee: query.assignee });
    if (query.status) rows.andWhere('expense.status = :status', { status: query.status });
    return (await rows.getMany()).map((row) => this.toView(row));
  }

  async void(userId: string, expenseId: string): Promise<ExpenseView> {
    const membership = await this.requireMembership(userId);
    const expense = await this.expenses.findOne({ where: { id: expenseId } });
    if (!expense || expense.familyId !== membership.familyId) throw new NotFoundException();
    if (expense.status === 'void') throw new ConflictException('Movement is already void');
    if (expense.authorUserId !== userId && membership.role !== 'owner') {
      throw new ForbiddenException('Only the author or an administrator can cancel this movement');
    }
    expense.status = 'void';
    expense.voidedAt = new Date();
    return this.toView(await this.expenses.save(expense));
  }

  private async requireMembership(userId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    return membership;
  }

  private assertDate(spentOn: string) {
    if (!isCalendarDate(spentOn)) throw new BadRequestException('Date is invalid');
    if (spentOn > todayStamp()) throw new BadRequestException('Date is in the future');
  }

  private async assertKnownAssignee(familyId: string, assignee: string) {
    if (assignee === 'general') return;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignee)) {
      throw new BadRequestException('Assignee is invalid');
    }
    const member = await this.memberships.findOne({ where: { userId: assignee, familyId, leftAt: IsNull() } });
    if (!member) throw new NotFoundException();
  }

  private async resolveAssignee(familyId: string, userId: string, assigneeUserId: string | null | undefined): Promise<string | null> {
    const assignee = assigneeUserId === undefined ? userId : assigneeUserId;
    if (!assignee) return null;
    const member = await this.memberships.findOne({ where: { userId: assignee, familyId, leftAt: IsNull() } });
    if (!member) throw new BadRequestException('This member is not part of the household.');
    return assignee;
  }

  private toView(expense: Expense): ExpenseView {
    return {
      id: expense.id,
      categoryId: expense.categoryId,
      assigneeUserId: expense.assigneeUserId,
      amountMinor: expense.amountMinor,
      currency: expense.currency.trim(),
      spentOn: String(expense.spentOn).slice(0, 10),
      status: expense.status,
      note: expense.note,
      authorUserId: expense.authorUserId,
      recurrenceId: expense.recurrenceId ?? null,
      voidedAt: expense.voidedAt ? new Date(expense.voidedAt).toISOString() : null,
    };
  }

  async ledger(userId: string, year: number, query: { categoryId?: string; assignee?: string } = {}): Promise<LedgerView> {
    const membership = await this.memberships.findOne({ where: { userId, leftAt: IsNull() } });
    if (!membership) throw new ForbiddenException('No active family');
    if (query.categoryId) {
      const category = await this.categories.findOne({ where: { id: query.categoryId, familyId: membership.familyId } });
      if (!category) throw new NotFoundException();
    }
    if (query.assignee) await this.assertKnownAssignee(membership.familyId, query.assignee);
    const family = await this.families.findOneByOrFail({ id: membership.familyId });
    const rows = this.expenses
      .createQueryBuilder('expense')
      .select('expense.categoryId', 'categoryId')
      .addSelect('expense.assigneeUserId', 'assigneeUserId')
      .addSelect('EXTRACT(MONTH FROM expense.spentOn)::int', 'month')
      .addSelect('SUM(expense.amountMinor)::int', 'amountMinor')
      .where('expense.familyId = :familyId', { familyId: membership.familyId })
      .andWhere('expense.status = :status', { status: 'posted' })
      .andWhere('expense.spentOn >= :start', { start: `${year}-01-01` })
      .andWhere('expense.spentOn < :end', { end: `${year + 1}-01-01` });
    if (query.categoryId) {
      rows.andWhere(
        '(expense.categoryId = :categoryId OR expense.categoryId IN (SELECT id FROM categories WHERE "parentId" = :categoryId AND "familyId" = :familyId))',
        { categoryId: query.categoryId, familyId: membership.familyId },
      );
    }
    if (query.assignee === 'general') rows.andWhere('expense.assigneeUserId IS NULL');
    else if (query.assignee) rows.andWhere('expense.assigneeUserId = :assignee', { assignee: query.assignee });
    const raw = await rows
      .groupBy('expense.categoryId')
      .addGroupBy('expense.assigneeUserId')
      .addGroupBy('EXTRACT(MONTH FROM expense.spentOn)')
      .getRawMany<LedgerRaw>();

    return {
      year,
      currency: family.currency,
      cells: raw.map((row) => ({
        categoryId: row.categoryId,
        assigneeUserId: row.assigneeUserId ?? null,
        month: Number(row.month),
        amountMinor: Number(row.amountMinor),
      })),
    };
  }
}

function monthBounds(spentOn: string): { start: string; end: string } {
  const year = Number(spentOn.slice(0, 4));
  const month = Number(spentOn.slice(5, 7));
  const start = `${spentOn.slice(0, 7)}-01`;
  const end = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  return { start, end };
}

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function todayStamp(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
