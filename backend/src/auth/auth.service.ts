import { Injectable, UnauthorizedException, BadRequestException, Optional } from '@nestjs/common';
import { IsEmail, IsNotEmpty, IsString, IsOptional, MinLength } from 'class-validator';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { SupabaseService } from '../supabase/supabase.service.js';
import { UserRole } from './auth.constants.js';
import { EmailJsService } from './emailjs.service.js';
import { resolveAuthSecret } from './auth-secret.js';

export interface LocalUser {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  fullName: string;
  mobileNumber?: string;
  emailConfirmed: boolean;
  academyId?: string;
  academyName?: string;
}

export interface ActiveOtp {
  code: string;
  expiresAt: number;
  attempts: number;
  type: 'login' | 'signup';
  userData?: Partial<LocalUser>;
}

export interface LocalSession {
  userId: string;
  email: string;
  expiresAt: number;
}

export class SignUpDto {
  @IsEmail({}, { message: 'A valid email address is required' })
  @IsNotEmpty({ message: 'Email address is required' })
  email!: string;

  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  password!: string;

  @IsString({ message: 'Full name must be a string' })
  @IsNotEmpty({ message: 'Full name is required' })
  fullName!: string;

  @IsString({ message: 'Mobile number must be a string' })
  @IsNotEmpty({ message: 'Mobile number is required' })
  mobileNumber!: string;

  @IsString()
  @IsOptional()
  confirmPassword?: string;
}

export class VerifyEmailDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  token!: string;
}

export class ResendVerificationDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}

export class LoginDto {
  @IsString({ message: 'Email or mobile number is required' })
  @IsNotEmpty({ message: 'Email or mobile number is required' })
  email!: string;

  @IsString({ message: 'Password is required' })
  @IsNotEmpty({ message: 'Password is required' })
  password!: string;
}

export class SendOtpDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}

export class VerifyOtpDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  otp!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  password!: string;

  @IsString()
  @IsOptional()
  token?: string;
}

@Injectable()
export class AuthService {
  private userAcademyMap = new Map<string, string>(); // userId -> academyId
  private userAcademyNameMap = new Map<string, string>(); // userId -> academyName
  private localUsers = new Map<string, LocalUser>();
  private activeOtps = new Map<string, ActiveOtp>();
  private localSessions = new Map<string, LocalSession>();
  private readonly authSecret = resolveAuthSecret();
  private readonly storageFilePath = path.resolve(process.cwd(), 'data', 'auth-storage.json');

