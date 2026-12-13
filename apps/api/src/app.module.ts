import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { CompetitionsModule } from './competitions/competitions.module';
import { SeasonsModule } from './seasons/seasons.module';
import { TeamsModule } from './teams/teams.module';
import { PlayersModule } from './players/players.module';
import { MatchesModule } from './matches/matches.module';
import { MatchEventsModule } from './match-events/match-events.module';
import { StaffMembersModule } from './staff-members/staff-members.module';
import { MatchSquadsModule } from './match-squads/match-squads.module';
import { MatchReportsModule } from './match-reports/match-reports.module';
import { CompetitionDelegationModule } from './competition-delegation/competition-delegation.module';
import { PlayerManagementModule } from './player-management/player-management.module';
import { MediaAssetsModule } from './media-assets/media-assets.module';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    AuthModule,
    CompetitionsModule,
    SeasonsModule,
    TeamsModule,
    PlayersModule,
    MatchesModule,
    MatchEventsModule,
    StaffMembersModule,
    MatchSquadsModule,
    MatchReportsModule,
    CompetitionDelegationModule,
    PlayerManagementModule,
    MediaAssetsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
