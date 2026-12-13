import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaAssetsController } from './media-assets.controller';
import { MediaAssetsService } from './media-assets.service';

@Module({
  imports: [AuthModule],
  controllers: [MediaAssetsController],
  providers: [MediaAssetsService],
})
export class MediaAssetsModule {}
