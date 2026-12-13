import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { CompetitionDelegationService } from './competition-delegation.service';

describe('Competition-scoped match administrator delegation', () => {
  const prisma = {
    roleAssignment: { findMany: jest.fn() },
    competition: { findUnique: jest.fn(), findMany: jest.fn() },
    match: { findUnique: jest.fn() },
    user: { findUnique: jest.fn(), findMany: jest.fn() },
    matchAdminAssignment: { findUnique: jest.fn(), delete: jest.fn() },
    $transaction: jest.fn(),
  };
  const transaction = {
    roleAssignment: { findFirst: jest.fn(), create: jest.fn() },
    matchAdminAssignment: { findUnique: jest.fn(), create: jest.fn() },
  };
  const service = new CompetitionDelegationService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.roleAssignment.findMany.mockResolvedValue([
      { role: Role.COMPETITION_ADMIN, competitionId: 10 },
    ]);
    prisma.competition.findUnique.mockResolvedValue({ id: 10 });
    prisma.match.findUnique.mockResolvedValue({
      id: 5, season: { competitionId: 10 },
    });
    prisma.user.findUnique.mockResolvedValue({ isActive: true });
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof transaction) => Promise<unknown>) => cb(transaction));
    transaction.matchAdminAssignment.findUnique.mockResolvedValue(null);
    transaction.roleAssignment.findFirst.mockResolvedValue(null);
    transaction.roleAssignment.create.mockResolvedValue({ id: 8 });
    transaction.matchAdminAssignment.create.mockResolvedValue({ id: 9, userId: 12, matchId: 5 });
  });

  it('lets a competition admin delegate only within their competition', async () => {
    await service.assign(7, 10, 5, 12);
    expect(transaction.roleAssignment.create).toHaveBeenCalledWith({
      data: { userId: 12, role: Role.MATCH_ADMIN },
    });
    expect(transaction.matchAdminAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { userId: 12, matchId: 5 } }),
    );
  });

  it('denies access to other competitions', async () => {
    await expect(service.assign(7, 11, 5, 12)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not trust a match ID from another competition', async () => {
    prisma.match.findUnique.mockResolvedValue({ id: 5, season: { competitionId: 11 } });
    await expect(service.assign(7, 10, 5, 12)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects inactive users', async () => {
    prisma.user.findUnique.mockResolvedValue({ isActive: false });
    await expect(service.assign(7, 10, 5, 12)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents assigning the same user to a match twice', async () => {
    transaction.matchAdminAssignment.findUnique.mockResolvedValue({ id: 9 });
    await expect(service.assign(7, 10, 5, 12)).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not duplicate the MATCH_ADMIN role when already assigned', async () => {
    transaction.roleAssignment.findFirst.mockResolvedValue({ id: 8 });
    await service.assign(7, 10, 5, 12);
    expect(transaction.roleAssignment.create).not.toHaveBeenCalled();
  });

  it('allows removal of an assignment inside the managed competition', async () => {
    prisma.matchAdminAssignment.findUnique.mockResolvedValue({ id: 9 });
    prisma.matchAdminAssignment.delete.mockResolvedValue({ id: 9 });
    await expect(service.revoke(7, 10, 5, 12)).resolves.toEqual({ deleted: true });
    expect(prisma.matchAdminAssignment.delete).toHaveBeenCalledWith({ where: { id: 9 } });
  });

  it('does not remove an assignment in another competition', async () => {
    await expect(service.revoke(7, 11, 5, 12)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.matchAdminAssignment.delete).not.toHaveBeenCalled();
  });

  it('does not remove an assignment that does not exist', async () => {
    prisma.matchAdminAssignment.findUnique.mockResolvedValue(null);
    await expect(service.revoke(7, 10, 5, 12)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('permits a system admin to manage other competitions', async () => {
    prisma.roleAssignment.findMany.mockResolvedValue([{ role: Role.SYSTEM_ADMIN, competitionId: null }]);
    prisma.competition.findUnique.mockResolvedValue({ id: 11 });
    prisma.match.findUnique.mockResolvedValue({ id: 5, season: { competitionId: 11 } });
    await expect(service.assign(7, 11, 5, 12)).resolves.toEqual({ id: 9, userId: 12, matchId: 5 });
  });

  it('rejects an ordinary match admin acting as a competition admin', async () => {
    prisma.roleAssignment.findMany.mockResolvedValue([{ role: Role.MATCH_ADMIN, competitionId: null }]);
    await expect(service.assign(7, 10, 5, 12)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
