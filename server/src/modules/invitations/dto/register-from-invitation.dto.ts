import { IsString, MinLength } from 'class-validator';

export class RegisterFromInvitationDto {
  @IsString()
  @MinLength(1)
  firstName: string;

  @IsString()
  @MinLength(1)
  lastName: string;

  @IsString()
  @MinLength(8)
  password: string;
}
