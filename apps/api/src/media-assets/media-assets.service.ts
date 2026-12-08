import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { Role } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadImageDto } from './upload-image.dto';

type Target = 'team' | 'player';

function isValidImage(bytes: Buffer, mime: string): boolean {
  if (mime === 'image/png') {
    return bytes.length >= 24
      && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      && bytes.toString('ascii', 12, 16) === 'IHDR';
  }
  if (mime === 'image/jpeg') {
    return bytes.length >= 4
      && bytes[0] === 0xff && bytes[1] === 0xd8
      && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  }
  if (mime === 'image/webp') {
    return bytes.length >= 16
      && bytes.toString('ascii', 0, 4) === 'RIFF'
      && bytes.toString('ascii', 8, 12) === 'WEBP'
      && bytes.readUInt32LE(4) + 8 === bytes.length;
  }
  return false;
}

@Injectable()
export class MediaAssetsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureCanEdit(target: Target, id: number, actorId: number) {
    const roles = await this.prisma.roleAssignment.findMany({
      where: { userId: actorId },
      select: { role: true, competitionId: true },
    });
    if (roles.some(r => r.role === Role.SYSTEM_ADMIN)) {
      await this.ensureExists(target, id);
      return;
    }
    const competitions = roles
      .filter(r => r.role === Role.COMPETITION_ADMIN && r.competitionId !== null)
      .map(r => r.competitionId as number);
    if (!competitions.length) throw new ForbiddenException('Competition admin permission required');

    if (target === 'team') {
      const team = await this.prisma.team.findUnique({
        where: { id }, select: { season: { select: { competitionId: true } } },
      });
      if (!team) throw new NotFoundException('Team not found');
      if (!competitions.includes(team.season.competitionId)) {
        throw new ForbiddenException('Cannot edit this team image');
      }
      return;
    }
    const player = await this.prisma.player.findUnique({
      where: { id },
      select: {
        createdByUserId: true,
        memberships: { select: { team: { select: { season: { select: { competitionId: true } } } } } },
      },
    });
    if (!player) throw new NotFoundException('Player not found');
    // Keep the same cross-competition restrictions as player-management update().
    if ((player.memberships.length === 0 && player.createdByUserId !== actorId)
      || player.memberships.some(m => !competitions.includes(m.team.season.competitionId))) {
      throw new ForbiddenException('Cannot edit this player image');
    }
  }

  private async ensureExists(target: Target, id: number) {
    const entity = target === 'team'
      ? await this.prisma.team.findUnique({ where: { id }, select: { id: true } })
      : await this.prisma.player.findUnique({ where: { id }, select: { id: true } });
    if (!entity) throw new NotFoundException(target === 'team' ? 'Team not found' : 'Player not found');
  }

  async read(target: Target, id: number) {
    await this.ensureExists(target, id);
    const asset = target === 'team'
      ? await this.prisma.imageAsset.findUnique({ where: { teamId: id } })
      : await this.prisma.imageAsset.findUnique({ where: { playerId: id } });
    if (!asset) throw new NotFoundException('Image not uploaded yet');
    return asset;
  }

  async save(target: Target, id: number, actorId: number, input: UploadImageDto) {
    await this.ensureCanEdit(target, id, actorId);
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.base64)) {
      throw new BadRequestException('Invalid Base64 image data');
    }
    const bytes = Buffer.from(input.base64, 'base64');
    if (bytes.length === 0 || bytes.length > 512 * 1024) {
      throw new BadRequestException('Image must be 512 KiB or smaller');
    }
    if (!isValidImage(bytes, input.mimeType)) {
      throw new BadRequestException('Image format does not match the file content');
    }
    const values = { mimeType: input.mimeType, bytes };
    if (target === 'team') {
      await this.prisma.imageAsset.upsert({
        where: { teamId: id },
        create: { teamId: id, ...values },
        update: values,
      });
    } else {
      await this.prisma.imageAsset.upsert({
        where: { playerId: id },
        create: { playerId: id, ...values },
        update: values,
      });
    }
    return { uploaded: true };
  }

  async remove(target: Target, id: number, actorId: number) {
    await this.ensureCanEdit(target, id, actorId);
    if (target === 'team') {
      await this.prisma.imageAsset.deleteMany({ where: { teamId: id } });
    } else {
      await this.prisma.imageAsset.deleteMany({ where: { playerId: id } });
    }
    return { deleted: true };
  }
}
