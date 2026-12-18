import { Type } from 'class-transformer';
import { IsArray, IsUUID, ValidateNested } from 'class-validator';

export class CategoryLayoutItemDto {
  @IsUUID()
  categoryId: string;

  @IsUUID()
  memberUserId: string;
}

export class ReplaceCategoryLayoutsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryLayoutItemDto)
  layouts: CategoryLayoutItemDto[];
}
