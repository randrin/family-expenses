import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export class CreateRecurrenceDto {
  @IsUUID()
  categoryId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amountMinor: number;

  @IsOptional()
  @IsUUID()
  assigneeUserId?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  day: number;

  @Matches(MONTH)
  startMonth: string;

  @Matches(MONTH)
  endMonth: string;
}
