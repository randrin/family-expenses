import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, Matches, MinLength, ValidateIf } from 'class-validator';
import { CATEGORY_GROUPS, type CategoryDirection, type CategoryGroup } from '../../../entities/category.entity.js';

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeColor({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class CreateCategoryDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  name: string;

  @Transform(normalizeColor)
  @ValidateIf((dto: CreateCategoryDto) => !dto.parentId)
  @Matches(/^#[0-9a-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ValidateIf((dto: CreateCategoryDto) => !dto.parentId)
  @IsIn(['in', 'out'])
  direction?: CategoryDirection;

  @IsOptional()
  @IsIn(CATEGORY_GROUPS)
  group?: CategoryGroup;
}
