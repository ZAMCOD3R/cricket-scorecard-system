import { Module, Global } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { EmailJsService } from './emailjs.service.js';

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RolesGuard, EmailJsService],
  exports: [AuthService, JwtAuthGuard, RolesGuard, EmailJsService],
})
export class AuthModule {}