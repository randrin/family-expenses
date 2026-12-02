import { Transform } from 'class-transformer';
import { IsISO4217CurrencyCode, IsOptional, IsString, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function upperTrim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class UpdateFamilyDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(5)
  name?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  country?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  address?: string;

  @IsOptional()
  @Transform(upperTrim)
  @IsISO4217CurrencyCode()
  currency?: string;
}
