import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

export class JoinFamilyDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^\d{5}$/)
  code: string;
}
