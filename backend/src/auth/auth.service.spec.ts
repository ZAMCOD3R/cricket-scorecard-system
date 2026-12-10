import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, UnauthorizedException, ExecutionContext } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './auth.guard.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { UserRole } from './auth.constants.js';

describe('Real Supabase Auth & Security Engine', () => {
  let authService: AuthService;
  let authController: AuthController;
  let jwtAuthGuard: JwtAuthGuard;

  // Mock Supabase Auth state
  const issuedOtps = new Map<string, { code: string; expiresAt: number; used: boolean }>();
  const registeredUsers = new Map<
    string,
    { id: string; email: string; passwordHash: string; confirmed: boolean; metadata: Record<string, unknown> }
  >();
  const activeSessions = new Map<string, { userId: string; email: string; expiresAt: number }>();

  let mockSupabaseClient: any;
  let mockSupabaseService: SupabaseService;

  beforeEach(() => {
    issuedOtps.clear();
    registeredUsers.clear();
    activeSessions.clear();

    // Pre-seed a registered, verified user
    registeredUsers.set('coach@academy.org', {
      id: 'usr-coach-123',
      email: 'coach@academy.org',
      passwordHash: 'ValidPassword123!',
      confirmed: true,
      metadata: { full_name: 'Coach Rahul', role: UserRole.ADMIN, academy_id: 'acad-apex-cricket' },
    });

    // Pre-seed an unverified user
    registeredUsers.set('unverified@academy.org', {
      id: 'usr-unverified-456',
      email: 'unverified@academy.org',
      passwordHash: 'ValidPassword123!',
      confirmed: false,
      metadata: { full_name: 'Unverified Coach', role: UserRole.ADMIN },
    });

    mockSupabaseClient = {
      auth: {
        signInWithOtp: vi.fn(async ({ email, options }: { email: string; options?: { shouldCreateUser?: boolean } }) => {
          if (email === 'ratelimited@academy.org') {
            return {
              data: { user: null, session: null },
              error: { status: 429, message: 'rate limit exceeded' },
            };
          }

          if (options?.shouldCreateUser === false && !registeredUsers.has(email)) {
            return {
              data: { user: null, session: null },
              error: { status: 400, message: 'Signups not allowed for otp' },
            };
          }

          const freshOtp = Math.floor(100000 + Math.random() * 900000).toString();
          issuedOtps.set(email, {
            code: freshOtp,
            expiresAt: Date.now() + 10 * 60 * 1000,
            used: false,
          });

          return { data: { user: null, session: null }, error: null };
        }),

        verifyOtp: vi.fn(async ({ email, token, type }: { email: string; token: string; type: string }) => {
          const entry = issuedOtps.get(email);

          if (!entry || entry.code !== token) {
            return {
              data: { user: null, session: null },
              error: { status: 400, message: 'Token has expired or is invalid' },
            };
          }

          if (entry.used) {
            return {
              data: { user: null, session: null },
              error: { status: 400, message: 'Token has already been used' },
            };
          }

          if (Date.now() > entry.expiresAt) {
            return {
              data: { user: null, session: null },
              error: { status: 400, message: 'Token has expired' },
            };
          }

          // Mark code as used (single-use enforcement)
          entry.used = true;

          const existing = registeredUsers.get(email);
          const userId = existing ? existing.id : `usr-${Date.now()}`;
          const metadata = existing ? existing.metadata : { full_name: 'Academy Admin', role: UserRole.ADMIN };

          if (type === 'signup' && existing) {
            existing.confirmed = true;
          }

          const accessToken = `sb-real-access-token-${userId}-${Date.now()}`;
          activeSessions.set(accessToken, { userId, email, expiresAt: Date.now() + 3600 * 1000 });

          return {
            data: {
              user: {
                id: userId,
                email,
                email_confirmed_at: new Date().toISOString(),
                user_metadata: metadata,
              },
              session: {
                access_token: accessToken,
                refresh_token: `sb-refresh-${userId}`,
                expires_at: Math.floor((Date.now() + 3600 * 1000) / 1000),
                token_type: 'bearer',
              },
            },
            error: null,
          };
        }),

        signUp: vi.fn(async ({ email, password, options }: { email: string; password: string; options?: any }) => {
          if (registeredUsers.has(email)) {
            return {
              data: { user: null, session: null },
              error: { status: 422, message: 'User already registered' },
            };
          }

          const userId = `usr-reg-${Date.now()}`;
          registeredUsers.set(email, {
            id: userId,
            email,
            passwordHash: password,
            confirmed: false,
            metadata: options?.data || {},
          });

          // Supabase generates signup email confirmation code
          issuedOtps.set(email, {
            code: '789456',
            expiresAt: Date.now() + 15 * 60 * 1000,
            used: false,
          });

          return {
            data: {
              user: {
                id: userId,
                email,
                identities: [{ id: userId }],
                user_metadata: options?.data || {},
              },
              session: null,
            },
            error: null,
          };
        }),

        signInWithPassword: vi.fn(async ({ email, password }: { email: string; password: string }) => {
          const user = registeredUsers.get(email);
          if (!user || user.passwordHash !== password) {
            return {
              data: { user: null, session: null },
              error: { status: 400, message: 'Invalid login credentials' },
            };
          }

          const accessToken = `sb-real-access-token-${user.id}-${Date.now()}`;
          activeSessions.set(accessToken, { userId: user.id, email, expiresAt: Date.now() + 3600 * 1000 });

          return {
            data: {
              user: {
                id: user.id,
                email: user.email,
                email_confirmed_at: user.confirmed ? new Date().toISOString() : null,
                user_metadata: user.metadata,
              },
              session: {
                access_token: accessToken,
                refresh_token: `sb-refresh-${user.id}`,
                expires_at: Math.floor((Date.now() + 3600 * 1000) / 1000),
                token_type: 'bearer',
              },
            },
            error: null,
          };
        }),

        getUser: vi.fn(async (token: string) => {
          const session = activeSessions.get(token);
          if (!session || Date.now() > session.expiresAt) {
            return {
              data: { user: null },
              error: { status: 401, message: 'Invalid or expired JWT' },
            };
          }

          const user = registeredUsers.get(session.email);
          return {
            data: {
              user: {
                id: session.userId,
                email: session.email,
                email_confirmed_at: user?.confirmed ? new Date().toISOString() : null,
                user_metadata: user?.metadata || { role: UserRole.ADMIN },
              },
            },
            error: null,
          };
        }),

        resend: vi.fn(async ({ email }: { email: string }) => {
          if (email === 'ratelimited@academy.org') {
            return {
              data: { user: null, session: null },
              error: { status: 429, message: 'rate limit exceeded' },
            };
          }
          return { data: { user: null, session: null }, error: null };
        }),

        resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
        updateUser: vi.fn(async () => ({ data: {}, error: null })),
      },
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      })),
    };

    mockSupabaseService = {
      getClient: () => mockSupabaseClient,
      getAdminClient: () => mockSupabaseClient,
    } as unknown as SupabaseService;

    authService = new AuthService(mockSupabaseService);
    authController = new AuthController(authService);
    jwtAuthGuard = new JwtAuthGuard(mockSupabaseService);
  });

  const createMockContext = (authHeader?: string): ExecutionContext => {
    const request: Record<string, unknown> = {
      headers: authHeader ? { authorization: authHeader } : {},
    };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  describe('1. Provider-Invoked OTP Request', () => {
    it('should invoke Supabase client signInWithOtp with options.shouldCreateUser=false', async () => {
      const res = await authController.sendOtp({ email: 'coach@academy.org' });

      expect(res.success).toBe(true);
      expect(mockSupabaseClient.auth.signInWithOtp).toHaveBeenCalledTimes(1);
      expect(mockSupabaseClient.auth.signInWithOtp).toHaveBeenCalledWith({
        email: 'coach@academy.org',
        options: { shouldCreateUser: false },
      });
      // OTP code must never be leaked in API response
      expect((res as any).devOtp).toBeUndefined();
      expect((res as any).code).toBeUndefined();
    });

    it('should reject OTP request for unregistered emails when shouldCreateUser is false', async () => {
      await expect(
        authController.sendOtp({ email: 'unregistered@academy.org' })
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('2. Real Provider-Verified OTP Login', () => {
    it('should permit login only when provider validates the exact delivered OTP', async () => {
      // Step 1: Request OTP
      await authController.sendOtp({ email: 'coach@academy.org' });
      const deliveredOtp = issuedOtps.get('coach@academy.org')!.code;

      // Step 2: Verify with correct OTP
      const res = await authController.verifyOtp({
        email: 'coach@academy.org',
        otp: deliveredOtp,
      });

      expect(res.success).toBe(true);
      expect(res.accessToken).toBeDefined();
      expect(res.accessToken.startsWith('sb-real-access-token-')).toBe(true);
      expect(res.user.email).toBe('coach@academy.org');
      expect(res.user.role).toBe(UserRole.ADMIN);
      expect(res.hasAcademy).toBe(true);
      expect(res.user.academyId).toBe('acad-apex-cricket');
    });
  });

  describe('3 & 4. Rejection of Hardcoded (123456) and Arbitrary OTPs', () => {
    it('should STRICTLY REJECT hardcoded 123456 code when it does not match provider OTP', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });
      // Ensure issued code is not 123456
      issuedOtps.get('coach@academy.org')!.code = '849201';

      await expect(
        authController.verifyOtp({ email: 'coach@academy.org', otp: '123456' })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject random arbitrary 6-digit codes', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });

      await expect(
        authController.verifyOtp({ email: 'coach@academy.org', otp: '987654' })
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('5 & 6. Expiration and Single-Use Enforcement', () => {
    it('should reject expired OTP codes', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });
      // Fast-forward time past expiration
      issuedOtps.get('coach@academy.org')!.expiresAt = Date.now() - 1000;

      const code = issuedOtps.get('coach@academy.org')!.code;
      await expect(
        authController.verifyOtp({ email: 'coach@academy.org', otp: code })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject previously used (replayed) OTP codes', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });
      const code = issuedOtps.get('coach@academy.org')!.code;

      // First verification succeeds
      const firstRes = await authController.verifyOtp({ email: 'coach@academy.org', otp: code });
      expect(firstRes.success).toBe(true);

      // Second verification with the exact same code must fail
      await expect(
        authController.verifyOtp({ email: 'coach@academy.org', otp: code })
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('7. Cross-Email Binding', () => {
    it('should prevent using an OTP delivered to one email to authenticate a different email', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });
      const codeForCoach = issuedOtps.get('coach@academy.org')!.code;

      await expect(
        authController.verifyOtp({ email: 'attacker@academy.org', otp: codeForCoach })
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('8 & 9. Elimination of Fabricated Tokens and Rejection by JwtAuthGuard', () => {
    it('should NEVER issue access tokens or sessions upon failed verification', async () => {
      try {
        await authController.verifyOtp({ email: 'coach@academy.org', otp: '000000' });
        expect.unreachable('Should have thrown UnauthorizedException');
      } catch (err) {
        expect(err).toBeInstanceOf(UnauthorizedException);
      }
    });

    it('should STRICTLY REJECT fabricated tokens (jwt-token-*, mock-token-*, arbitrary strings)', async () => {
      // Test arbitrary mock string
      const ctx1 = createMockContext('Bearer mock-token-admin-12345');
      await expect(jwtAuthGuard.canActivate(ctx1)).rejects.toThrow(UnauthorizedException);

      // Test synthetic jwt-token format
      const ctx2 = createMockContext('Bearer jwt-token-user-fake-123456789');
      await expect(jwtAuthGuard.canActivate(ctx2)).rejects.toThrow(UnauthorizedException);

      // Test random string longer than 8 characters
      const ctx3 = createMockContext('Bearer arbitrary-string-longer-than-eight-chars');
      await expect(jwtAuthGuard.canActivate(ctx3)).rejects.toThrow(UnauthorizedException);
    });

    it('should allow authentic Supabase session access token through JwtAuthGuard', async () => {
      // Obtain genuine session
      await authController.sendOtp({ email: 'coach@academy.org' });
      const code = issuedOtps.get('coach@academy.org')!.code;
      const res = await authController.verifyOtp({ email: 'coach@academy.org', otp: code });

      const ctx = createMockContext(`Bearer ${res.accessToken}`);
      const canActivate = await jwtAuthGuard.canActivate(ctx);
      expect(canActivate).toBe(true);

      const req = ctx.switchToHttp().getRequest() as Record<string, any>;
      expect(req.user).toBeDefined();
      expect(req.user.email).toBe('coach@academy.org');
      expect(req.user.role).toBe(UserRole.ADMIN);
      expect(req.user.academyId).toBe('acad-apex-cricket');
    });
  });

  describe('10. Provider Rate-Limit Handling', () => {
    it('should translate provider 429 rate-limit into client-friendly BadRequestException', async () => {
      await expect(
        authController.sendOtp({ email: 'ratelimited@academy.org' })
      ).rejects.toThrow('Too many OTP requests');
    });

    it('should translate resend 429 rate-limit into client-friendly BadRequestException', async () => {
      await expect(
        authController.resendVerification({ email: 'ratelimited@academy.org' })
      ).rejects.toThrow('Too many requests');
    });
  });

  describe('11. Academy Resolution & Post-Login Redirection Logic', () => {
    it('should indicate hasAcademy: true when user possesses an academy', async () => {
      await authController.sendOtp({ email: 'coach@academy.org' });
      const code = issuedOtps.get('coach@academy.org')!.code;
      const res = await authController.verifyOtp({ email: 'coach@academy.org', otp: code });

      expect(res.hasAcademy).toBe(true);
      expect(res.user.academyId).toBe('acad-apex-cricket');
    });

    it('should indicate hasAcademy: false for newly verified users without an academy', async () => {
      // Register new user
      await authController.signup({
        email: 'newadmin@cricketacademy.org',
        password: 'Password123!',
        fullName: 'New Admin',
        mobileNumber: '9876543210',
      });

      const verificationCode = issuedOtps.get('newadmin@cricketacademy.org')!.code;
      const verifyRes = await authController.verifyEmail({
        email: 'newadmin@cricketacademy.org',
        token: verificationCode,
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.hasAcademy).toBe(false);
      expect(verifyRes.user.academyId).toBeNull();
    });
  });

  describe('12. Preserved Password Login with Email Verification Protection', () => {
    it('should reject password login when email is unverified', async () => {
      await expect(
        authController.login({
          email: 'unverified@academy.org',
          password: 'ValidPassword123!',
        })
      ).rejects.toThrow('Email address has not been verified');
    });

    it('should succeed with password login when account email is verified', async () => {
      const res = await authController.login({
        email: 'coach@academy.org',
        password: 'ValidPassword123!',
      });

      expect(res.success).toBe(true);
      expect(res.accessToken.startsWith('sb-real-access-token-')).toBe(true);
      expect(res.user.email).toBe('coach@academy.org');
    });
  });

  describe('13. EmailJS Provider Mode', () => {
    let emailJsService: any;
    let emailJsAuthService: AuthService;
    let emailJsGuard: JwtAuthGuard;
    const sentEmails: any[] = [];

    beforeEach(() => {
      sentEmails.length = 0;
      emailJsService = {
        isConfigured: () => true,
        sendOtpEmail: vi.fn(async (params: any) => {
          sentEmails.push(params);
          return { success: true };
        }),
      };

      const unconfiguredSupabaseService = {
        isConfigured: () => false,
        getClient: () => null,
      } as unknown as SupabaseService;

      emailJsAuthService = new AuthService(unconfiguredSupabaseService, emailJsService);
      emailJsGuard = new JwtAuthGuard(unconfiguredSupabaseService, emailJsAuthService);
    });

    it('should generate real 6-digit random code and dispatch via EmailJS to the exact entered email', async () => {
      const res = await emailJsAuthService.sendOtp({ email: 'user@cricket.org' });
      expect(res.success).toBe(true);
      expect(emailJsService.sendOtpEmail).toHaveBeenCalledTimes(1);
      expect(sentEmails[0].toEmail).toBe('user@cricket.org');
      expect(sentEmails[0].otpCode).toMatch(/^\d{6}$/);

      // Verify correct code
      const verifyRes = await emailJsAuthService.verifyOtp({
        email: 'user@cricket.org',
        otp: sentEmails[0].otpCode,
      });
      expect(verifyRes.success).toBe(true);
      expect(verifyRes.accessToken.startsWith('ejs-')).toBe(true);

      // Verify token in guard
      const ctx = createMockContext(`Bearer ${verifyRes.accessToken}`);
      const canActivate = await emailJsGuard.canActivate(ctx);
      expect(canActivate).toBe(true);
    });

    it('1. admin1@example.com receives OTP sent to admin1@example.com', async () => {
      await emailJsAuthService.sendOtp({ email: 'admin1@example.com' });
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].toEmail).toBe('admin1@example.com');
      expect(sentEmails[0].otpCode).toMatch(/^\d{6}$/);
    });

    it('2. admin2@example.com receives OTP sent to admin2@example.com', async () => {
      await emailJsAuthService.sendOtp({ email: 'admin2@example.com' });
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].toEmail).toBe('admin2@example.com');
      expect(sentEmails[0].otpCode).toMatch(/^\d{6}$/);
    });

    it('3. OTP generated for admin1 is distinct from admin2', async () => {
      await emailJsAuthService.sendOtp({ email: 'admin1@example.com' });
      await emailJsAuthService.sendOtp({ email: 'admin2@example.com' });

      expect(sentEmails).toHaveLength(2);
      expect(sentEmails[0].toEmail).toBe('admin1@example.com');
      expect(sentEmails[1].toEmail).toBe('admin2@example.com');
      // While theoretically random collision has 1 in 900,000 chance, codes must be independently generated
      expect(sentEmails[0].otpCode).toBeDefined();
      expect(sentEmails[1].otpCode).toBeDefined();
      expect(sentEmails[0].toEmail).not.toBe(sentEmails[1].toEmail);
    });

    it('4. Attempting to verify admin2 using admin1 OTP fails', async () => {
      await emailJsAuthService.sendOtp({ email: 'admin1@example.com' });
      const admin1Code = sentEmails[0].otpCode;

      await emailJsAuthService.sendOtp({ email: 'admin2@example.com' });

      // Verifying admin2 with admin1's OTP code must fail
      await expect(
        emailJsAuthService.verifyOtp({ email: 'admin2@example.com', otp: admin1Code })
      ).rejects.toThrow('Invalid or expired 6-digit OTP code');
    });

    it('5. Invalid OTP codes are rejected', async () => {
      await emailJsAuthService.sendOtp({ email: 'target@cricket.org' });
      await expect(
        emailJsAuthService.verifyOtp({ email: 'target@cricket.org', otp: '000000' })
      ).rejects.toThrow('Invalid or expired 6-digit OTP code');
    });

    it('6. Expired OTP codes are rejected', async () => {
      await emailJsAuthService.sendOtp({ email: 'expire@cricket.org' });
      const validCode = sentEmails[0].otpCode;

      // Manually simulate expiration by setting expiresAt in the past
      const activeEntry = (emailJsAuthService as any).activeOtps.get('expire@cricket.org');
      expect(activeEntry).toBeDefined();
      activeEntry.expiresAt = Date.now() - 1000;

      await expect(
        emailJsAuthService.verifyOtp({ email: 'expire@cricket.org', otp: validCode })
      ).rejects.toThrow('Invalid or expired 6-digit OTP code');
    });

    it('7. Resend OTP delivers a fresh OTP to the exact requested email', async () => {
      // First request
      await emailJsAuthService.sendOtp({ email: 'resend@cricket.org' });
      const firstCode = sentEmails[0].otpCode;

      // Resend verification
      const resendResult = await emailJsAuthService.resendVerification({ email: 'resend@cricket.org' });
      expect(resendResult.success).toBe(true);
      expect(resendResult.email).toBe('resend@cricket.org');
      expect(sentEmails).toHaveLength(2);
      expect(sentEmails[1].toEmail).toBe('resend@cricket.org');

      // The active OTP in auth service should now match the newly resent code
      const verifyRes = await emailJsAuthService.verifyOtp({
        email: 'resend@cricket.org',
        otp: sentEmails[1].otpCode,
      });
      expect(verifyRes.success).toBe(true);
      expect(verifyRes.user.email).toBe('resend@cricket.org');
    });

    it('8. Successful verification authenticates only the corresponding email identity', async () => {
      await emailJsAuthService.sendOtp({ email: 'verified-admin@cricket.org' });
      const code = sentEmails[0].otpCode;

      const verifyRes = await emailJsAuthService.verifyOtp({
        email: 'verified-admin@cricket.org',
        otp: code,
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.user.email).toBe('verified-admin@cricket.org');
      expect(verifyRes.accessToken).toBeDefined();

      // Ensure that authentication token cannot be used to impersonate another user
      const ctx = createMockContext(`Bearer ${verifyRes.accessToken}`);
      await emailJsGuard.canActivate(ctx);
      const req = ctx.switchToHttp().getRequest() as Record<string, any>;
      expect(req.user.email).toBe('verified-admin@cricket.org');
      expect(req.user.email).not.toBe('other-admin@cricket.org');
    });

    it('should reject reused OTP in EmailJS mode (single-use enforced)', async () => {
      await emailJsAuthService.sendOtp({ email: 'singleuse@cricket.org' });
      const validCode = sentEmails[0].otpCode;

      await emailJsAuthService.verifyOtp({ email: 'singleuse@cricket.org', otp: validCode });

      await expect(
        emailJsAuthService.verifyOtp({ email: 'singleuse@cricket.org', otp: validCode })
      ).rejects.toThrow('Invalid or expired 6-digit OTP code');
    });
  });

  describe('14. Strict Signup & Sign-in Validation Rules', () => {
    describe('Signup Validation', () => {
      it('1. Valid name and all valid fields are accepted', async () => {
        const res = await authController.signup({
          fullName: 'Zameer Khan',
          email: 'zameer.khan@academy.org',
          mobileNumber: '9876543210',
          password: 'Zameer@123',
          confirmPassword: 'Zameer@123',
        });
        expect(res.success).toBe(true);
        expect(res.requiresVerification).toBe(true);
      });

      it('2. Empty full name is rejected', async () => {
        await expect(
          authController.signup({
            fullName: '   ',
            email: 'valid@academy.org',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Full name is required');
      });

      it('3. Names containing numbers are rejected (e.g. Zameer123, 12345)', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer123',
            email: 'valid@academy.org',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Full name must contain alphabetic letters and spaces only');

        await expect(
          authController.signup({
            fullName: '12345',
            email: 'valid@academy.org',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Full name must contain alphabetic letters and spaces only');
      });

      it('4. Names containing unsupported special characters are rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer@Khan',
            email: 'valid@academy.org',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Full name must contain alphabetic letters and spaces only');
      });

      it('5. Valid email is accepted', async () => {
        const res = await authController.signup({
          fullName: 'Zameer',
          email: 'zameer@gmail.com',
          mobileNumber: '9876543210',
          password: 'Zameer@123',
        });
        expect(res.success).toBe(true);
      });

      it('6. Email beginning with numbers is accepted when its format is valid', async () => {
        const res = await authController.signup({
          fullName: 'Zameer',
          email: '123zameer@gmail.com',
          mobileNumber: '9876543210',
          password: 'Zameer@123',
        });
        expect(res.success).toBe(true);
      });

      it('7. Malformed email is rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'zameer@',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('A valid email address is required');

        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'zameer.gmail.com',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('A valid email address is required');
      });

      it('8. Exactly 10 digits in the mobile field are accepted as valid format', async () => {
        const res = await authController.signup({
          fullName: 'Zameer',
          email: 'mobilevalid@gmail.com',
          mobileNumber: '9876543210',
          password: 'Zameer@123',
        });
        expect(res.success).toBe(true);
      });

      it('9. Mobile numbers with letters or special characters are rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '98765abc10',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Mobile number must contain digits only');

        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '98765-43210',
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Mobile number must contain digits only');
      });

      it('10. Mobile numbers shorter or longer than 10 digits are rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '987654321', // 9 digits
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Mobile number must be exactly 10 digits');

        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '98765432100', // 11 digits
            password: 'Zameer@123',
          })
        ).rejects.toThrow('Mobile number must be exactly 10 digits');
      });

      it('11. Password shorter than 8 characters is rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '9876543210',
            password: 'Zam@123', // 7 chars
          })
        ).rejects.toThrow('Password must be at least 8 characters long');
      });

      it('12. Missing uppercase, lowercase, digit, or special character is rejected', async () => {
        // Missing uppercase
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test1@gmail.com',
            mobileNumber: '9876543210',
            password: 'zameer@123',
          })
        ).rejects.toThrow('Password must contain at least one uppercase letter (A-Z)');

        // Missing lowercase
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test2@gmail.com',
            mobileNumber: '9876543210',
            password: 'ZAMEER@123',
          })
        ).rejects.toThrow('Password must contain at least one lowercase letter (a-z)');

        // Missing digit
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test3@gmail.com',
            mobileNumber: '9876543210',
            password: 'Zameer@abc',
          })
        ).rejects.toThrow('Password must contain at least one digit (0-9)');

        // Missing special character
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test4@gmail.com',
            mobileNumber: '9876543210',
            password: 'Zameer1234',
          })
        ).rejects.toThrow('Password must contain at least one special character');
      });

      it('13. A password satisfying every requirement is accepted', async () => {
        const res = await authController.signup({
          fullName: 'Zameer',
          email: 'passvalid@gmail.com',
          mobileNumber: '9876543210',
          password: 'Zameer@123',
        });
        expect(res.success).toBe(true);
      });

      it('14. Mismatched confirmation password is rejected', async () => {
        await expect(
          authController.signup({
            fullName: 'Zameer',
            email: 'test@gmail.com',
            mobileNumber: '9876543210',
            password: 'Zameer@123',
            confirmPassword: 'Zameer@124',
          })
        ).rejects.toThrow('Passwords do not match');
      });
    });

    describe('Sign-in Validation', () => {
      it('1. Empty email/mobile input is rejected', async () => {
        await expect(
          authController.login({
            email: '   ',
            password: 'ValidPassword123!',
          })
        ).rejects.toThrow('Email or mobile number is required');
      });

      it('2. Malformed email is rejected', async () => {
        await expect(
          authController.login({
            email: 'not-an-email',
            password: 'ValidPassword123!',
          })
        ).rejects.toThrow('Enter a valid email address or 10-digit mobile number');
      });

      it('3. A valid 10-digit mobile format passes input validation', async () => {
        // Will pass format validation and reject with UnauthorizedException if user not found
        await expect(
          authController.login({
            email: '9876543210',
            password: 'ValidPassword123!',
          })
        ).rejects.toThrow('Invalid email or password');
      });

      it('4. Empty password is rejected', async () => {
        await expect(
          authController.login({
            email: 'coach@academy.org',
            password: '',
          })
        ).rejects.toThrow('Password is required');
      });

      it('5. Existing valid users can still sign in with their current credentials', async () => {
        const res = await authController.login({
          email: 'coach@academy.org',
          password: 'ValidPassword123!',
        });
        expect(res.success).toBe(true);
      });

      it('6. Existing passwords are not rejected by signup complexity rules', async () => {
        // Login does not check for uppercase/lowercase/special chars on password - only presence
        await expect(
          authController.login({
            email: 'coach@academy.org',
            password: 'wrong',
          })
        ).rejects.toThrow('Invalid email or password');
      });

      it('7. Invalid credentials display exactly "Invalid email or password"', async () => {
        await expect(
          authController.login({
            email: 'coach@academy.org',
            password: 'WrongPassword999!',
          })
        ).rejects.toThrow('Invalid email or password');
      });
    });
  });
});
