import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { IsInt, Min } from 'class-validator';
import { Role } from '../../generated/prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CompetitionDelegationService } from './competition-delegation.service';

class DelegateMatchDto {
  @IsInt()
  @Min(1)
  userId: number;
}

@Controller('competition-admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
export class CompetitionDelegationController {
  constructor(private readonly service: CompetitionDelegationService) {}

  @Get('context')
  context(@Req() req: Request) {
    return this.service.context(req['user'].sub);
  }

  @Post('competitions/:competitionId/matches/:matchId/admins')
  assign(
    @Req() req: Request,
    @Param('competitionId', ParseIntPipe) competitionId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
    @Body() dto: DelegateMatchDto,
  ) {
    return this.service.assign(req['user'].sub, competitionId, matchId, dto.userId);
  }

  @Delete('competitions/:competitionId/matches/:matchId/admins/:userId')
  revoke(
    @Req() req: Request,
    @Param('competitionId', ParseIntPipe) competitionId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.service.revoke(req['user'].sub, competitionId, matchId, userId);
  }
}
