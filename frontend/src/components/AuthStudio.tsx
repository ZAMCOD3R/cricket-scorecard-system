'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { LoginResponse, SignUpResponse, SendOtpResponse, VerifyOtpResponse } from '@/types/auth';
import { CricketBallIcon } from '@/components/CricketBallIcon';

export type Role = 'viewer' | 'admin';
export type AuthMode = 'signin' | 'signup' | 'forgot';
export type SignInMethod = 'password' | 'otp';

interface AuthStudioProps {
  initialRole?: Role;
  initialMode?: AuthMode;
}

export function AuthStudio({ initialRole = 'admin', initialMode = 'signin' }: AuthStudioProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Animation trigger class for smooth micro-animations
  const [animClass, setAnimClass] = useState<string>('');

  // Primary navigation states
  const [role, setRole] = useState<Role>(initialRole);
  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);
  const [signInMethod, setSignInMethod] = useState<SignInMethod>('password');

  // Form input states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // OTP Login states
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Error & Status feedback
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [mobileNumberError, setMobileNumberError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isExistingUserError, setIsExistingUserError] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [supabaseConfigured, setSupabaseConfigured] = useState<boolean>(true);

  const sanitizeErrorMessage = (msg?: string, fallback = 'An unexpected error occurred. Please try again.'): string => {
    if (!msg) return fallback;
    if (msg.toLowerCase().includes('fetch failed') || msg.toLowerCase().includes('enotfound')) {
      return 'Authentication service is temporarily unreachable. Please check your internet connection or backend Supabase configuration.';
    }
    return msg;
  };

  // Check Supabase configuration status on load
  useEffect(() => {
    let mounted = true;
    api
      .get<{ configured: boolean; provider: string }>('/auth/status')
      .then((res) => {
        if (mounted && res.success && res.data) {
          setSupabaseConfigured(res.data.configured);
        }
      })
      .catch(() => {
        // Ignore status check errors
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Trigger brief canvas micro-animation
  const triggerMotion = (className: string, durationMs = 600) => {
    setAnimClass(className);
    setTimeout(() => {
      setAnimClass((prev) => (prev === className ? '' : prev));
    }, durationMs);
  };

  // Sync mode from search query
  useEffect(() => {
    const mode = searchParams.get('mode');
    const roleParam = searchParams.get('role');

    if (roleParam === 'viewer') {
      setRole('viewer');
    } else if (roleParam === 'admin') {
      setRole('admin');
    }

    if (mode === 'signup') {
      setAuthMode('signup');
      setRole('admin');
    } else if (mode === 'forgot') {
      setAuthMode('forgot');
      setRole('admin');
    } else if (mode === 'signin') {
      setAuthMode('signin');
      setRole('admin');
    }
  }, [searchParams]);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  const clearErrors = () => {
    setEmailError(null);
    setPasswordError(null);
    setConfirmPasswordError(null);
    setFullNameError(null);
    setMobileNumberError(null);
    setOtpError(null);
    setGeneralError(null);
    setIsExistingUserError(false);
    setInfoMessage(null);
  };

  const handleAuthModeChange = (newMode: AuthMode) => {
    setAuthMode(newMode);
    setRole('admin');
    clearErrors();
    triggerMotion('auth-change', 350);
  };

  const handlePostAuthRedirect = async (res: {
    accessToken: string;
    user: { id: string; email: string; role: string; academyId?: string | null; academyName?: string | null };
    hasAcademy: boolean;
    academyName?: string | null;
  }) => {
    localStorage.setItem('auth_token', res.accessToken);
    localStorage.setItem('auth_user_email', res.user.email);

    let hasAcademy = Boolean(res.hasAcademy || res.user?.academyId);
    let academyId = res.user?.academyId || null;
    let academyName = res.academyName || res.user?.academyName || null;

    if (!hasAcademy) {
      // Query backend academy profile to verify genuine existing academy association
      try {
        const profileRes = await api.get<{ id: string; name: string }>('/academy/profile', {
          headers: { Authorization: `Bearer ${res.accessToken}` },
        });
        if (profileRes.success && profileRes.data?.id) {
          hasAcademy = true;
          academyId = profileRes.data.id;
          academyName = profileRes.data.name;
        }
      } catch {
        // Fallback to hasAcademy
      }
    }

    if (academyId) {
      localStorage.setItem('auth_academy_id', academyId);
    }
    if (academyName) {
      localStorage.setItem('auth_academy_name', academyName);
    }

    triggerMotion('login-success', 800);

    setTimeout(() => {
      if (hasAcademy && academyId) {
        router.push('/dashboard');
      } else {
        localStorage.removeItem('auth_academy_name');
        localStorage.removeItem('auth_academy_id');
        router.push('/onboarding');
      }
    }, 450);
  };

  // 1. Handle Sign Up
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    clearErrors();

    let isValid = true;
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const trimmedMobile = mobileNumber.trim();

    // A. Full Name Validation
    if (!trimmedName) {
      setFullNameError('Full name is required.');
      isValid = false;
    } else if (!/^[\p{L}\s]+$/u.test(trimmedName)) {
      setFullNameError('Full name must contain alphabetic letters and spaces only.');
      isValid = false;
    } else if (trimmedName.length < 2) {
      setFullNameError('Full name must be at least 2 characters long.');
      isValid = false;
    }

    // B. Email Address Validation
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!trimmedEmail) {
      setEmailError('Email address is required.');
      isValid = false;
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Enter a valid personal email address.');
      isValid = false;
    }

    // C. Mobile Number Validation (Indian 10-digit mobile)
    if (!trimmedMobile) {
      setMobileNumberError('Mobile number is required.');
      isValid = false;
    } else if (!/^\d+$/.test(trimmedMobile)) {
      setMobileNumberError('Mobile number must contain digits only.');
      isValid = false;
    } else if (trimmedMobile.length !== 10) {
      setMobileNumberError('Mobile number must be exactly 10 digits.');
      isValid = false;
    }

    // D. Password Validation
    if (!password) {
      setPasswordError('Password is required.');
      isValid = false;
    } else if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters long.');
      isValid = false;
    } else if (!/[A-Z]/.test(password)) {
      setPasswordError('Password must contain at least one uppercase letter (A-Z).');
      isValid = false;
    } else if (!/[a-z]/.test(password)) {
      setPasswordError('Password must contain at least one lowercase letter (a-z).');
      isValid = false;
    } else if (!/[0-9]/.test(password)) {
      setPasswordError('Password must contain at least one digit (0-9).');
      isValid = false;
    } else if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
      setPasswordError('Password must contain at least one special character (e.g. @, #, $, !).');
      isValid = false;
    }

    // E. Confirm Password Validation
    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your password.');
      isValid = false;
    } else if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match.');
      isValid = false;
    }

    if (!isValid) {
      setGeneralError('Please complete all required fields correctly.');
      triggerMotion('auth-shake', 400);
      if (typeof document !== 'undefined') {
        const firstErrorEl = document.querySelector('[aria-invalid="true"]');
        if (firstErrorEl instanceof HTMLElement) {
          firstErrorEl.focus();
          firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<SignUpResponse>('/auth/signup', {
        email: trimmedEmail,
        password,
        fullName: trimmedName,
        mobileNumber: trimmedMobile,
        confirmPassword,
      });

      if (res.success) {
        setInfoMessage('Account created successfully! Redirecting to email verification...');
        triggerMotion('delivery-pulse', 600);
        router.push(`/verify-email?email=${encodeURIComponent(trimmedEmail)}`);
        return;
      } else {
        setGeneralError('Registration could not be completed. Please try again.');
        setLoading(false);
      }
    } catch (err) {
      setLoading(false);
      if (err instanceof ApiError) {
        if (
          err.message?.toLowerCase().includes('already') ||
          err.status === 422
        ) {
          setIsExistingUserError(true);
          setGeneralError('An account with this email address already exists. Please log in.');
        } else if (err.status === 0) {
          setGeneralError('Unable to connect to the authentication service. Please check your network.');
        } else {
          setGeneralError(sanitizeErrorMessage(err.message, 'Registration failed. Please try again.'));
        }
      } else {
        setGeneralError('An unexpected network error occurred.');
      }
    }
  };

  // 2. Handle Password Login
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    clearErrors();

    let isValid = true;
    const trimmedIdentifier = email.trim();

    if (!trimmedIdentifier) {
      setEmailError('Email or mobile number is required.');
      isValid = false;
    } else if (trimmedIdentifier.includes('@')) {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(trimmedIdentifier)) {
        setEmailError('Enter a valid email address.');
        isValid = false;
      }
    } else if (/^\d+$/.test(trimmedIdentifier)) {
      if (trimmedIdentifier.length !== 10) {
        setEmailError('Mobile number must be exactly 10 digits.');
        isValid = false;
      }
    } else {
      setEmailError('Enter a valid email address or 10-digit mobile number.');
      isValid = false;
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      isValid = false;
    }

    if (!isValid) return;

    setLoading(true);

    try {
      const res = await api.post<LoginResponse>('/auth/login', {
        email: trimmedIdentifier,
        password,
      });

      if (res.success) {
        const responseData = res.data;
        if (responseData?.accessToken) {
          handlePostAuthRedirect(responseData);
          return;
        }
      }
      setGeneralError('Invalid email or password');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.message?.toLowerCase().includes('verified') || err.message?.toLowerCase().includes('verification')) {
          setGeneralError('Email verification required. Please check your inbox and verify your email before logging in.');
        } else if (err.message?.toLowerCase().includes('not configured')) {
          setGeneralError(err.message);
        } else if (err.status === 401 || err.status === 400 || err.message?.toLowerCase().includes('invalid')) {
          setGeneralError('Invalid email or password');
        } else if (err.status === 0) {
          setGeneralError('Unable to connect. Please check your connection and try again.');
        } else {
          setGeneralError('Invalid email or password');
        }
      } else {
        setGeneralError('Invalid email or password');
      }
    } finally {
      setLoading(false);
    }
  };

  // 3. Handle Send OTP
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading || (otpSent && cooldown > 0)) return;
    clearErrors();

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Enter a valid registered email address to receive your 6-digit login code.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<SendOtpResponse>('/auth/send-otp', {
        email: trimmedEmail,
      });

      if (res.success) {
        setOtpSent(true);
        setCooldown(60);
        triggerMotion('delivery-pulse', 700);
        setInfoMessage(`A 6-digit login code has been dispatched to ${trimmedEmail}`);
      } else {
        setGeneralError('Failed to send login code. Please try again.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setGeneralError(sanitizeErrorMessage(err.message, 'Unable to send login code.'));
      } else {
        setGeneralError('Unable to connect. Please check your network.');
      }
    } finally {
      setLoading(false);
    }
  };

  // 4. Handle Verify OTP & Login
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    clearErrors();

    const trimmedEmail = email.trim().toLowerCase();
    const cleanOtp = otpCode.trim();

    if (!cleanOtp || cleanOtp.length < 6) {
      setOtpError('Please enter the full 6-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<VerifyOtpResponse>('/auth/verify-otp', {
        email: trimmedEmail,
        otp: cleanOtp,
      });

      if (res.success) {
        const responseData = res.data;
        if (responseData?.accessToken) {
          handlePostAuthRedirect(responseData);
          return;
        }
      }
      setOtpError('Invalid or expired code. Please request a new one.');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.status === 400) {
          setOtpError(sanitizeErrorMessage(err.message, 'Invalid or expired 6-digit OTP code.'));
        } else {
          setGeneralError(sanitizeErrorMessage(err.message, 'Failed to authenticate OTP code.'));
        }
      } else {
        setGeneralError('Unable to verify login code.');
      }
    } finally {
      setLoading(false);
    }
  };

  // 5. Handle Forgot Password
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    clearErrors();

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Enter a valid registered email address.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<{ success: boolean; message: string }>('/auth/forgot-password', {
        email: trimmedEmail,
      });

      if (res.success) {
        setInfoMessage('If an account exists with this email, password recovery instructions have been sent.');
      } else {
        setGeneralError('Unable to process password reset request.');
      }
    } catch {
      setInfoMessage('If an account exists with this email, password recovery instructions have been sent.');
    } finally {
      setLoading(false);
    }
  };

  // Dynamic titles and subtitles for the card
  let cardTitle = 'Welcome Back';
  let cardSubtitle = 'Log in to manage academy matches, squads, and live scoring';

  if (role === 'viewer') {
    cardTitle = 'Public Match Center';
    cardSubtitle = 'Spectator portal for live cricket scores and ball-by-ball updates';
  } else if (authMode === 'signup') {
    cardTitle = 'Create Academy Account';
    cardSubtitle = 'New administrator? Register your account to establish and run your cricket academy';
  } else if (authMode === 'forgot') {
    cardTitle = 'Reset Password';
    cardSubtitle = 'Enter your registered email to receive password recovery instructions';
  }

  return (
    <div className={`canvas ${animClass}`}>
      {/* Top Shell Brand Bar */}
      <header className="top w-full">
        <div className="flex items-center gap-3">
          <span className="brandmark shrink-0" aria-hidden="true">
            <CricketBallIcon size={21} />
          </span>
          <div>
            <span className="product block leading-none font-bold tracking-tight">
              Cricket Scorecard System
            </span>
            <span className="text-[9.5px] uppercase tracking-wider text-[#5c7094] font-semibold mt-0.5 block">
              Academy Scoring Platform
            </span>
          </div>
        </div>
        <span className="edition font-semibold">Academy Edition</span>
      </header>

      {/* Main Stage */}
      <main className="flex-1 flex items-center justify-center py-6 px-4">
        <section className="card">
          {/* Cricket Ball Seam Emblem */}
          <div className="emblem" aria-hidden="true">
            <CricketBallIcon size={26} />
          </div>

          {/* Heading Section */}
          <div className="intro">
            <h2>{cardTitle}</h2>
            <p>{cardSubtitle}</p>
          </div>

          {/* ========================================================
              VIEWER MODE: Public Live Matches
             ======================================================== */}
          {role === 'viewer' ? (
            <div>
              <div className="notice">
                <b>Public Live Scores</b>
                <p>
                  Browse live matches, ball-by-ball commentary, and full match scorecards. No login or account required.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerMotion('delivery-pulse', 700);
                  router.push('/live');
                }}
                className="cta"
              >
                Watch Live Matches&nbsp; →
              </button>

              <div className="foot mt-4">
                Administrator or Scorer?
                <button
                  type="button"
                  onClick={() => {
                    setRole('admin');
                    setAuthMode('signin');
                    clearErrors();
                  }}
                >
                  Log In to Academy →
                </button>
              </div>
            </div>
          ) : (
            /* ========================================================
                ADMIN AUTHENTICATION: Sign In vs Sign Up Tab Switcher
               ======================================================== */
            <div>
              {/* Primary Segmented Control: Sign In vs Sign Up */}
              {authMode !== 'forgot' && (
                <div className="segment" role="tablist" aria-label="Authentication portal">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'signin'}
                    onClick={() => handleAuthModeChange('signin')}
                    className={authMode === 'signin' ? 'active' : ''}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'signup'}
                    onClick={() => handleAuthModeChange('signup')}
                    className={authMode === 'signup' ? 'active' : ''}
                  >
                    Sign Up
                  </button>
                </div>
              )}

              {/* Status & Info Banners */}
              {!supabaseConfigured && (
                <div className="notice mb-4" role="status" style={{ borderColor: '#eab308', background: '#fefce8' }}>
                  <b style={{ color: '#a16207' }}>Email Delivery Credentials Required</b>
                  <p style={{ color: '#854d0e', fontSize: '11px', marginTop: '2px', lineHeight: '1.4' }}>
                    Live email OTP delivery requires either your EmailJS keys (<code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[10px]">EMAILJS_SERVICE_ID</code>, <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[10px]">EMAILJS_TEMPLATE_ID</code>, <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[10px]">EMAILJS_PUBLIC_KEY</code>) or Supabase project keys in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[10px]">backend/.env</code>.
                  </p>
                </div>
              )}

              {infoMessage && (
                <div className="notice mb-4" role="status" style={{ borderColor: '#285de8', background: '#f5f8ff' }}>
                  <b style={{ color: '#285de8' }}>Status Update</b>
                  <p style={{ color: '#1f4bc1' }}>{infoMessage}</p>
                </div>
              )}

              {generalError && (
                <div className="notice mb-4" role="alert" style={{ borderColor: '#ef4444', background: '#fef2f2' }}>
                  <b style={{ color: '#b91c1c' }}>Authentication Alert</b>
                  <p style={{ color: '#991b1b' }}>{generalError}</p>
                  {isExistingUserError && (
                    <button
                      type="button"
                      onClick={() => handleAuthModeChange('signin')}
                      className="mt-2 text-[11px] font-bold text-[#285de8] hover:underline block"
                    >
                      Return to Login →
                    </button>
                  )}
                </div>
              )}

              {/* ----------------------------------------------------
                  SUB-VIEW 1: SIGN IN (Existing Users)
                 ---------------------------------------------------- */}
              {authMode === 'signin' && (
                <div>
                  {/* Authentication Method Selector: Password vs Email OTP */}
                  <div className="method">
                    <span>AUTHENTICATION METHOD</span>
                    <div className="segment">
                      <button
                        type="button"
                        onClick={() => {
                          setSignInMethod('password');
                          clearErrors();
                        }}
                        className={signInMethod === 'password' ? 'active' : ''}
                      >
                        Password
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSignInMethod('otp');
                          clearErrors();
                        }}
                        className={signInMethod === 'otp' ? 'active' : ''}
                      >
                        Email OTP
                      </button>
                    </div>
                  </div>

                  {/* Option A: Password Login */}
                  {signInMethod === 'password' && (
                    <form onSubmit={handlePasswordLogin} noValidate>
                      <div className="field">
                        <label className="label" htmlFor="studio-pwd-email">
                          Email or mobile number
                        </label>
                        <input
                          id="studio-pwd-email"
                          type="text"
                          autoComplete="username"
                          required
                          disabled={loading}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (emailError) setEmailError(null);
                          }}
                          onBlur={() => {
                            const trimmed = email.trim();
                            if (!trimmed) {
                              setEmailError('Email or mobile number is required.');
                            } else if (trimmed.includes('@')) {
                              if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)) {
                                setEmailError('Enter a valid email address.');
                              }
                            } else if (/^\d+$/.test(trimmed)) {
                              if (trimmed.length !== 10) {
                                setEmailError('Mobile number must be exactly 10 digits.');
                              }
                            } else {
                              setEmailError('Enter a valid email address or 10-digit mobile number.');
                            }
                          }}
                          placeholder="coach@academy.org or 9876543210"
                          className="input"
                          aria-invalid={!!emailError}
                          aria-describedby={emailError ? 'studio-pwd-email-error' : undefined}
                        />
                        {emailError && (
                          <p id="studio-pwd-email-error" className="mt-1 text-[11px] font-semibold text-red-600">{emailError}</p>
                        )}
                      </div>

                      <div className="field">
                        <div className="label">
                          <label htmlFor="studio-pwd-password">Password</label>
                          <button
                            type="button"
                            onClick={() => handleAuthModeChange('forgot')}
                            className="link"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <div className="inputwrap">
                          <input
                            id="studio-pwd-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            required
                            disabled={loading}
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              if (passwordError) setPasswordError(null);
                            }}
                            onBlur={() => {
                              if (!password) {
                                setPasswordError('Please enter your password.');
                              }
                            }}
                            placeholder="Enter password"
                            className="input"
                            aria-invalid={!!passwordError}
                            aria-describedby={passwordError ? 'studio-pwd-password-error' : undefined}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="show"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        {passwordError && (
                          <p id="studio-pwd-password-error" className="mt-1 text-[11px] font-semibold text-red-600">{passwordError}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className={`cta ${loading ? 'loading' : ''}`}
                      >
                        {loading ? 'Logging In...' : 'Login as Admin'}
                      </button>

                      <div className="rule"></div>
                      <div className="foot">
                        New administrator?
                        <button type="button" onClick={() => handleAuthModeChange('signup')}>
                          Create Academy Account →
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Option B: Email OTP Login */}
                  {signInMethod === 'otp' && (
                    <div>
                      {!otpSent ? (
                        <form onSubmit={handleSendOtp} noValidate>
                          <div className="field">
                            <label className="label" htmlFor="studio-otp-email">
                              Email address
                            </label>
                            <input
                              id="studio-otp-email"
                              type="email"
                              autoComplete="email"
                              required
                              disabled={loading}
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                if (emailError) setEmailError(null);
                              }}
                              placeholder="coach@academy.org"
                              className="input"
                            />
                            {emailError && (
                              <p className="mt-1 text-[11px] font-semibold text-red-600">{emailError}</p>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={loading}
                            className={`cta ${loading ? 'loading' : ''}`}
                          >
                            {loading ? 'Sending Code...' : 'Send Login Code'}
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={handleVerifyOtp} noValidate>
                          {/* Active Email Pill with Change Action */}
                          <div className="flex items-center justify-between text-xs bg-[#eaf0fa] px-3.5 py-2.5 rounded-xl mb-3 border border-[#dfe7f4]">
                            <span className="font-semibold text-[#17233d] truncate max-w-[220px]">{email}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpSent(false);
                                setOtpCode('');
                                clearErrors();
                              }}
                              className="link text-[11px]"
                            >
                              Change
                            </button>
                          </div>

                          <div className="field">
                            <div className="label">
                              <label htmlFor="studio-otp-code">Email verification code</label>
                              <button
                                type="button"
                                onClick={() => handleSendOtp()}
                                disabled={cooldown > 0 || loading}
                                className="link text-[10.5px]"
                              >
                                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                              </button>
                            </div>
                            <input
                              id="studio-otp-code"
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                              autoFocus
                              required
                              disabled={loading}
                              value={otpCode}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                                setOtpCode(val);
                                if (otpError) setOtpError(null);
                              }}
                              placeholder="Enter 6-digit code"
                              className="input text-center font-mono font-bold tracking-[0.35em] text-sm"
                            />
                            {otpError && (
                              <p className="mt-1 text-[11px] font-semibold text-red-600">{otpError}</p>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={loading || otpCode.length < 6}
                            className={`cta ${loading ? 'loading' : ''}`}
                          >
                            {loading ? 'Verifying & Logging In...' : 'Verify & Login'}
                          </button>
                        </form>
                      )}

                      <div className="rule"></div>
                      <div className="foot">
                        New administrator?
                        <button type="button" onClick={() => handleAuthModeChange('signup')}>
                          Create Academy Account →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ----------------------------------------------------
                  SUB-VIEW 2: SIGN UP (New Users)
                 ---------------------------------------------------- */}
              {authMode === 'signup' && (
                <form onSubmit={handleSignUp} noValidate>
                  <div className="field">
                    <label className="label" htmlFor="studio-signup-name">
                      Full name
                    </label>
                    <input
                      id="studio-signup-name"
                      type="text"
                      autoComplete="name"
                      required
                      autoFocus
                      disabled={loading}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fullNameError) setFullNameError(null);
                      }}
                      onBlur={() => {
                        const trimmed = fullName.trim();
                        if (!trimmed) {
                          setFullNameError('Full name is required.');
                        } else if (!/^[\p{L}\s]+$/u.test(trimmed)) {
                          setFullNameError('Full name must contain alphabetic letters and spaces only.');
                        } else if (trimmed.length < 2) {
                          setFullNameError('Full name must be at least 2 characters long.');
                        }
                      }}
                      placeholder="e.g. Rahul Sharma"
                      className="input"
                      aria-invalid={!!fullNameError}
                      aria-describedby={fullNameError ? 'studio-signup-name-error' : undefined}
                    />
                    {fullNameError && (
                      <p id="studio-signup-name-error" className="mt-1 text-[11px] font-semibold text-red-600">{fullNameError}</p>
                    )}
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="studio-signup-email">
                      Personal email address
                    </label>
                    <input
                      id="studio-signup-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={loading}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      onBlur={() => {
                        const trimmed = email.trim().toLowerCase();
                        if (!trimmed) {
                          setEmailError('Email address is required.');
                        } else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)) {
                          setEmailError('Enter a valid personal email address.');
                        }
                      }}
                      placeholder="coach@academy.org"
                      className="input"
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? 'studio-signup-email-error' : undefined}
                    />
                    {emailError && (
                      <p id="studio-signup-email-error" className="mt-1 text-[11px] font-semibold text-red-600">{emailError}</p>
                    )}
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="studio-signup-mobile">
                      Mobile number (10 digits)
                    </label>
                    <input
                      id="studio-signup-mobile"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      autoComplete="tel"
                      required
                      disabled={loading}
                      value={mobileNumber}
                      onChange={(e) => {
                        setMobileNumber(e.target.value.slice(0, 10));
                        if (mobileNumberError) setMobileNumberError(null);
                      }}
                      onBlur={() => {
                        const trimmed = mobileNumber.trim();
                        if (!trimmed) {
                          setMobileNumberError('Mobile number is required.');
                        } else if (!/^\d+$/.test(trimmed)) {
                          setMobileNumberError('Mobile number must contain digits only.');
                        } else if (trimmed.length !== 10) {
                          setMobileNumberError('Mobile number must be exactly 10 digits.');
                        }
                      }}
                      placeholder="e.g. 9876543210"
                      className="input font-mono"
                      aria-invalid={!!mobileNumberError}
                      aria-describedby={mobileNumberError ? 'studio-signup-mobile-error' : undefined}
                    />
                    {mobileNumberError && (
                      <p id="studio-signup-mobile-error" className="mt-1 text-[11px] font-semibold text-red-600">{mobileNumberError}</p>
                    )}
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="studio-signup-password">
                      Password (min. 8 characters)
                    </label>
                    <div className="inputwrap">
                      <input
                        id="studio-signup-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={loading}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError(null);
                        }}
                        onBlur={() => {
                          if (!password) {
                            setPasswordError('Password is required.');
                          } else if (password.length < 8) {
                            setPasswordError('Password must be at least 8 characters long.');
                          } else if (!/[A-Z]/.test(password)) {
                            setPasswordError('Password must contain at least one uppercase letter (A-Z).');
                          } else if (!/[a-z]/.test(password)) {
                            setPasswordError('Password must contain at least one lowercase letter (a-z).');
                          } else if (!/[0-9]/.test(password)) {
                            setPasswordError('Password must contain at least one digit (0-9).');
                          } else if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
                            setPasswordError('Password must contain at least one special character (e.g. @, #, $, !).');
                          }
                        }}
                        placeholder="Create a password"
                        className="input"
                        aria-invalid={!!passwordError}
                        aria-describedby="studio-signup-password-hint studio-signup-password-error"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="show"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <p id="studio-signup-password-hint" className="mt-1 text-[10.5px] text-slate-500">
                      Must contain 8+ characters, with uppercase, lowercase, number, and special character.
                    </p>
                    {passwordError && (
                      <p id="studio-signup-password-error" className="mt-1 text-[11px] font-semibold text-red-600">{passwordError}</p>
                    )}
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="studio-signup-confirm">
                      Confirm password
                    </label>
                    <div className="inputwrap">
                      <input
                        id="studio-signup-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={loading}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (confirmPasswordError) setConfirmPasswordError(null);
                        }}
                        onBlur={() => {
                          if (!confirmPassword) {
                            setConfirmPasswordError('Please confirm your password.');
                          } else if (password !== confirmPassword) {
                            setConfirmPasswordError('Passwords do not match.');
                          }
                        }}
                        placeholder="Repeat password"
                        className="input"
                        aria-invalid={!!confirmPasswordError}
                        aria-describedby={confirmPasswordError ? 'studio-signup-confirm-error' : undefined}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="show"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {confirmPasswordError && (
                      <p id="studio-signup-confirm-error" className="mt-1 text-[11px] font-semibold text-red-600">{confirmPasswordError}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`cta ${loading ? 'loading' : ''}`}
                  >
                    {loading ? 'Creating Account...' : 'Create Academy Account'}
                  </button>

                  <div className="rule"></div>
                  <div className="foot">
                    Already registered?
                    <button type="button" onClick={() => handleAuthModeChange('signin')}>
                      Log in instead →
                    </button>
                  </div>
                </form>
              )}

              {/* ----------------------------------------------------
                  SUB-VIEW 3: FORGOT PASSWORD
                 ---------------------------------------------------- */}
              {authMode === 'forgot' && (
                <form onSubmit={handleForgotPassword} noValidate>
                  <div className="field">
                    <label className="label" htmlFor="studio-forgot-email">
                      Registered email address
                    </label>
                    <input
                      id="studio-forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      autoFocus
                      disabled={loading}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="coach@academy.org"
                      className="input"
                    />
                    {emailError && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">{emailError}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`cta ${loading ? 'loading' : ''}`}
                  >
                    {loading ? 'Sending Instructions...' : 'Send Recovery Instructions'}
                  </button>

                  <div className="rule"></div>
                  <div className="foot">
                    Remembered your password?
                    <button type="button" onClick={() => handleAuthModeChange('signin')}>
                      Back to login →
                    </button>
                  </div>
                </form>
              )}

              {/* Spectator Quick Link in Admin Mode (Always clearly visible) */}
              <div className="mt-5 p-3 rounded-xl border border-[#dfe7f4] bg-[#f8fafe] text-center">
                <span className="text-[11px] text-[#60728f] block mb-1">Looking for live public cricket scores?</span>
                <Link
                  href="/live"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#285de8] hover:text-[#1f4bc1] transition-colors"
                >
                  Watch Live Matches as Viewer →
                </Link>
              </div>
            </div>
          )}

          {/* Heart Note Footer */}
          <div className="heart-note" aria-hidden="true">
            <span>Made for the love of the game</span>
            <span className="heart">♥</span>
          </div>
        </section>
      </main>

      {/* Bottom Legal / Studio Footer */}
      <footer className="footer w-full">
        Cricket Scorecard System · Professional Academy Scoring Platform
      </footer>
    </div>
  );
}

export default AuthStudio;
