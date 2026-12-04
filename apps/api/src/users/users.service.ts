import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }
  getUserAssignments(userId: number) {
    return Promise.all([
      this.prisma.roleAssignment.findMany({
        where: { userId },
        orderBy: { id: 'asc' },
        select: { id: true, role: true, competitionId: true },
      }),
      this.prisma.matchAdminAssignment.findMany({
        where: { userId },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          matchId: true,
          match: { select: { homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } } },
        },
      }),
    ]).then(([roles, matches]) => ({ roles, matches }));
  }

  private async ensureUser(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('User not found');
  }

  async assignRole(userId: number, role: Role, competitionId?: number) {
    await this.ensureUser(userId);
    if (role === Role.COMPETITION_ADMIN) {
      if (!Number.isSafeInteger(competitionId) || !competitionId || competitionId <= 0) {
        throw new BadRequestException('Competition admin requires a valid competitionId');
      }
      const competition = await this.prisma.competition.findUnique({ where: { id: competitionId }, select: { id: true } });
      if (!competition) throw new NotFoundException('Competition not found');
    } else if (competitionId !== undefined) {
      throw new BadRequestException('Only competition admins can have a competitionId');
    }
    const normalizedCompetitionId = role === Role.COMPETITION_ADMIN ? competitionId! : null;
    const existing = await this.prisma.roleAssignment.findFirst({
      where: { userId, role, competitionId: normalizedCompetitionId },
    });
    if (existing) throw new ConflictException('This role is already assigned');
    return this.prisma.roleAssignment.create({
      data: { userId, role, competitionId: normalizedCompetitionId },
      select: { id: true, userId: true, role: true, competitionId: true },
    });
  }

  async revokeRole(userId: number, assignmentId: number, actorId: number) {
    const assignment = await this.prisma.roleAssignment.findFirst({
      where: { id: assignmentId, userId },
    });
    if (!assignment) throw new NotFoundException('Role assignment not found');
    if (assignment.role === Role.SYSTEM_ADMIN) {
      if (userId === actorId) throw new ForbiddenException('You cannot revoke your own system admin role');
      const count = await this.prisma.roleAssignment.count({ where: { role: Role.SYSTEM_ADMIN, user: { isActive: true } } });
      if (count <= 1) throw new ForbiddenException('At least one active system admin must remain');
    }
    if (assignment.role === Role.MATCH_ADMIN) {
      // A revoked MATCH_ADMIN must not regain stale match assignments on re-grant.
      await this.prisma.$transaction([
        this.prisma.matchAdminAssignment.deleteMany({ where: { userId } }),
        this.prisma.roleAssignment.delete({ where: { id: assignmentId } }),
      ]);
    } else {
      await this.prisma.roleAssignment.delete({ where: { id: assignmentId } });
    }
    return { deleted: true };
  }

  async assignMatch(userId: number, matchId: number) {
    await this.ensureUser(userId);
    const match = await this.prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
    if (!match) throw new NotFoundException('Match not found');
    const role = await this.prisma.roleAssignment.findFirst({
      where: { userId, role: Role.MATCH_ADMIN },
    });
    if (!role) throw new BadRequestException('Assign MATCH_ADMIN role first');
    const existing = await this.prisma.matchAdminAssignment.findUnique({
      where: { userId_matchId: { userId, matchId } },
    });
    if (existing) throw new ConflictException('This match is already assigned');
    return this.prisma.matchAdminAssignment.create({
      data: { userId, matchId },
      select: { id: true, userId: true, matchId: true },
    });
  }

  async revokeMatch(userId: number, assignmentId: number) {
    const existing = await this.prisma.matchAdminAssignment.findFirst({
      where: { id: assignmentId, userId },
    });
    if (!existing) throw new NotFoundException('Match assignment not found');
    await this.prisma.matchAdminAssignment.delete({ where: { id: assignmentId } });
    return { deleted: true };
  }

}
