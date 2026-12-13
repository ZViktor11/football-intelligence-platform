import { IsInt, Min } from 'class-validator';

export class AssignMatchAdminDto {
  @IsInt()
  @Min(1)
  matchId: number;
}