  constructor(
    private readonly supabaseService: SupabaseService,
    @Optional() private readonly emailJsService?: EmailJsService,
  ) {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      if (fs.existsSync(this.storageFilePath)) {
        const raw = fs.readFileSync(this.storageFilePath, 'utf8');
        const data = JSON.parse(raw);
        if (data.users && Array.isArray(data.users)) {
          for (const u of data.users) {
            this.localUsers.set(u.email, u);
          }
        }
        if (data.sessions && Array.isArray(data.sessions)) {
          for (const s of data.sessions) {
            if (s.expiresAt > Date.now()) {
              this.localSessions.set(s.token, {
                userId: s.userId,
                email: s.email,
                expiresAt: s.expiresAt,
              });
            }
          }
        }
        if (data.academyMap && typeof data.academyMap === 'object') {
          for (const [k, v] of Object.entries(data.academyMap)) {
            this.userAcademyMap.set(k, v as string);
          }
        }
        if (data.academyNameMap && typeof data.academyNameMap === 'object') {
          for (const [k, v] of Object.entries(data.academyNameMap)) {
            this.userAcademyNameMap.set(k, v as string);
          }
        }
      }
    } catch {
      // Ignore storage read error
    }
  }

  private saveToStorage(): void {
    try {
      const dir = path.dirname(this.storageFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const serialized = {
        users: Array.from(this.localUsers.values()),
        sessions: Array.from(this.localSessions.entries()).map(([token, s]) => ({ token, ...s })),
        academyMap: Object.fromEntries(this.userAcademyMap.entries()),
        academyNameMap: Object.fromEntries(this.userAcademyNameMap.entries()),
      };
      fs.writeFileSync(this.storageFilePath, JSON.stringify(serialized, null, 2), 'utf8');
    } catch {
      // Ignore storage write error
    }
  }

  setUserAcademy(userId: string, academyId: string, academyName?: string, userEmail?: string) {
    this.userAcademyMap.set(userId, academyId);
    if (userEmail) {
      this.userAcademyMap.set(userEmail, academyId);
    }
    if (academyName) {
      this.userAcademyNameMap.set(userId, academyName);
      if (userEmail) {
        this.userAcademyNameMap.set(userEmail, academyName);
      }
    }
    for (const [, user] of this.localUsers.entries()) {
      if (user.id === userId || (userEmail && user.email === userEmail)) {
        user.academyId = academyId;
        if (academyName) user.academyName = academyName;
      }
    }
    this.saveToStorage();
  }

  getUserAcademy(userId: string): string | null {
    return this.userAcademyMap.get(userId) || null;
  }

  getUserAcademyName(userId: string): string | null {
    return this.userAcademyNameMap.get(userId) || null;
  }

  isConfigured(): boolean {
    const sb = this.supabaseService.isConfigured ? this.supabaseService.isConfigured() : true;
    const ejs = this.emailJsService?.isConfigured ? this.emailJsService.isConfigured() : false;
    return sb || ejs;
  }

  isUsingEmailJs(): boolean {
    const sb = this.supabaseService.isConfigured ? this.supabaseService.isConfigured() : false;
    const ejs = this.emailJsService?.isConfigured ? this.emailJsService.isConfigured() : false;
    return !sb && ejs;
  }

  getStatus() {
    const sb = this.supabaseService.isConfigured ? this.supabaseService.isConfigured() : false;
    const ejs = this.emailJsService?.isConfigured ? this.emailJsService.isConfigured() : false;
    return {
      configured: sb || ejs,
      provider: sb ? 'supabase' : ejs ? 'emailjs' : 'none',
      supabase: sb,
      emailjs: ejs,
    };
  }

  verifyLocalToken(token: string): { user: LocalUser } | null {
    // 1. Check in-memory session map
    const session = this.localSessions.get(token);
    if (session) {
      if (Date.now() > session.expiresAt) {
        this.localSessions.delete(token);
        this.saveToStorage();
        return null;
      }
      let user = this.localUsers.get(session.email);
      if (!user) {
        user = {
          id: session.userId,
          email: session.email,
          fullName: 'Academy Admin',
          emailConfirmed: true,
          passwordHash: '',
          salt: '',
        };
        this.localUsers.set(session.email, user);
      }
      return { user };
    }

    // 2. Cryptographic signature check for self-contained signed ejs tokens (ejs-payload.signature or ejs.payload.signature)
    if (token.startsWith('ejs-') || token.startsWith('ejs.')) {
      if (token.includes('.')) {
        const parts = token.split('.');
        if (parts.length === 2) {
          const [prefixAndPayload, sig] = parts;
          const payloadStr = prefixAndPayload.replace(/^ejs[-.]/, '');
          try {
            const expectedSig = crypto.createHmac('sha256', this.authSecret).update(payloadStr).digest('base64url');
            if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
              const payload = JSON.parse(Buffer.from(payloadStr, 'base64url').toString('utf8'));
              if (payload.expiresAt && Date.now() < payload.expiresAt) {
                let user = this.localUsers.get(payload.email);
                if (!user) {
                  user = {
                    id: payload.userId,
                    email: payload.email,
                    fullName: payload.fullName || 'Academy Admin',
                    emailConfirmed: true,
                    passwordHash: '',
                    salt: '',
                    academyId: payload.academyId,
                    academyName: payload.academyName,
                  };
                  this.localUsers.set(payload.email, user);
                }
                if (payload.academyId) {
                  this.userAcademyMap.set(payload.userId, payload.academyId);
                }
                if (payload.academyName) {
                  this.userAcademyNameMap.set(payload.userId, payload.academyName);
                }
                this.localSessions.set(token, {
                  userId: payload.userId,
                  email: payload.email,
                  expiresAt: payload.expiresAt,
                });
                return { user };
              }
            }
          } catch {
            // Invalid signature or payload
          }
        }
      }

      // 3. Fallback: reload from storage file
      this.loadFromStorage();
      const reloadedSession = this.localSessions.get(token);
      if (reloadedSession && Date.now() <= reloadedSession.expiresAt) {
        const user = this.localUsers.get(reloadedSession.email);
        if (user) return { user };
      }
    }

    return null;
  }

  private createLocalSession(user: LocalUser): { accessToken: string; expiresAt: number } {
    const expiresAtSec = Math.floor(Date.now() / 1000) + 7 * 24 * 3600; // 7 days
    const expiresAtMs = expiresAtSec * 1000;
    const academyId = user.academyId || this.userAcademyMap.get(user.id) || null;
    const academyName = user.academyName || this.userAcademyNameMap.get(user.id) || null;

    const payloadObj = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName || 'Academy Admin',
      academyId,
      academyName,
      expiresAt: expiresAtMs,
    };
    const payloadStr = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const signature = crypto.createHmac('sha256', this.authSecret).update(payloadStr).digest('base64url');
    const token = `ejs-${payloadStr}.${signature}`;

    this.localSessions.set(token, {
      userId: user.id,
      email: user.email,
      expiresAt: expiresAtMs,
    });
    this.saveToStorage();

    return { accessToken: token, expiresAt: expiresAtSec };
  }

  private ensureConfigured(): void {
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'Neither Supabase nor EmailJS is configured. Please provide your EmailJS or Supabase credentials in backend/.env to send real OTPs to your inbox.'
      );
    }
  }

  private sanitizeAuthError(err: unknown, defaultMessage: string): never {
    if (err instanceof BadRequestException || err instanceof UnauthorizedException) {
      throw err;
    }

    if (!this.isConfigured()) {
      throw new BadRequestException(
        'Neither Supabase nor EmailJS is configured. Please provide your EmailJS or Supabase credentials in backend/.env to send real OTPs to your inbox.'
      );
    }

    const rawMsg = err instanceof Error ? err.message : '';
    if (
      rawMsg.toLowerCase().includes('fetch failed') ||
      rawMsg.toLowerCase().includes('enotfound') ||
      rawMsg.toLowerCase().includes('econnrefused') ||
      rawMsg.toLowerCase().includes('network')
    ) {
      throw new BadRequestException(
        'Authentication service is temporarily unreachable. Please check your internet connection and Supabase project status.'
      );
    }

    throw new BadRequestException(rawMsg || defaultMessage);
  }

  async signup(dto: SignUpDto) {
    this.ensureConfigured();

    // 1. Full Name Validation
    const rawFullName = dto.fullName;
    const trimmedName = typeof rawFullName === 'string' ? rawFullName.trim() : '';
    if (!trimmedName) {
      throw new BadRequestException('Full name is required');
    }
    if (!/^[\p{L}\s]+$/u.test(trimmedName)) {
      throw new BadRequestException('Full name must contain alphabetic letters and spaces only');
    }
    if (trimmedName.length < 2) {
      throw new BadRequestException('Full name must be at least 2 characters long');
    }

    // 2. Email Address Validation
    const rawEmail = dto.email;
    const trimmedEmail = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    if (!trimmedEmail) {
      throw new BadRequestException('Email address is required');
    }
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmedEmail)) {
      throw new BadRequestException('A valid email address is required');
    }

    // 3. Mobile Number Validation
    const rawMobile = dto.mobileNumber;
    const trimmedMobile = typeof rawMobile === 'string' ? rawMobile.trim() : '';
    if (!trimmedMobile) {
      throw new BadRequestException('Mobile number is required');
    }
    if (!/^\d+$/.test(trimmedMobile)) {
      throw new BadRequestException('Mobile number must contain digits only');
    }
    if (trimmedMobile.length !== 10) {
      throw new BadRequestException('Mobile number must be exactly 10 digits');
    }

    // 4. Password Validation
    const password = dto.password;
    if (!password) {
      throw new BadRequestException('Password is required');
    }
    if (password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(password)) {
      throw new BadRequestException('Password must contain at least one uppercase letter (A-Z)');
    }
    if (!/[a-z]/.test(password)) {
      throw new BadRequestException('Password must contain at least one lowercase letter (a-z)');
    }
    if (!/[0-9]/.test(password)) {
      throw new BadRequestException('Password must contain at least one digit (0-9)');
    }
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
      throw new BadRequestException('Password must contain at least one special character (!@#$%^&*...)');
    }

    // 5. Confirm Password Validation (if provided)
    if (dto.confirmPassword !== undefined && dto.confirmPassword !== password) {
      throw new BadRequestException('Passwords do not match');
    }

    const email = trimmedEmail;
    const fullName = trimmedName;

    // Route A: EmailJS Transactional Flow
    if (this.isUsingEmailJs() && this.emailJsService) {
      const existing = this.localUsers.get(email);
      if (existing && existing.emailConfirmed) {
        throw new BadRequestException('An account with this email address already exists. Please log in.');
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(dto.password, salt, 64).toString('hex');
      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 15 * 60 * 1000; // 15 mins

      this.activeOtps.set(email, {
        code,
        expiresAt,
        attempts: 0,
        type: 'signup',
        userData: {
          id: existing ? existing.id : `usr_${crypto.randomBytes(8).toString('hex')}`,
          email,
          fullName,
          mobileNumber: trimmedMobile,
          passwordHash,
          salt,
          emailConfirmed: false,
        },
      });

      const sendRes = await this.emailJsService.sendOtpEmail({
        toEmail: email,
        otpCode: code,
        fullName,
        subject: 'Confirm Your Cricket Scorecard Account',
      });

      if (!sendRes.success) {
        this.activeOtps.delete(email);
        throw new BadRequestException(sendRes.error || 'Failed to dispatch verification email via EmailJS');
      }

      const resData = { email, requiresVerification: true };
      return {
        success: true,
        message: `A verification confirmation email has been dispatched to ${email}`,
        ...resData,
        data: resData,
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      const { data, error } = await client.auth.signUp({
        email,
        password: dto.password,
        options: {
          data: {
            full_name: fullName,
            mobile_number: trimmedMobile,
            role: UserRole.ADMIN,
          },
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes('already registered') ||
          error.message.toLowerCase().includes('already been registered') ||
          error.status === 422
        ) {
          throw new BadRequestException('An account with this email address already exists. Please log in.');
        }
        throw new BadRequestException(error.message);
      }

      // Supabase returns an empty identities array if email already exists and confirmation is active
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new BadRequestException('An account with this email address already exists. Please log in.');
      }

      const resData = {
        email,
        requiresVerification: true,
      };

      return {
        success: true,
        message: `A verification confirmation email has been dispatched to ${email}`,
        ...resData,
        data: resData,
      };
    } catch (err) {
      this.sanitizeAuthError(err, 'Registration failed');
    }
  }

  async verifyEmail(dto: VerifyEmailDto) {
    this.ensureConfigured();
    if (!dto.email || !dto.token) {
      throw new BadRequestException('Email and 6-digit verification code are required');
    }

    const email = dto.email.trim().toLowerCase();
    const token = dto.token.trim();

    // Route A: EmailJS Transactional Flow
    if (this.isUsingEmailJs()) {
      const active = this.activeOtps.get(email);
      if (!active || active.type !== 'signup' || Date.now() > active.expiresAt) {
        if (active) this.activeOtps.delete(email);
        throw new UnauthorizedException('Invalid or expired verification code');
      }

      if (active.code !== token) {
        active.attempts++;
        if (active.attempts >= 5) {
          this.activeOtps.delete(email);
          throw new UnauthorizedException('Too many failed attempts. Please request a new verification code.');
        }
        throw new UnauthorizedException('Invalid or expired verification code');
      }

      // Valid OTP
      this.activeOtps.delete(email);
      const userData = active.userData as LocalUser;
      userData.emailConfirmed = true;
      this.localUsers.set(email, userData);

      const session = this.createLocalSession(userData);
      const academyId = userData.academyId || this.userAcademyMap.get(userData.id) || null;
      const academyName = userData.academyName || this.userAcademyNameMap.get(userData.id) || null;

      const payload = {
        accessToken: session.accessToken,
        refreshToken: `ref_${crypto.randomBytes(16).toString('hex')}`,
        expiresAt: session.expiresAt,
        user: {
          id: userData.id,
          email: userData.email,
          role: UserRole.ADMIN,
          fullName: userData.fullName,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      // 1. Verify signup OTP with Supabase Auth
      let verifyResult = await client.auth.verifyOtp({
        email,
        token,
        type: 'signup',
      });

      // 2. Fall back to type: 'email' if project configured email confirmation template
      if (verifyResult.error) {
        verifyResult = await client.auth.verifyOtp({
          email,
          token,
          type: 'email',
        });
      }

      if (verifyResult.error || !verifyResult.data?.user) {
        throw new UnauthorizedException(verifyResult.error?.message || 'Invalid or expired verification code');
      }

      const user = verifyResult.data.user;
      const session = verifyResult.data.session;

      if (!session?.access_token) {
        throw new UnauthorizedException('Authentication session could not be established. Please sign in with your credentials.');
      }

      let academyId =
        (user.user_metadata?.academy_id as string | undefined) ||
        this.userAcademyMap.get(user.id) ||
        null;
      let academyName =
        (user.user_metadata?.academy_name as string | undefined) ||
        this.userAcademyNameMap.get(user.id) ||
        null;

      if (!academyId) {
        try {
          const { data: dbUser } = await client
            .from('users')
            .select('academy_id')
            .eq('email', email)
            .maybeSingle();
          if (dbUser?.academy_id) {
            academyId = dbUser.academy_id;
            this.userAcademyMap.set(user.id, academyId!);
          }
        } catch {
          // Ignore
        }
      }

      const payload = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at,
        user: {
          id: user.id,
          email: user.email || email,
          role: UserRole.ADMIN,
          fullName: (user.user_metadata?.full_name as string) || null,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    } catch (err) {
      if (err instanceof UnauthorizedException || err instanceof BadRequestException) throw err;
      if (!this.isConfigured()) {
        throw new BadRequestException(
          'Neither Supabase nor EmailJS is configured. Please provide your EmailJS or Supabase credentials in backend/.env to send real OTPs to your inbox.'
        );
      }
      const rawMsg = err instanceof Error ? err.message : '';
      if (
        rawMsg.toLowerCase().includes('fetch failed') ||
        rawMsg.toLowerCase().includes('enotfound') ||
        rawMsg.toLowerCase().includes('econnrefused') ||
        rawMsg.toLowerCase().includes('network')
      ) {
        throw new BadRequestException(
          'Authentication service is temporarily unreachable. Please check your internet connection and Supabase project status.'
        );
      }
      throw new UnauthorizedException(rawMsg || 'Invalid or expired verification code');
    }
  }

  async resendVerification(dto: ResendVerificationDto) {
    this.ensureConfigured();
    if (!dto.email || !dto.email.includes('@')) {
      throw new BadRequestException('A valid email address is required');
    }

    const email = dto.email.trim().toLowerCase();

    // Route A: EmailJS
    if (this.isUsingEmailJs() && this.emailJsService) {
      const active = this.activeOtps.get(email);
      const user = this.localUsers.get(email);
      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 15 * 60 * 1000;

      this.activeOtps.set(email, {
        code,
        expiresAt,
        attempts: 0,
        type: active?.type || 'signup',
        userData: active?.userData || (user ? { ...user } : undefined),
      });

      const sendRes = await this.emailJsService.sendOtpEmail({
        toEmail: email,
        otpCode: code,
        fullName: user?.fullName || 'Cricket Academy Admin',
        subject: 'Your Cricket Scorecard Verification Code',
      });

      if (!sendRes.success) {
        throw new BadRequestException(sendRes.error || 'Failed to dispatch verification email via EmailJS');
      }

      return {
        success: true,
        message: `A verification confirmation email has been dispatched to ${email}`,
        email,
        data: { success: true, email },
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email,
      });

      if (error) {
        if (error.status === 429 || error.message.toLowerCase().includes('rate')) {
          throw new BadRequestException('Too many requests. Please wait a moment before requesting another verification email.');
        }
        throw new BadRequestException(error.message);
      }

      return {
        success: true,
        message: `A verification confirmation email has been dispatched to ${email}`,
        email,
        data: { success: true, email },
      };
    } catch (err) {
      this.sanitizeAuthError(err, 'Unable to resend verification email');
    }
  }

  async sendOtp(dto: SendOtpDto) {
    this.ensureConfigured();
    if (!dto.email || !dto.email.includes('@')) {
      throw new BadRequestException('A valid email address is required');
    }

    const email = dto.email.trim().toLowerCase();

    // Route A: EmailJS Transactional Delivery
    if (this.isUsingEmailJs() && this.emailJsService) {
      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

      this.activeOtps.set(email, {
        code,
        expiresAt,
        attempts: 0,
        type: 'login',
      });

      const user = this.localUsers.get(email);
      const sendRes = await this.emailJsService.sendOtpEmail({
        toEmail: email,
        otpCode: code,
        fullName: user?.fullName || 'Cricket Academy Admin',
        subject: 'Your Cricket Scorecard Login Code',
      });

      if (!sendRes.success) {
        this.activeOtps.delete(email);
        throw new BadRequestException(sendRes.error || 'Failed to dispatch OTP email via EmailJS');
      }

      return {
        success: true,
        message: `A 6-digit OTP has been sent to ${email}`,
        email,
        data: {
          success: true,
          message: `A 6-digit OTP has been sent to ${email}`,
          email,
        },
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        if (error.status === 429 || error.message.toLowerCase().includes('rate')) {
          throw new BadRequestException('Too many OTP requests. Please wait a moment before requesting another code.');
        }
        if (
          error.message.toLowerCase().includes('signups not allowed') ||
          error.message.toLowerCase().includes('user not found')
        ) {
          throw new BadRequestException('No registered account found with this email. Please sign up first.');
        }
        throw new BadRequestException(error.message);
      }

      return {
        success: true,
        message: `A 6-digit OTP has been sent to ${email}`,
        email,
        data: {
          success: true,
          message: `A 6-digit OTP has been sent to ${email}`,
          email,
        },
      };
    } catch (err) {
      this.sanitizeAuthError(err, 'Failed to send OTP');
    }
  }

  async verifyOtp(dto: VerifyOtpDto) {
    this.ensureConfigured();
    if (!dto.email || !dto.otp) {
      throw new BadRequestException('Email and 6-digit OTP are required');
    }

    const email = dto.email.trim().toLowerCase();
    const otp = dto.otp.trim();

    // Route A: EmailJS Transactional Verification
    if (this.isUsingEmailJs()) {
      const active = this.activeOtps.get(email);
      if (!active || active.type !== 'login' || Date.now() > active.expiresAt) {
        if (active) this.activeOtps.delete(email);
        throw new UnauthorizedException('Invalid or expired 6-digit OTP code');
      }

      if (active.code !== otp) {
        active.attempts++;
        if (active.attempts >= 5) {
          this.activeOtps.delete(email);
          throw new UnauthorizedException('Too many failed attempts. Please request a new OTP code.');
        }
        throw new UnauthorizedException('Invalid or expired 6-digit OTP code');
      }

      // Valid OTP: delete immediately (single use only)
      this.activeOtps.delete(email);

      let user = this.localUsers.get(email);
      if (!user) {
        user = {
          id: `usr_${crypto.randomBytes(8).toString('hex')}`,
          email,
          fullName: 'Academy Admin',
          emailConfirmed: true,
          passwordHash: '',
          salt: '',
        };
        this.localUsers.set(email, user);
      } else {
        user.emailConfirmed = true;
      }

      const session = this.createLocalSession(user);
      const academyId =
        user.academyId ||
        this.userAcademyMap.get(user.id) ||
        (user.email ? this.userAcademyMap.get(user.email) : null) ||
        null;
      const academyName =
        user.academyName ||
        this.userAcademyNameMap.get(user.id) ||
        (user.email ? this.userAcademyNameMap.get(user.email) : null) ||
        null;

      const payload = {
        accessToken: session.accessToken,
        refreshToken: `ref_${crypto.randomBytes(16).toString('hex')}`,
        expiresAt: session.expiresAt,
        user: {
          id: user.id,
          email: user.email,
          role: UserRole.ADMIN,
          fullName: user.fullName,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      const { data, error } = await client.auth.verifyOtp({
        email,
        token: otp,
        type: 'email',
      });

      if (error || !data?.user || !data?.session) {
        throw new UnauthorizedException(error?.message || 'Invalid or expired 6-digit OTP code');
      }

      const user = data.user;
      const session = data.session;

      let academyId =
        (user.user_metadata?.academy_id as string | undefined) ||
        this.userAcademyMap.get(user.id) ||
        null;
      let academyName =
        (user.user_metadata?.academy_name as string | undefined) ||
        this.userAcademyNameMap.get(user.id) ||
        null;

      if (!academyId) {
        try {
          const { data: dbUser } = await client
            .from('users')
            .select('academy_id')
            .eq('email', email)
            .maybeSingle();
          if (dbUser?.academy_id) {
            academyId = dbUser.academy_id;
            this.userAcademyMap.set(user.id, academyId!);
          }
        } catch {
          // Ignore DB lookup error
        }
      }

      const payload = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at,
        user: {
          id: user.id,
          email: user.email || email,
          role: (user.user_metadata?.role as UserRole) || UserRole.ADMIN,
          fullName: (user.user_metadata?.full_name as string) || null,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    } catch (err) {
      if (err instanceof UnauthorizedException || err instanceof BadRequestException) throw err;
      if (!this.isConfigured()) {
        throw new BadRequestException(
          'Neither Supabase nor EmailJS is configured. Please provide your EmailJS or Supabase credentials in backend/.env to send real OTPs to your inbox.'
        );
      }
      const rawMsg = err instanceof Error ? err.message : '';
      if (
        rawMsg.toLowerCase().includes('fetch failed') ||
        rawMsg.toLowerCase().includes('enotfound') ||
        rawMsg.toLowerCase().includes('econnrefused') ||
        rawMsg.toLowerCase().includes('network')
      ) {
        throw new BadRequestException(
          'Authentication service is temporarily unreachable. Please check your internet connection and Supabase project status.'
        );
      }
      throw new UnauthorizedException(rawMsg || 'Invalid or expired 6-digit OTP code');
    }
  }

  async login(loginDto: LoginDto) {
    this.ensureConfigured();
    const rawIdentifier = loginDto.email;
    const trimmedIdentifier = typeof rawIdentifier === 'string' ? rawIdentifier.trim() : '';
    if (!trimmedIdentifier) {
      throw new BadRequestException('Email or mobile number is required');
    }

    if (!loginDto.password) {
      throw new BadRequestException('Password is required');
    }

    const isEmail = trimmedIdentifier.includes('@');
    const is10DigitMobile = /^\d{10}$/.test(trimmedIdentifier);

    if (isEmail) {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(trimmedIdentifier)) {
        throw new BadRequestException('Enter a valid email address');
      }
    } else if (!is10DigitMobile) {
      if (/^\d+$/.test(trimmedIdentifier)) {
        throw new BadRequestException('Mobile number must be exactly 10 digits');
      }
      throw new BadRequestException('Enter a valid email address or 10-digit mobile number');
    }

    const email = isEmail ? trimmedIdentifier.toLowerCase() : trimmedIdentifier;

    // Route A: EmailJS user lookup
    if (this.isUsingEmailJs()) {
      let user: LocalUser | undefined;
      if (isEmail) {
        user = this.localUsers.get(email);
      } else {
        user = Array.from(this.localUsers.values()).find((u) => u.mobileNumber === trimmedIdentifier);
      }

      if (!user || !user.passwordHash) {
        throw new UnauthorizedException('Invalid email or password');
      }

      if (!user.emailConfirmed) {
        throw new UnauthorizedException(
          'Email address has not been verified. Please check your inbox and verify your email before signing in.'
        );
      }

      const computed = crypto.scryptSync(loginDto.password, user.salt, 64).toString('hex');
      if (computed !== user.passwordHash) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const session = this.createLocalSession(user);
      const academyId =
        user.academyId ||
        this.userAcademyMap.get(user.id) ||
        (user.email ? this.userAcademyMap.get(user.email) : null) ||
        null;
      const academyName =
        user.academyName ||
        this.userAcademyNameMap.get(user.id) ||
        (user.email ? this.userAcademyNameMap.get(user.email) : null) ||
        null;

      const payload = {
        accessToken: session.accessToken,
        refreshToken: `ref_${crypto.randomBytes(16).toString('hex')}`,
        expiresAt: session.expiresAt,
        user: {
          id: user.id,
          email: user.email,
          role: UserRole.ADMIN,
          fullName: user.fullName,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    }

    // Route B: Supabase Auth
    const client = this.supabaseService.getClient();

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password: loginDto.password,
      });

      if (error || !data?.session || !data?.user) {
        throw new UnauthorizedException('Invalid email or password');
      }

      if (!data.user.email_confirmed_at) {
        throw new UnauthorizedException(
          'Email address has not been verified. Please check your inbox and verify your email before signing in.'
        );
      }

      const user = data.user;
      const session = data.session;

      const academyId =
        (user.user_metadata?.academy_id as string | undefined) ||
        this.userAcademyMap.get(user.id) ||
        null;
      const academyName =
        (user.user_metadata?.academy_name as string | undefined) ||
        this.userAcademyNameMap.get(user.id) ||
        null;

      const payload = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at,
        user: {
          id: user.id,
          email: user.email || email,
          role: (user.user_metadata?.role as UserRole) || UserRole.ADMIN,
          fullName: (user.user_metadata?.full_name as string) || null,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
        academyName,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    } catch (err) {
      if (err instanceof UnauthorizedException || err instanceof BadRequestException) throw err;
      if (!this.isConfigured()) {
        throw new BadRequestException(
          'Neither Supabase nor EmailJS is configured. Please provide your EmailJS or Supabase credentials in backend/.env to send real OTPs to your inbox.'
        );
      }
      const rawMsg = err instanceof Error ? err.message : '';
      if (
        rawMsg.toLowerCase().includes('fetch failed') ||
        rawMsg.toLowerCase().includes('enotfound') ||
        rawMsg.toLowerCase().includes('econnrefused') ||
        rawMsg.toLowerCase().includes('network')
      ) {
        throw new BadRequestException(
          'Authentication service is temporarily unreachable. Please check your internet connection and Supabase project status.'
        );
      }
      throw new UnauthorizedException(rawMsg || 'Invalid email or password');
    }
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    if (!dto.email || !dto.email.includes('@')) {
      throw new BadRequestException('A valid email address is required');
    }

    const email = dto.email.trim().toLowerCase();
    const client = this.supabaseService.getClient();

    try {
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password`,
      });
    } catch {
      // Return generic confirmation to prevent user enumeration
    }

    return {
      success: true,
      message: 'If an account exists for this email, password reset instructions will be sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto, authHeader?: string) {
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const token = dto.token || authHeader?.replace('Bearer ', '');
    const client = this.supabaseService.getClient();

    if (!token) {
      throw new BadRequestException('Authorization token or reset token is required');
    }

    try {
      const { error } = await client.auth.updateUser({
        password: dto.password,
      });

      if (error) {
        throw new BadRequestException(error.message);
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException('Failed to update password');
    }

    return {
      success: true,
      message: 'Your password has been successfully reset. Please sign in with your new password.',
    };
  }

  async getSession(token: string) {
    if (!token) {
      throw new UnauthorizedException('Token not provided');
    }

    // 1. Check local EmailJS session
    const local = this.verifyLocalToken(token);
    if (local) {
      const user = local.user;
      const academyId =
        user.academyId ||
        this.userAcademyMap.get(user.id) ||
        (user.email ? this.userAcademyMap.get(user.email) : null) ||
        null;
      const academyName =
        user.academyName ||
        this.userAcademyNameMap.get(user.id) ||
        (user.email ? this.userAcademyNameMap.get(user.email) : null) ||
        null;

      const payload = {
        user: {
          id: user.id,
          email: user.email,
          role: UserRole.ADMIN,
          fullName: user.fullName,
          academyId,
          academyName,
        },
        hasAcademy: !!academyId,
      };

      return {
        success: true,
        ...payload,
        data: payload,
      };
    }

    // 2. Supabase token verification
    const client = this.supabaseService.getClient();
    const { data, error } = await client.auth.getUser(token);

    if (error || !data?.user) {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const user = data.user;
    const academyId =
      (user.user_metadata?.academy_id as string | undefined) ||
      this.userAcademyMap.get(user.id) ||
      null;
    const academyName =
      (user.user_metadata?.academy_name as string | undefined) ||
      this.userAcademyNameMap.get(user.id) ||
      null;

    const payload = {
      user: {
        id: user.id,
        email: user.email,
        role: (user.user_metadata?.role as UserRole) || UserRole.VIEWER,
        fullName: (user.user_metadata?.full_name as string) || null,
        academyId,
        academyName,
      },
      hasAcademy: !!academyId,
    };

    return {
      success: true,
      ...payload,
      data: payload,
    };
  }
}
