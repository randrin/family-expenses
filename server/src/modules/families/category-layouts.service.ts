import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { Category } from '../../entities/category.entity.js';
import { CategoryLayout } from '../../entities/category-layout.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { ReplaceCategoryLayoutsDto } from './dto/replace-category-layouts.dto.js';

export type CategoryLayoutView = {
  categoryId: string;
  memberUserId: string;
};

@Injectable()
export class CategoryLayoutsService {
  constructor(
    @InjectRepository(CategoryLayout)
    private readonly layouts: Repository<CategoryLayout>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    private readonly dataSource: DataSource,
  ) {}

  async list(userId: string): Promise<{ layouts: CategoryLayoutView[] }> {
    const membership = await this.requireActive(userId);
    return this.visibleLayouts(membership.familyId);
  }

  async replace(userId: string, dto: ReplaceCategoryLayoutsDto): Promise<{ layouts: CategoryLayoutView[] }> {
    const membership = await this.requireOwner(userId);
    const familyId = membership.familyId;
    const pairs = dto.layouts.map((item) => `${item.categoryId}:${item.memberUserId}`);
    if (new Set(pairs).size !== pairs.length) {
      throw new BadRequestException('Category layout is duplicated');
    }

    const categoryIds = [...new Set(dto.layouts.map((item) => item.categoryId))];
    if (categoryIds.length > 0) {
      const categories = await this.categories.find({ where: { familyId, id: In(categoryIds) } });
      if (categories.length !== categoryIds.length) throw new NotFoundException();
      if (categories.some((category) => !category.parentId)) {
        throw new BadRequestException('Only a subcategory can be placed');
      }

      const memberIds = [...new Set(dto.layouts.map((item) => item.memberUserId))];
      const active = await this.memberships.find({
        where: { familyId, userId: In(memberIds), leftAt: IsNull() },
      });
      if (active.length !== memberIds.length) {
        throw new BadRequestException('This member is not part of the household.');
      }
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(CategoryLayout, { familyId });
      if (dto.layouts.length === 0) return;
      await manager.save(
        CategoryLayout,
        dto.layouts.map((item) =>
          manager.create(CategoryLayout, {
            familyId,
            categoryId: item.categoryId,
            memberUserId: item.memberUserId,
          }),
        ),
      );
    });

    return this.visibleLayouts(familyId);
  }

  private async visibleLayouts(familyId: string): Promise<{ layouts: CategoryLayoutView[] }> {
    const rows = await this.layouts.find({ where: { familyId } });
    const active = await this.memberships.find({ where: { familyId, leftAt: IsNull() } });
    const activeIds = new Set(active.map((membership) => membership.userId));
    const stale = rows.filter((row) => !activeIds.has(row.memberUserId));
    if (stale.length > 0) await this.layouts.remove(stale);
    return {
      layouts: rows
        .filter((row) => activeIds.has(row.memberUserId))
        .map((row) => ({ categoryId: row.categoryId, memberUserId: row.memberUserId })),
    };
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
