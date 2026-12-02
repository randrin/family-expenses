import { Transform } from 'class-transformer';
import { IsISO31661Alpha2, IsISO4217CurrencyCode, IsString } from 'class-validator';

function emptyTrim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : '';
}

function upperTrim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateFamilyDto {
  @Transform(upperTrim)
  @IsISO31661Alpha2()
  country: string;

  @Transform(emptyTrim)
  @IsString()
  address: string;

  @Transform(upperTrim)
  @IsISO4217CurrencyCode()
  currency: string;
}
