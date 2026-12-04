import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import type { Request } from 'express';
import { Role } from '../../generated/prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PlayerManagementService } from './player-management.service';

class CreatePlayerProfileDto {
  @IsString() @MinLength(1) firstName: string;
  @IsString() @MinLength(1) lastName: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsString() position?: string;
  @IsOptional() @IsInt() @Min(1) initialTeamId?: number;
}
class UpdatePlayerProfileDto {
  @IsOptional() @IsString() @MinLength(1) firstName?: string;
  @IsOptional() @IsString() @MinLength(1) lastName?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsString() position?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
class AssignPlayerMembershipDto {
  @IsInt() @Min(1) playerId: number;
  @IsInt() @Min(1) teamId: number;
  @IsOptional() @IsDateString() startAt?: string;
  @IsOptional() @IsDateString() endAt?: string;
}
class ClosePlayerMembershipDto {
  @IsDateString() endAt: string;
}

@Controller('player-management')
export class PlayerManagementController {
  constructor(private readonly service: PlayerManagementService) {}

  @Get('eligible')
  eligible(@Query('matchId', ParseIntPipe) matchId: number) {
    return this.service.eligible(matchId);
  }

  @Get('context')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  context(@Req() req: Request) {
    return this.service.context(req['user'].sub);
  }

  @Post('players')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  create(@Req() req: Request, @Body() dto: CreatePlayerProfileDto) {
    return this.service.create(req['user'].sub, dto);
  }

  @Patch('players/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  update(@Req() req: Request, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePlayerProfileDto) {
    return this.service.update(req['user'].sub, id, dto);
  }

  @Post('memberships')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  assign(@Req() req: Request, @Body() dto: AssignPlayerMembershipDto) {
    return this.service.assign(req['user'].sub, dto);
  }

  @Patch('memberships/:id/close')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  close(@Req() req: Request, @Param('id', ParseIntPipe) id: number, @Body() dto: ClosePlayerMembershipDto) {
    return this.service.close(req['user'].sub, id, dto.endAt);
  }
}
