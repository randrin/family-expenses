import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { Category, type CategoryDirection, type CategoryGroup } from '../../entities/category.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

const NAME_CONSTRAINT = 'UQ_categories_family_name';

export type CategoryView = {
  id: string;
  name: string;
  color: string;
  direction: CategoryDirection;
  group: CategoryGroup;
  parentId: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async list(userId: string): Promise<CategoryView[]> {
    const membership = await this.requireActive(userId);
    const rows = await this.categories.find({
      where: { familyId: membership.familyId },
      order: { name: 'ASC' },
    });
    const names = await this.creatorNames(rows.map((row) => row.createdByUserId));
    return rows.map((row) => this.toView(row, names));
  }

  async create(userId: string, dto: CreateCategoryDto): Promise<CategoryView> {
    const membership = await this.requireOwner(userId);
    const placed = await this.place(membership.familyId, dto);
    try {
      const saved = await this.categories.save(
        this.categories.create({
          familyId: membership.familyId,
          name: dto.name,
          color: placed.color,
          direction: placed.direction,
          group: placed.group,
          parentId: placed.parentId,
          createdByUserId: userId,
        }),
      );
      const names = await this.creatorNames([saved.createdByUserId]);
      return this.toView(saved, names);
    } catch (error) {
      if (isUniqueViolation(error, NAME_CONSTRAINT)) {
        throw new ConflictException('Category name already used');
      }
      throw error;
    }
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto): Promise<CategoryView> {
    const membership = await this.requireOwner(userId);
    const category = await this.categories.findOne({ where: { id, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();

    if (category.parentId) {
      if (dto.direction && dto.direction !== category.direction) {
        throw new BadRequestException('Subcategory follows its parent');
      }
      if (dto.group && dto.group !== category.group) {
        throw new BadRequestException('Subcategory follows its parent');
      }
      category.name = dto.name ?? category.name;
      return this.saveNamed(category);
    }

    const direction = dto.direction ?? category.direction;
    const group = direction === 'in' ? resolveGroup('in', dto.group) : resolveGroup('out', dto.group ?? category.group);
    category.name = dto.name ?? category.name;
    category.color = dto.color ?? category.color;
    category.direction = direction;
    category.group = group;

    try {
      const saved = await this.categories.save(category);
      const children = await this.categories.find({
        where: { familyId: membership.familyId, parentId: category.id },
      });
      for (const child of children) {
        if (child.direction === direction && child.color === category.color && child.group === category.group) continue;
        child.direction = direction;
        child.color = category.color;
        child.group = category.group;
        await this.categories.save(child);
      }
      const names = await this.creatorNames([saved.createdByUserId]);
      return this.toView(saved, names);
    } catch (error) {
      if (isUniqueViolation(error, NAME_CONSTRAINT)) {
        throw new ConflictException('Category name already used');
      }
      throw error;
    }
  }

  async remove(userId: string, id: string): Promise<{ removed: true }> {
    const membership = await this.requireOwner(userId);
    const category = await this.categories.findOne({ where: { id, familyId: membership.familyId } });
    if (!category) throw new NotFoundException();
    const childCount = await this.categories.count({ where: { parentId: category.id } });
    if (childCount > 0) throw new ConflictException('Category still has subcategories');
    if (await this.references('expenses', category.id)) {
      throw new ConflictException('Category still has movements');
    }
    if (await this.references('recurrences', category.id)) {
      throw new ConflictException('Category still has recurrences');
    }
    await this.categories.remove(category);
    return { removed: true };
  }

  private async place(
    familyId: string,
    dto: CreateCategoryDto,
  ): Promise<{ direction: CategoryDirection; color: string; parentId: string | null; group: CategoryGroup }> {
    if (!dto.parentId) {
      if (!dto.direction) throw new BadRequestException('Direction is required');
      if (!dto.color) throw new BadRequestException('Color is required');
      return { direction: dto.direction, color: dto.color, parentId: null, group: resolveGroup(dto.direction, dto.group) };
    }

    const parent = await this.categories.findOne({ where: { id: dto.parentId, familyId } });
    if (!parent) throw new NotFoundException();
    if (parent.parentId) throw new BadRequestException('Only a top-level category can have subcategories');
    if (dto.direction && dto.direction !== parent.direction) {
      throw new BadRequestException('Subcategory follows its parent');
    }
    if (dto.group && dto.group !== parent.group) {
      throw new BadRequestException('Subcategory follows its parent');
    }
    return { direction: parent.direction, color: parent.color, parentId: parent.id, group: parent.group };
  }

  private async saveNamed(category: Category): Promise<CategoryView> {
    try {
      const saved = await this.categories.save(category);
      const names = await this.creatorNames([saved.createdByUserId]);
      return this.toView(saved, names);
    } catch (error) {
      if (isUniqueViolation(error, NAME_CONSTRAINT)) {
        throw new ConflictException('Category name already used');
      }
      throw error;
    }
  }

  private async creatorNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (unique.length === 0) return new Map();
    const rows = await this.users.find({
      where: { id: In(unique) },
      select: { id: true, displayName: true },
    });
    return new Map(rows.map((user) => [user.id, user.displayName]));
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

  private async references(table: 'expenses' | 'recurrences', categoryId: string): Promise<boolean> {
    const tables = await this.dataSource.query<{ rel: string | null }[]>(`SELECT to_regclass($1) AS rel`, [
      `public.${table}`,
    ]);
    if (!Array.isArray(tables) || !tables[0]?.rel) return false;
    const rows = await this.dataSource.query<{ found: number }[]>(
      `SELECT 1 AS found FROM "${table}" WHERE "categoryId" = $1 LIMIT 1`,
      [categoryId],
    );
    return Array.isArray(rows) && rows.length > 0;
  }

  private toView(category: Category, names: Map<string, string>): CategoryView {
    return {
      id: category.id,
      name: category.name,
      color: category.color,
      direction: category.direction,
      group: category.group,
      parentId: category.parentId ?? null,
      createdByName: category.createdByUserId ? (names.get(category.createdByUserId) ?? null) : null,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }
}

const SPENDING_GROUPS = new Set<CategoryGroup>(['fixed', 'flexible', 'extra', 'savings', 'tontine', 'investment']);

function resolveGroup(direction: CategoryDirection, group: CategoryGroup | undefined): CategoryGroup {
  if (direction === 'in') {
    if (group && group !== 'income') throw new BadRequestException('Group does not match the direction');
    return 'income';
  }
  if (!group) return 'flexible';
  if (group === 'income' || !SPENDING_GROUPS.has(group)) throw new BadRequestException('Group does not match the direction');
  return group;
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as {
    code?: string;
    constraint?: string;
    driverError?: { code?: string; constraint?: string };
  };
  const code = candidate.code ?? candidate.driverError?.code;
  const name = candidate.constraint ?? candidate.driverError?.constraint;
  return code === '23505' && name === constraint;
}
