import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, Res, UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Role } from '../../generated/prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { MediaAssetsService } from './media-assets.service';
import { UploadImageDto } from './upload-image.dto';

type AuthorizedRequest = Request & { user: { sub: number } };

@Controller('media')
export class MediaAssetsController {
  constructor(private readonly media: MediaAssetsService) {}

  private async sendImage(target: 'team' | 'player', id: number, response: Response) {
    const image = await this.media.read(target, id);
    response.set({
      'Content-Type': image.mimeType,
      'Content-Length': String(image.bytes.length),
      'Cache-Control': 'public, max-age=60',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    response.send(Buffer.from(image.bytes));
  }

  @Get('teams/:id')
  getTeam(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    return this.sendImage('team', id, res);
  }

  @Get('players/:id')
  getPlayer(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    return this.sendImage('player', id, res);
  }

  @Post('teams/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  uploadTeam(@Param('id', ParseIntPipe) id: number, @Req() req: AuthorizedRequest, @Body() dto: UploadImageDto) {
    return this.media.save('team', id, req.user.sub, dto);
  }

  @Post('players/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  uploadPlayer(@Param('id', ParseIntPipe) id: number, @Req() req: AuthorizedRequest, @Body() dto: UploadImageDto) {
    return this.media.save('player', id, req.user.sub, dto);
  }

  @Delete('teams/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  deleteTeam(@Param('id', ParseIntPipe) id: number, @Req() req: AuthorizedRequest) {
    return this.media.remove('team', id, req.user.sub);
  }

  @Delete('players/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.COMPETITION_ADMIN)
  deletePlayer(@Param('id', ParseIntPipe) id: number, @Req() req: AuthorizedRequest) {
    return this.media.remove('player', id, req.user.sub);
  }
}
