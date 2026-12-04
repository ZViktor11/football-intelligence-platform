import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { UsersService } from './users.service';

describe('System admin assignment business rules', () => {
  const prisma = {
    user: { findUnique: jest.fn() },
    competition: { findUnique: jest.fn() },
    roleAssignment: { findFirst: jest.fn(), create: jest.fn(), count: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
    match: { findUnique: jest.fn() },
    matchAdminAssignment: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), delete: jest.fn(), findMany: jest.fn() },
  };
  const service = new UsersService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.user.findUnique.mockResolvedValue({ id: 2 });
    prisma.competition.findUnique.mockResolvedValue({ id: 4 });
    prisma.match.findUnique.mockResolvedValue({ id: 9 });
    prisma.roleAssignment.findFirst.mockResolvedValue(null);
    prisma.matchAdminAssignment.findUnique.mockResolvedValue(null);
    prisma.roleAssignment.create.mockResolvedValue({ id: 1 });
    prisma.matchAdminAssignment.create.mockResolvedValue({ id: 3 });
  });

  it('refuses competition admin without a competition', async () => {
    await expect(service.assignRole(2, Role.COMPETITION_ADMIN)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects competition assignment to a non-competition role', async () => {
    await expect(service.assignRole(2, Role.MATCH_ADMIN, 4)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not silently assign a non-existent competition', async () => {
    prisma.competition.findUnique.mockResolvedValue(null);
    await expect(service.assignRole(2, Role.COMPETITION_ADMIN, 99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents assigning the same role twice', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 7 });
    await expect(service.assignRole(2, Role.MATCH_ADMIN)).rejects.toBeInstanceOf(ConflictException);
  });

  it('assigns a competition-scoped role with its competition id', async () => {
    await service.assignRole(2, Role.COMPETITION_ADMIN, 4);
    expect(prisma.roleAssignment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { userId: 2, role: Role.COMPETITION_ADMIN, competitionId: 4 },
    }));
  });

  it('requires a match-admin role before a match assignment', async () => {
    await expect(service.assignMatch(2, 9)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('checks the match exists before making an assignment', async () => {
    prisma.match.findUnique.mockResolvedValue(null);
    await expect(service.assignMatch(2, 9)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects duplicate match assignments', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 4 });
    prisma.matchAdminAssignment.findUnique.mockResolvedValue({ id: 3 });
    await expect(service.assignMatch(2, 9)).rejects.toBeInstanceOf(ConflictException);
  });

  it('records an assignment for a qualified match administrator', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 4 });
    await service.assignMatch(2, 9);
    expect(prisma.matchAdminAssignment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { userId: 2, matchId: 9 },
    }));
  });

  it('prevents users from removing their own system admin rights', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 6, role: Role.SYSTEM_ADMIN });
    await expect(service.revokeRole(2, 6, 2)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves the last active system administrator', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue({ id: 6, role: Role.SYSTEM_ADMIN });
    prisma.roleAssignment.count.mockResolvedValue(1);
    await expect(service.revokeRole(2, 6, 5)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not allow revocation of an assignment belonging to another user', async () => {
    prisma.roleAssignment.findFirst.mockResolvedValue(null);
    await expect(service.revokeRole(2, 6, 5)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not allow removal of a match assignment belonging to another user', async () => {
    prisma.matchAdminAssignment.findFirst.mockResolvedValue(null);
    await expect(service.revokeMatch(2, 8)).rejects.toBeInstanceOf(NotFoundException);
  });
});
