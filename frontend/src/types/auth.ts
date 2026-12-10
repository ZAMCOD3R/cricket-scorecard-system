/**
 * Authentication types
 * Auth is handled by Supabase Auth - these types represent the user session structure
 */

export type UserRole = 'ADMIN' | 'SCORER' | 'PLAYER' | 'VIEWER';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string | null;
  academyId: string | null;
}

export interface Session {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
  expiresAt?: number;
  hasAcademy: boolean;
  academyName?: string | null;
}

export interface SignUpResponse {
  success: boolean;
  message: string;
  email: string;
  requiresVerification: boolean;
  devCode?: string;
}

export interface VerifyEmailResponse {
  accessToken: string;
  user: AuthUser;
  hasAcademy: boolean;
  academyName?: string | null;
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
  email: string;
  devOtp?: string;
}

export interface VerifyOtpResponse {
  accessToken: string;
  user: AuthUser;
  hasAcademy: boolean;
  academyName?: string | null;
}