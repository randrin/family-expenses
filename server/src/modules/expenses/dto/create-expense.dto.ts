import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export class CreateExpenseDto {
  @IsUUID()
  categoryId: string;

  @IsInt()
  @Min(0)
  @Max(2_000_000_000)
  amountMinor: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  spentOn: string;

  @IsOptional()
  @IsUUID()
  assigneeUserId?: string | null;

  @IsOptional()
  @IsBoolean()
  entry?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
