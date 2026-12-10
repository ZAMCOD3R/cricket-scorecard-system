import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, Optional } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AuthService } from './auth.service.js';
import { AuthenticatedUser, UserRole } from './auth.constants.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly supabaseService: SupabaseService,
    @Optional() private readonly authService?: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.substring(7).trim();
    if (!token) {
      throw new UnauthorizedException('Token not provided');
    }

    // 1. Check local session (EmailJS auth flow)
    if (this.authService) {
      const local = this.authService.verifyLocalToken(token);
      if (local) {
        if (!local.user.emailConfirmed) {
          throw new UnauthorizedException('Email verification required to access protected resources');
        }
        request.user = {
          id: local.user.id,
          email: local.user.email,
          role: UserRole.ADMIN,
          academyId: local.user.academyId || this.authService.getUserAcademy(local.user.id) || null,
        } as AuthenticatedUser;
        return true;
      }

      if (token.startsWith('ejs.') || token.startsWith('ejs-')) {
        throw new UnauthorizedException('Invalid or expired authentication token');
      }
    }

    // 2. Supabase token verification
    try {
      const client = this.supabaseService.getClient();
      const { data, error } = await client.auth.getUser(token);

      if (error || !data?.user) {
        throw new UnauthorizedException('Invalid or expired authentication token');
      }

      // Enforce email verification for protected admin/scorer operations
      if (!data.user.email_confirmed_at) {
        throw new UnauthorizedException('Email verification required to access protected resources');
      }

      const role = (data.user.user_metadata?.role as UserRole) || UserRole.ADMIN;
      const academyId = (data.user.user_metadata?.academy_id as string | undefined) || null;

      request.user = {
        id: data.user.id,
        email: data.user.email || '',
        role,
        academyId,
      } as AuthenticatedUser;

      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Failed to authenticate token');
    }
  }
}
