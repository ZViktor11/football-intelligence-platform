import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Profile = { firstName: string; lastName: string; birthDate?: string; position?: string; initialTeamId?: number };
type Membership = { playerId: number; teamId: number; startAt?: string; endAt?: string };

@Injectable()
export class PlayerManagementService {
  constructor(private readonly prisma: PrismaService) {}

  private async scope(actorId: number) {
    const assignments = await this.prisma.roleAssignment.findMany({
      where: { userId: actorId }, select: { role: true, competitionId: true },
    });
    const system = assignments.some(a => a.role === Role.SYSTEM_ADMIN);
    const competitions = assignments.filter(a => a.role === Role.COMPETITION_ADMIN && a.competitionId !== null)
      .map(a => a.competitionId as number);
    if (!system && !competitions.length) throw new ForbiddenException('Player administration requires a competition role');
    return { system, competitions };
  }

  private async requireTeam(actorId: number, teamId: number) {
    const scope = await this.scope(actorId);
    const team = await this.prisma.team.findUnique({
      where: { id: teamId }, select: { id: true, seasonId: true, season: { select: { competitionId: true } } },
    });
    if (!team) throw new NotFoundException('Team not found');
    if (!scope.system && !scope.competitions.includes(team.season.competitionId)) {
      throw new ForbiddenException('You cannot manage players in this competition');
    }
    return { ...team, competitionId: team.season.competitionId };
  }

