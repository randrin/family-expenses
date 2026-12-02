import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { Category, type CategoryDirection } from '../../entities/category.entity.js';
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
      category.name = dto.name ?? category.name;
      return this.saveNamed(category);
    }

    const direction = dto.direction ?? category.direction;
    category.name = dto.name ?? category.name;
    category.color = dto.color ?? category.color;
    category.direction = direction;

    try {
      const saved = await this.categories.save(category);
      const children = await this.categories.find({
        where: { familyId: membership.familyId, parentId: category.id },
      });
      for (const child of children) {
        if (child.direction === direction && child.color === category.color) continue;
        child.direction = direction;
        child.color = category.color;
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
    if (await this.hasMovement(category.id)) {
      throw new ConflictException('Category still has movements');
    }
    await this.categories.remove(category);
    return { removed: true };
  }

  private async place(
    familyId: string,
    dto: CreateCategoryDto,
  ): Promise<{ direction: CategoryDirection; color: string; parentId: string | null }> {
    if (!dto.parentId) {
      if (!dto.direction) throw new BadRequestException('Direction is required');
      if (!dto.color) throw new BadRequestException('Color is required');
      return { direction: dto.direction, color: dto.color, parentId: null };
    }

    const parent = await this.categories.findOne({ where: { id: dto.parentId, familyId } });
    if (!parent) throw new NotFoundException();
    if (parent.parentId) throw new BadRequestException('Only a top-level category can have subcategories');
    if (dto.direction && dto.direction !== parent.direction) {
      throw new BadRequestException('Subcategory follows its parent');
    }
    return { direction: parent.direction, color: parent.color, parentId: parent.id };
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

  private async hasMovement(categoryId: string): Promise<boolean> {
    const tables = await this.dataSource.query<{ rel: string | null }[]>(
      `SELECT to_regclass('public.expenses') AS rel`,
    );
    if (!tables[0]?.rel) return false;
    const rows = await this.dataSource.query<{ found: number }[]>(
      `SELECT 1 AS found FROM expenses WHERE "categoryId" = $1 LIMIT 1`,
      [categoryId],
    );
    return rows.length > 0;
  }

  private toView(category: Category, names: Map<string, string>): CategoryView {
    return {
      id: category.id,
      name: category.name,
      color: category.color,
      direction: category.direction,
      parentId: category.parentId ?? null,
      createdByName: category.createdByUserId ? (names.get(category.createdByUserId) ?? null) : null,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }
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
