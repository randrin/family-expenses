import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf, ValidateNested } from 'class-validator';

export class AssigneeMapDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  userId!: string | null;
}

export class ImportWorkbookDto {
  @IsString()
  @MaxLength(12_000_000)
  content: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssigneeMapDto)
  mapping: AssigneeMapDto[];
}

export class PreviewWorkbookDto {
  @IsString()
  @MaxLength(12_000_000)
  content: string;
}
