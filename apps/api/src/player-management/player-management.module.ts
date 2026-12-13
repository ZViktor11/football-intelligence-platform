import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlayerManagementController } from './player-management.controller';
import { PlayerManagementService } from './player-management.service';

@Module({
  imports: [AuthModule],
  controllers: [PlayerManagementController],
  providers: [PlayerManagementService],
})
export class PlayerManagementModule {}
