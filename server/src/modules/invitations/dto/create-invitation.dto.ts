import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MinLength, ValidateIf } from 'class-validator';

export const FAMILY_RELATIONS = [
  'spouse',
  'son',
  'daughter',
  'brother',
  'sister',
  'father',
  'mother',
  'grandfather',
  'grandmother',
  'grandson',
  'granddaughter',
  'uncle',
  'aunt',
  'cousin',
  'other',
] as const;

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

  @IsIn(FAMILY_RELATIONS)
  relation: (typeof FAMILY_RELATIONS)[number];

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Matches(/^\+[1-9]\d{5,16}$/)
  phone?: string | null;
}
