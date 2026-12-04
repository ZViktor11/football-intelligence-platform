import { IsEnum, IsInt, IsOptional } from 'class-validator';
import { Role } from '../../../generated/prisma/client';

export class AssignUserRoleDto {
  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsInt()
  competitionId?: number;
}
