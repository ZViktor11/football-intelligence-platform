import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';

import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Role } from '../../generated/prisma/client';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: registerDto.email,
      },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await argon2.hash(registerDto.password);

    return this.prisma.user.create({
      data: {
        email: registerDto.email,
        passwordHash,
        firstName: registerDto.firstName,
        lastName: registerDto.lastName,
      },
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

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: loginDto.email,
      },
    });

    if (!user?.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await argon2.verify(
      user.passwordHash,
      loginDto.password,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = {
      sub: user.id,
      email: user.email,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      roles: await this.getUserRoles(user.id),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: user.isActive,
      },
    };
  }

  async adminContext(userId: number) {
    const roles = await this.getUserRoles(userId);
    const systemAdmin = roles.some(r => r.role === Role.SYSTEM_ADMIN);
    const competitionIds = roles
      .filter(r => r.role === Role.COMPETITION_ADMIN && r.competitionId !== null)
      .map(r => r.competitionId as number);
    const isCompetitionAdmin = systemAdmin || competitionIds.length > 0;
    const isMatchAdmin = roles.some(r => r.role === Role.MATCH_ADMIN);
    const matches = await this.prisma.match.findMany({
      where: systemAdmin ? {} : {
        OR: [
          { season: { competitionId: { in: competitionIds } } },
          ...(isMatchAdmin ? [{ matchAdminAssignments: { some: { userId } } }] : []),
        ],
      },
      select: { id: true },
    });
    return {
      isSystemAdmin: systemAdmin,
      isCompetitionAdmin,
      isMatchAdmin,
      canCreateMatches: systemAdmin,
      matchIds: matches.map(m => m.id),
    };
  }

  async getUserRoles(userId: number, client: Prisma.TransactionClient = this.prisma) {
    return client.roleAssignment.findMany({
      where: {
        userId,
      },
      select: {
        role: true,
        competitionId: true,
      },
    });
  }
}
