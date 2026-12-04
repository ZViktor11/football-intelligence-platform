import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { PlayerManagementService } from './player-management.service';

describe('PlayerManagementService season-scoped permissions', () => {
  const tx = {
    playerTeamMembership: { findMany: jest.fn(), create: jest.fn(), update: jest.fn(), findFirst: jest.fn() },
    player: { update: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
  };
  const db = {
    roleAssignment: { findMany: jest.fn() },
    team: { findUnique: jest.fn(), findMany: jest.fn() },
    player: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    match: { findUnique: jest.fn() },
    playerTeamMembership: { findUnique: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new PlayerManagementService(db as never);

  beforeEach(() => {
    jest.resetAllMocks();
    db.roleAssignment.findMany.mockResolvedValue([{ role: Role.COMPETITION_ADMIN, competitionId: 10 }]);
    db.team.findUnique.mockResolvedValue({ id: 2, seasonId: 3, season: { competitionId: 10 } });
    db.player.findUnique.mockResolvedValue({ id: 5, isActive: true });
    db.$transaction.mockImplementation(async (cb: (tx: typeof tx) => Promise<unknown>) => cb(tx));
    tx.playerTeamMembership.findMany.mockResolvedValue([]);
    tx.playerTeamMembership.create.mockResolvedValue({ id: 9, playerId: 5, teamId: 2, seasonId: 3 });
    tx.player.update.mockResolvedValue({});
    tx.player.findUnique.mockResolvedValue({ teamId: 2 });
  });

  it('allows competition admins to create an independent player profile before team registration', async () => {
    db.player.create.mockResolvedValue({ id: 5, firstName: 'Kovacs', lastName: 'Peter' });
    await expect(service.create(7, { firstName: ' Kovacs ', lastName: ' Peter ' })).resolves.toMatchObject({ id: 5 });
    expect(db.player.create).toHaveBeenCalledWith({ data: {
      firstName: 'Kovacs', lastName: 'Peter', birthDate: null, position: null, createdByUserId: 7,
    } });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('does not let a competition admin edit someone else unattached profile', async () => {
    db.player.findUnique.mockResolvedValue({ id: 5, createdByUserId: 8, memberships: [] });
    await expect(service.update(7, 5, { firstName: 'Changed' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('registers a player in a team in the competition admin own league', async () => {
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).resolves.toMatchObject({ teamId: 2 });
    expect(tx.playerTeamMembership.create).toHaveBeenCalledWith({
      data: { playerId: 5, teamId: 2, seasonId: 3, startAt: null, endAt: null },
    });
  });

  it('rejects assignments in an unowned competition', async () => {
    db.team.findUnique.mockResolvedValue({ id: 2, seasonId: 3, season: { competitionId: 11 } });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('prevents overlapping team memberships in one competition', async () => {
    tx.playerTeamMembership.findMany.mockResolvedValue([{ startAt: null, endAt: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.playerTeamMembership.create).not.toHaveBeenCalled();
  });

  it('allows historic membership before a later membership', async () => {
    tx.playerTeamMembership.findMany.mockResolvedValue([{ startAt: new Date('2027-01-01'), endAt: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2, startAt: '2026-07-01', endAt: '2026-12-31' }))
      .resolves.toMatchObject({ teamId: 2 });
  });

  it('lets system admins manage teams in any competition', async () => {
    db.roleAssignment.findMany.mockResolvedValue([{ role: Role.SYSTEM_ADMIN, competitionId: null }]);
    db.team.findUnique.mockResolvedValue({ id: 2, seasonId: 3, season: { competitionId: 99 } });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).resolves.toMatchObject({ teamId: 2 });
  });

  it('rejects match administrators changing a player team', async () => {
    db.roleAssignment.findMany.mockResolvedValue([{ role: Role.MATCH_ADMIN, competitionId: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects inactive player registrations', async () => {
    db.player.findUnique.mockResolvedValue({ id: 5, isActive: false });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('filters match candidates by match date, season and team', async () => {
    const date = new Date('2026-12-12T15:00:00Z');
    db.match.findUnique.mockResolvedValue({ id: 4, date, seasonId: 3, homeTeamId: 2, awayTeamId: 6 });
    db.playerTeamMembership.findMany.mockResolvedValue([{
      teamId: 2, player: { id: 5, firstName: 'Kovacs', lastName: 'Peter', position: 'FW' },
    }]);
    await expect(service.eligible(4)).resolves.toEqual([
      { id: 5, firstName: 'Kovacs', lastName: 'Peter', position: 'FW', teamId: 2 },
    ]);
    expect(db.playerTeamMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ seasonId: 3, teamId: { in: [2, 6] } }),
    }));
  });
});  it('creates a player identity independently of any team', async () => {
    db.player.create.mockResolvedValue({ id: 5, firstName: 'Kovacs', lastName: 'Peter' });
    await expect(service.create(7, { firstName: ' Kovacs ', lastName: ' Peter ' })).resolves.toMatchObject({ id: 5 });
    expect(db.player.create).toHaveBeenCalledWith({ data: {
      firstName: 'Kovacs', lastName: 'Peter', birthDate: null, position: null, createdByUserId: 7,
    } });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('registers a player in a team in the competition admin own league', async () => {
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).resolves.toMatchObject({ teamId: 2 });
    expect(tx.playerTeamMembership.create).toHaveBeenCalledWith({
      data: { playerId: 5, teamId: 2, seasonId: 3, startAt: null, endAt: null },
    });
  });

  it('rejects assignments in an unowned competition', async () => {
    db.team.findUnique.mockResolvedValue({ id: 2, seasonId: 3, season: { competitionId: 11 } });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('prevents overlapping team memberships in one competition', async () => {
    tx.playerTeamMembership.findMany.mockResolvedValue([{ startAt: null, endAt: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.playerTeamMembership.create).not.toHaveBeenCalled();
  });

  it('allows historic membership before a later membership', async () => {
    tx.playerTeamMembership.findMany.mockResolvedValue([{ startAt: new Date('2027-01-01'), endAt: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2, startAt: '2026-07-01', endAt: '2026-12-31' }))
      .resolves.toMatchObject({ teamId: 2 });
  });

  it('lets system admins manage teams in any competition', async () => {
    db.roleAssignment.findMany.mockResolvedValue([{ role: Role.SYSTEM_ADMIN, competitionId: null }]);
    db.team.findUnique.mockResolvedValue({ id: 2, seasonId: 3, season: { competitionId: 99 } });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).resolves.toMatchObject({ teamId: 2 });
  });

  it('rejects match administrators changing a player team', async () => {
    db.roleAssignment.findMany.mockResolvedValue([{ role: Role.MATCH_ADMIN, competitionId: null }]);
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects inactive player registrations', async () => {
    db.player.findUnique.mockResolvedValue({ id: 5, isActive: false });
    await expect(service.assign(7, { playerId: 5, teamId: 2 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('filters match candidates by match date, season and team', async () => {
    const date = new Date('2026-12-12T15:00:00Z');
    db.match.findUnique.mockResolvedValue({ id: 4, date, seasonId: 3, homeTeamId: 2, awayTeamId: 6 });
    db.playerTeamMembership.findMany.mockResolvedValue([{
      teamId: 2, player: { id: 5, firstName: 'Kovacs', lastName: 'Peter', position: 'FW' },
    }]);
    await expect(service.eligible(4)).resolves.toEqual([
      { id: 5, firstName: 'Kovacs', lastName: 'Peter', position: 'FW', teamId: 2 },
    ]);
    expect(db.playerTeamMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ seasonId: 3, teamId: { in: [2, 6] } }),
    }));
  });
});
