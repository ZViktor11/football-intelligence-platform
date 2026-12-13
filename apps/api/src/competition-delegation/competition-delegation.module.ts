import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CompetitionDelegationController } from './competition-delegation.controller';
import { CompetitionDelegationService } from './competition-delegation.service';

@Module({
  imports: [AuthModule],
  controllers: [CompetitionDelegationController],
  providers: [CompetitionDelegationService],
})
export class CompetitionDelegationModule {}
