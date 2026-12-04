import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CompetitionDelegationService {
  constructor(private readonly prisma: PrismaService) {}

  private async permittedCompetitions(actorId: number) {
    const roles = await this.prisma.roleAssignment.findMany({
      where: { userId: actorId },
      select: { role: true, competitionId: true },
    });
    const systemAdmin = roles.some(r => r.role === Role.SYSTEM_ADMIN);
    const allowed = roles.filter(r => r.role === Role.COMPETITION_ADMIN && r.competitionId !== null)
      .map(r => r.competitionId as number);
    if (!systemAdmin && !allowed.length) throw new ForbiddenException('Competition admin permission required');
    return { systemAdmin, allowed };
  }

  private async requireCompetition(actorId: number, competitionId: number) {
    if (!Number.isSafeInteger(competitionId) || competitionId < 1) throw new BadRequestException('Invalid competition');
    const permissions = await this.permittedCompetitions(actorId);
    if (!permissions.systemAdmin && !permissions.allowed.includes(competitionId)) {
      throw new ForbiddenException('You cannot manage this competition');
    }
    const competition = await this.prisma.competition.findUnique({ where: { id: competitionId }, select: { id: true } });
    if (!competition) throw new NotFoundException('Competition not found');
  }

  private async requireMatch(actorId: number, competitionId: number, matchId: number) {
    await this.requireCompetition(actorId, competitionId);
    const match = await this.prisma.match.findUnique({
      where: { id: matchId }, select: { id: true, season: { select: { competitionId: true } } },
    });
    if (!match) throw new NotFoundException('Match not found');
    if (match.season.competitionId !== competitionId) {
      throw new ForbiddenException('The match does not belong to this competition');
    }
  }

  async context(actorId: number) {
    const { systemAdmin, allowed } = await this.permittedCompetitions(actorId);
    const where = systemAdmin ? {} : { id: { in: allowed } };
    const [competitions, users] = await Promise.all([
      this.prisma.competition.findMany({
        where,
        orderBy: { name: 'asc' },
        select: {
          id: true, name: true,
          seasons: { select: { matches: { select: {
            id: true,
            status: true,
            homeTeam: { select: { name: true } },
            awayTeam: { select: { name: true } },
            matchAdminAssignments: { select: { id: true, userId: true, user: { select: { email: true } } } },
          } } } },
        },
      }),
      this.prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, email: true },
        orderBy: { email: 'asc' },
      }),
    ]);
    return {
      isSystemAdmin: systemAdmin,
      competitions: competitions.map(c => ({
        id: c.id, name: c.name,
        matches: c.seasons.flatMap(s => s.matches),
      })),
      users,
    };
  }

  async assign(actorId: number, competitionId: number, matchId: number, userId: number) {
    if (!Number.isSafeInteger(userId) || userId < 1) throw new BadRequestException('Invalid user');
    await this.requireMatch(actorId, competitionId, matchId);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { isActive: true } });
    if (!user?.isActive) throw new NotFoundException('Active user not found');

    return this.prisma.$transaction(async tx => {
      const existing = await tx.matchAdminAssignment.findUnique({ where: { userId_matchId: { userId, matchId } } });
      if (existing) throw new ConflictException('This administrator is already assigned to the match');
      const matchRole = await tx.roleAssignment.findFirst({ where: { userId, role: Role.MATCH_ADMIN } });
      if (!matchRole) {
        await tx.roleAssignment.create({ data: { userId, role: Role.MATCH_ADMIN } });
      }
      return tx.matchAdminAssignment.create({
        data: { userId, matchId },
        select: { id: true, userId: true, matchId: true },
      });
    });
  }

  async revoke(actorId: number, competitionId: number, matchId: number, userId: number) {
    await this.requireMatch(actorId, competitionId, matchId);
    const assignment = await this.prisma.matchAdminAssignment.findUnique({
      where: { userId_matchId: { userId, matchId } },
    });
    if (!assignment) throw new NotFoundException('Match assignment not found');
    await this.prisma.matchAdminAssignment.delete({ where: { id: assignment.id } });
    // The global MATCH_ADMIN role is deliberately retained: other competitions can still have assignments.
    return { deleted: true };
  }
}
