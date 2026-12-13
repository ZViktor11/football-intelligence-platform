import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { MediaAssetsService } from './media-assets.service';

describe('MediaAssetsService', () => {
  const prisma = {
    roleAssignment: { findMany: jest.fn() },
    team: { findUnique: jest.fn() },
    player: { findUnique: jest.fn() },
    imageAsset: { findUnique: jest.fn(), upsert: jest.fn(), deleteMany: jest.fn() },
  };
  const service = new MediaAssetsService(prisma as never);

  const fakePng = Buffer.alloc(40);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(fakePng);
  Buffer.from('IHDR').copy(fakePng, 12);
  const png = { mimeType: 'image/png', base64: fakePng.toString('base64') };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.roleAssignment.findMany.mockResolvedValue([{ role: 'SYSTEM_ADMIN', competitionId: null }]);
    prisma.team.findUnique.mockResolvedValue({ id: 2 });
    prisma.player.findUnique.mockResolvedValue({ id: 3 });
    prisma.imageAsset.upsert.mockResolvedValue({ id: 1 });
  });

  it('stores a valid PNG for an existing team with admin access', async () => {
    await expect(service.save('team', 2, 1, png)).resolves.toEqual({ uploaded: true });
    expect(prisma.imageAsset.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { teamId: 2 }, create: expect.objectContaining({ teamId: 2, mimeType: 'image/png' }) }),
    );
  });

  it('rejects invalid and mismatched image data', async () => {
    await expect(service.save('team', 2, 1, { mimeType: 'image/png', base64: 'abcd===' }))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(service.save('team', 2, 1, { mimeType: 'image/jpeg', base64: fakePng.toString('base64') }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.imageAsset.upsert).not.toHaveBeenCalled();
  });

  it('enforces image size limit', async () => {
    await expect(service.save('team', 2, 1, { mimeType: 'image/png', base64: Buffer.alloc(512 * 1024 + 1).toString('base64') }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects competition-admin access to a team in another competition', async () => {
    prisma.roleAssignment.findMany.mockResolvedValue([{ role: 'COMPETITION_ADMIN', competitionId: 9 }]);
    prisma.team.findUnique.mockResolvedValue({ season: { competitionId: 12 } });
    await expect(service.save('team', 2, 1, png)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.imageAsset.upsert).not.toHaveBeenCalled();
  });

  it('rejects portrait editing when player belongs to another competition', async () => {
    prisma.roleAssignment.findMany.mockResolvedValue([{ role: 'COMPETITION_ADMIN', competitionId: 9 }]);
    prisma.player.findUnique.mockResolvedValue({
      createdByUserId: 1, memberships: [{ team: { season: { competitionId: 12 } } }],
    });
    await expect(service.save('player', 3, 1, png)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns not found for an absent image', async () => {
    prisma.imageAsset.findUnique.mockResolvedValue(null);
    await expect(service.read('player', 3)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('removes player portrait without changing player profile', async () => {
    await expect(service.remove('player', 3, 1)).resolves.toEqual({ deleted: true });
    expect(prisma.imageAsset.deleteMany).toHaveBeenCalledWith({ where: { playerId: 3 } });
  });
});
