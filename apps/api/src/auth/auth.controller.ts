import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { Role } from '../../generated/prisma/client';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { LoginRateLimitGuard } from './login-rate-limit.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(LoginRateLimitGuard)
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @UseGuards(LoginRateLimitGuard)
  @HttpCode(200)
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  getProfile(@Req() request: Request) {
    return request['user'];
  }

  @Get('admin-context')
  @UseGuards(AuthGuard)
  adminContext(@Req() request: Request) {
    return this.authService.adminContext(request['user'].sub);
  }

  @Get('admin-test')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  adminTest() {
    return {
      message: 'System admin access granted',
    };
  }
}
