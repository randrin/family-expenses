import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { LIMIT_PERIODS, type LimitPeriod } from '../../../entities/spending-limit.entity.js';

export class CreateSpendingLimitDto {
  @IsUUID()
  categoryId: string;

  @IsIn(LIMIT_PERIODS)
  period: LimitPeriod;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amountMinor: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  alertPercent?: number;
}
