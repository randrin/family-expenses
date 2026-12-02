import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MinLength, ValidateIf } from 'class-validator';

function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

function emptyToNull({ value }: { value: unknown }) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export class CreateInvitationDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  lastName: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  firstName: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Matches(/^[\d+\s().-]{6,20}$/)
  phone?: string | null;
}
