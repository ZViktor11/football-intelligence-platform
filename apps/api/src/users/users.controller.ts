import {
  Controller,
  Delete,
  Body,
  Post,
  Req,
  Get,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { AssignUserRoleDto } from './dto/assign-user-role.dto';
import { AssignMatchAdminDto } from './dto/assign-match-admin.dto';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../../generated/prisma/client';

@Controller('users')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.SYSTEM_ADMIN)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }
  @Get(':id/assignments')
  assignments(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getUserAssignments(id);
  }

  @Post(':id/roles')
  assignRole(@Param('id', ParseIntPipe) id: number, @Body() dto: AssignUserRoleDto) {
    return this.usersService.assignRole(id, dto.role, dto.competitionId);
  }

  @Delete(':id/roles/:assignmentId')
  revokeRole(
    @Param('id', ParseIntPipe) id: number,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Req() request: Request,
  ) {
    return this.usersService.revokeRole(id, assignmentId, request['user'].sub);
  }

  @Post(':id/matches')
  assignMatch(@Param('id', ParseIntPipe) id: number, @Body() dto: AssignMatchAdminDto) {
    return this.usersService.assignMatch(id, dto.matchId);
  }

  @Delete(':id/matches/:assignmentId')
  revokeMatch(
    @Param('id', ParseIntPipe) id: number,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    return this.usersService.revokeMatch(id, assignmentId);
  }

}
