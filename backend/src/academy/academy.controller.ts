import { Controller, Get, Post, Body, Headers, Query } from '@nestjs/common';
import { AcademyService, CreateAcademyDto } from './academy.service.js';
import { AuthService } from '../auth/auth.service.js';

@Controller('academy')
export class AcademyController {
  constructor(
    private readonly academyService: AcademyService,
    private readonly authService: AuthService
  ) {}

  @Post()
  async createAcademy(
    @Body() dto: CreateAcademyDto,
    @Headers('authorization') authHeader?: string
  ) {
    let userId = 'admin-user';
    let userEmail: string | undefined;
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      try {
        const session = await this.authService.getSession(token);
        if (session && session.user) {
          userId = session.user.id;
          userEmail = session.user.email;
        }
      } catch {
        // Fallback
      }
    }
    const academy = await this.academyService.createAcademy(userId, dto);
    if (userId) {
      this.authService.setUserAcademy(userId, academy.id, academy.name, userEmail);
    }
    return {
      success: true,
      message: 'Academy created successfully',
      data: academy,
    };
  }

  @Get('profile')
  async getProfile(
    @Headers('authorization') authHeader?: string,
    @Query('academyId') queryAcademyId?: string
  ) {
    let academyId = queryAcademyId;
    if (!academyId && authHeader) {
      const token = authHeader.replace('Bearer ', '');
      try {
        const session = await this.authService.getSession(token);
        if (session && session.user) {
          if (!session.user.academyId) {
            // Authenticated user does not yet have an academy assigned
            return null;
          }
          academyId = session.user.academyId;
        }
      } catch {
        // Fallback
      }
    }
    const profile = await this.academyService.getAcademyProfile(academyId);
    return profile;
  }
}
