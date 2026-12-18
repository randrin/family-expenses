import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { CATEGORY_GROUPS, type CategoryDirection, type CategoryGroup } from '../../../entities/category.entity.js';

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeColor({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class UpdateCategoryDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @Transform(normalizeColor)
  @Matches(/^#[0-9a-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsIn(['in', 'out'])
  direction?: CategoryDirection;

  @IsOptional()
  @IsIn(CATEGORY_GROUPS)
  group?: CategoryGroup;
}