  async context(actorId: number) {
    const scope = await this.scope(actorId);
    const teams = await this.prisma.team.findMany({
      where: scope.system ? {} : { season: { competitionId: { in: scope.competitions } } },
      select: {
        id: true, name: true, seasonId: true,
        season: { select: { name: true, competitionId: true, competition: { select: { name: true } } } },
      },
      orderBy: { name: 'asc' },
    });
    const players = await this.prisma.player.findMany({
      select: {
        id: true, firstName: true, lastName: true, birthDate: true, position: true, isActive: true,
        memberships: {
          select: { id: true, teamId: true, seasonId: true, startAt: true, endAt: true,
            team: { select: { name: true, season: { select: { competitionId: true } } } } },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
    return { isSystemAdmin: scope.system, teams, players: scope.system ? players :
      players.map(p => ({ ...p, memberships: p.memberships.filter(m => scope.competitions.includes(m.team.season.competitionId)) })) };
  }

  async create(actorId: number, input: Profile) {
    const rights = await this.scope(actorId);
    if (!rights.system && !input.initialTeamId) {
      throw new BadRequestException('Competition administrators must choose an initial team');
    }
    const team = input.initialTeamId ? await this.requireTeam(actorId, input.initialTeamId) : null;
    const firstName = input.firstName?.trim();
    const lastName = input.lastName?.trim();
    if (!firstName || !lastName) throw new BadRequestException('First and last names are required');
    const birthDate = input.birthDate ? new Date(input.birthDate) : null;
    if (birthDate && Number.isNaN(birthDate.getTime())) throw new BadRequestException('Invalid birth date');
    return this.prisma.$transaction(async tx => {
      const player = await tx.player.create({
        data: { firstName, lastName, birthDate, position: input.position?.trim() || null, teamId: team?.id ?? null },
      });
      if (team) {
        await tx.playerTeamMembership.create({
          data: { playerId: player.id, teamId: team.id, seasonId: team.seasonId },
        });
      }
      return player;
    });
  }

  async update(actorId: number, playerId: number, input: Partial<Profile> & { isActive?: boolean }) {
    const scope = await this.scope(actorId);
    const player = await this.prisma.player.findUnique({
      where: { id: playerId }, select: {
        id: true, memberships: { select: { team: { select: { season: { select: { competitionId: true } } } } } },
      },
    });
    if (!player) throw new NotFoundException('Player not found');
    if (!scope.system && (!player.memberships.length ||
      player.memberships.some(m => !scope.competitions.includes(m.team.season.competitionId)))) {
      throw new ForbiddenException('Only a system admin may change a shared or unattached player identity');
    }
    if (input.firstName !== undefined && !input.firstName.trim()) throw new BadRequestException('First name is required');
    if (input.lastName !== undefined && !input.lastName.trim()) throw new BadRequestException('Last name is required');
    const birthDate = input.birthDate === undefined ? undefined : input.birthDate ? new Date(input.birthDate) : null;
    if (birthDate instanceof Date && Number.isNaN(birthDate.getTime())) throw new BadRequestException('Invalid birth date');
    return this.prisma.player.update({
      where: { id: playerId },
      data: {
        firstName: input.firstName?.trim(), lastName: input.lastName?.trim(),
        position: input.position === undefined ? undefined : input.position.trim() || null,
        birthDate, isActive: input.isActive,
      },
    });
  }

  async assign(actorId: number, input: Membership) {
    const team = await this.requireTeam(actorId, input.teamId);
    const player = await this.prisma.player.findUnique({ where: { id: input.playerId }, select: { id: true, isActive: true } });
    if (!player?.isActive) throw new NotFoundException('Active player not found');
    const start = input.startAt ? new Date(input.startAt) : null;
    const end = input.endAt ? new Date(input.endAt + 'T23:59:59.999Z') : null;
    if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime())) || (start && end && start > end)) {
      throw new BadRequestException('Invalid membership date interval');
    }
    return this.prisma.$transaction(async tx => {
      // Prevent simultaneous teams in one season; membership in other seasons is independent.
      const existing = await tx.playerTeamMembership.findMany({
        where: { playerId: input.playerId, seasonId: team.seasonId },
        select: { startAt: true, endAt: true },
      });
      const overlaps = existing.some(m => (!end || !m.startAt || end >= m.startAt) &&
        (!m.endAt || !start || m.endAt >= start));
      if (overlaps) throw new ConflictException('Player already has an overlapping membership in this season');
      const membership = await tx.playerTeamMembership.create({
        data: { playerId: input.playerId, teamId: team.id, seasonId: team.seasonId, startAt: start, endAt: end },
      });
      // Legacy primary team is kept for older viewers; eligibility uses membership dates.
      if (!end || end >= new Date()) {
        await tx.player.update({ where: { id: input.playerId }, data: { teamId: team.id } });
      }
      return membership;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async close(actorId: number, membershipId: number, endAt: string) {
    const membership = await this.prisma.playerTeamMembership.findUnique({
      where: { id: membershipId }, select: { id: true, playerId: true, teamId: true, startAt: true, endAt: true },
    });
    if (!membership) throw new NotFoundException('Membership not found');
    await this.requireTeam(actorId, membership.teamId);
    const end = new Date(endAt + 'T23:59:59.999Z');
    if (Number.isNaN(end.getTime()) || (membership.startAt && end < membership.startAt)) {
      throw new BadRequestException('Invalid membership end date');
    }
    if (membership.endAt && end > membership.endAt) throw new BadRequestException('Cannot extend a closed membership');
    return this.prisma.$transaction(async tx => {
      const updated = await tx.playerTeamMembership.update({ where: { id: membershipId }, data: { endAt: end } });
      const primary = await tx.player.findUnique({ where: { id: membership.playerId }, select: { teamId: true } });
      if (primary?.teamId === membership.teamId) {
        const current = await tx.playerTeamMembership.findFirst({
          where: { playerId: membership.playerId, id: { not: membershipId }, OR: [{ endAt: null }, { endAt: { gte: new Date() } }] },
          orderBy: { createdAt: 'desc' },
        });
        await tx.player.update({ where: { id: membership.playerId }, data: { teamId: current?.teamId ?? null } });
      }
      return updated;
    });
  }

  async eligible(matchId: number) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId }, select: { date: true, seasonId: true, homeTeamId: true, awayTeamId: true },
    });
    if (!match) throw new NotFoundException('Match not found');
    const memberships = await this.prisma.playerTeamMembership.findMany({
      where: {
        seasonId: match.seasonId, teamId: { in: [match.homeTeamId, match.awayTeamId] },
        OR: [{ startAt: null }, { startAt: { lte: match.date } }],
        AND: [{ OR: [{ endAt: null }, { endAt: { gte: match.date } }] }],
        player: { isActive: true },
      },
      select: { teamId: true, player: { select: { id: true, firstName: true, lastName: true, position: true } } },
    });
    return memberships.map(m => ({ ...m.player, teamId: m.teamId }));
  }
}
