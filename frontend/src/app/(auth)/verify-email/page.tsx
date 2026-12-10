'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';
import type { VerifyEmailResponse } from '@/types/auth';
import { CricketBallIcon } from '@/components/CricketBallIcon';

function maskEmail(emailStr: string): string {
  if (!emailStr || !emailStr.includes('@')) return emailStr;
  const [local, domain] = emailStr.split('@');
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  const maskedLocal = `${local[0]}${'*'.repeat(Math.min(local.length - 2, 4))}${local[local.length - 1]}`;
  return `${maskedLocal}@${domain}`;
}

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [animClass, setAnimClass] = useState<string>('');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [linkChecking, setLinkChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const triggerMotion = (className: string, durationMs = 600) => {
    setAnimClass(className);
    setTimeout(() => {
      setAnimClass((prev) => (prev === className ? '' : prev));
    }, durationMs);
  };

  // Sync email from search params
  useEffect(() => {
    const queryEmail = searchParams.get('email');
    if (queryEmail) {
      setEmail(queryEmail);
    }
  }, [searchParams]);

  // Handle confirmation link redirects (Supabase implicit hash or PKCE query code)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkConfirmationLink = async () => {
      const hash = window.location.hash;
      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');

      let accessToken: string | null = null;

      // 1. Check hash fragment for access_token (Supabase implicit grant confirmation link)
      if (hash && hash.includes('access_token')) {
        const params = new URLSearchParams(hash.substring(1));
        accessToken = params.get('access_token');
      }

      // 2. Check query code for PKCE flow
      if (!accessToken && code) {
        setLinkChecking(true);
        try {
          const supabase = getSupabaseClient();
          if (supabase) {
            const { data, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
            if (!exchangeErr && data.session) {
              accessToken = data.session.access_token;
            }
          }
        } catch {
          // Continue to OTP fallback
        }
      }

      // 3. Check token_hash
      if (!accessToken && tokenHash) {
        setLinkChecking(true);
        try {
          const supabase = getSupabaseClient();
          if (supabase) {
            const { data, error: verifyErr } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: 'signup',
            });
            if (!verifyErr && data.session) {
              accessToken = data.session.access_token;
            }
          }
        } catch {
          // Continue to OTP fallback
        }
      }

      if (accessToken) {
        setLinkChecking(true);
        localStorage.setItem('auth_token', accessToken);
        setSuccessMsg('Email confirmation verified! Checking your academy workspace...');

        try {
          const profileRes = await api.get<{ id: string; name: string }>('/academy/profile', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          triggerMotion('login-success', 800);
          setTimeout(() => {
            if (profileRes.success && profileRes.data?.id) {
              localStorage.setItem('auth_academy_id', profileRes.data.id);
              localStorage.setItem('auth_academy_name', profileRes.data.name);
              router.push('/dashboard');
            } else {
              router.push('/onboarding');
            }
          }, 600);
        } catch {
          router.push('/onboarding');
        } finally {
          setLinkChecking(false);
        }
      }
    };

    void checkConfirmationLink();
  }, [router, searchParams]);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || linkChecking) return;

    setError(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('A valid personal email address is required.');
      return;
    }

    if (!cleanToken || cleanToken.length < 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<VerifyEmailResponse>('/auth/verify-email', {
        email: cleanEmail,
        token: cleanToken,
      });

      if (res.success && res.data) {
        const data = res.data;
        if (data.accessToken) {
          localStorage.setItem('auth_token', data.accessToken);
          localStorage.setItem('auth_user_email', data.user.email);

          let hasAcademy = Boolean(data.hasAcademy || data.user.academyId);
          let academyId = data.user.academyId || null;
          let academyName = data.academyName || null;

          if (!hasAcademy) {
            try {
              const profileRes = await api.get<{ id: string; name: string }>('/academy/profile', {
                headers: { Authorization: `Bearer ${data.accessToken}` },
              });
              if (profileRes.success && profileRes.data?.id) {
                hasAcademy = true;
                academyId = profileRes.data.id;
                academyName = profileRes.data.name;
              }
            } catch {
              // Ignore
            }
          }

          if (academyId) {
            localStorage.setItem('auth_academy_id', academyId);
          }
          if (academyName) {
            localStorage.setItem('auth_academy_name', academyName);
          }

          triggerMotion('login-success', 800);
          setSuccessMsg('Email verified successfully! Setting up your workspace...');

          setTimeout(() => {
            if (hasAcademy && academyId) {
              router.push('/dashboard');
            } else {
              router.push('/onboarding');
            }
          }, 750);
          return;
        }
      }
      setError('Verification failed. Please check the code and try again.');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.message && (err.message.toLowerCase().includes('fetch failed') || err.message.toLowerCase().includes('enotfound'))) {
          setError('Unable to reach authentication service. Please check your network connection.');
        } else if (err.status === 401 || err.status === 400) {
          setError(err.message || 'The verification code is invalid or has expired.');
        } else if (err.status === 0) {
          setError('Unable to reach the server. Please check your network connection.');
        } else {
          setError(err.message || 'Verification failed. Please try again.');
        }
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('A valid email address is required to resend verification.');
      return;
    }

    setResending(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await api.post<{ success: boolean; message: string }>('/auth/resend-verification', {
        email: cleanEmail,
      });

      if (res.success) {
        triggerMotion('delivery-pulse', 700);
        setSuccessMsg('A new verification email with a 6-digit code has been dispatched.');
        setCooldown(60);
      } else {
        setError('Unable to resend code right now. Please wait before trying again.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.message && (err.message.toLowerCase().includes('fetch failed') || err.message.toLowerCase().includes('enotfound'))) {
          setError('Unable to reach authentication service. Please check your network connection.');
        } else {
          setError(err.message || 'Failed to resend verification email.');
        }
      } else {
        setError('Failed to resend code. Please wait before trying again.');
      }
    } finally {
      setResending(false);
    }
  };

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
        <span className="edition font-semibold">Verification</span>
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
            <h2>Verify Your Email</h2>
            <p>
              Check your inbox. Enter the 6-digit verification code sent to your email, or click the confirmation link in the message.
            </p>
          </div>

          {/* Active Email Pill with Masked Address and Change Action */}
          {email && (
            <div className="flex items-center justify-between text-xs bg-[#eaf0fa] px-3.5 py-2.5 rounded-xl mb-4 border border-[#dfe7f4]">
              <div className="flex flex-col">
                <span className="text-[10px] text-[#5c7094] uppercase font-bold tracking-wider">Destination</span>
                <span className="font-semibold text-[#17233d] font-mono">{maskEmail(email)}</span>
              </div>
              <Link href="/login?mode=signup" className="link text-[11px]">
                Change Email
              </Link>
            </div>
          )}

          {/* Link Checking State */}
          {linkChecking && (
            <div className="notice mb-4" role="status" style={{ borderColor: '#285de8', background: '#f5f8ff' }}>
              <b style={{ color: '#285de8' }}>Validating Confirmation Link</b>
              <p style={{ color: '#1f4bc1' }}>Processing your verification link securely...</p>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div className="notice mb-4" role="status" style={{ borderColor: '#285de8', background: '#f5f8ff' }}>
              <b style={{ color: '#285de8' }}>Success</b>
              <p style={{ color: '#1f4bc1' }}>{successMsg}</p>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="notice mb-4" role="alert" style={{ borderColor: '#ef4444', background: '#fef2f2' }}>
              <b style={{ color: '#b91c1c' }}>Verification Alert</b>
              <p style={{ color: '#991b1b' }}>{error}</p>
            </div>
          )}

          {/* Verification Form */}
          <form onSubmit={handleVerify} noValidate>
            <div className="field">
              <div className="label">
                <label htmlFor="verify-token-input">6-digit verification code</label>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || resending || loading}
                  className="link text-[11px]"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend Code'}
                </button>
              </div>
              <input
                id="verify-token-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                autoFocus
                required
                disabled={loading || linkChecking}
                value={token}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setToken(val);
                  if (error) setError(null);
                }}
                placeholder="000000"
                className="input text-center font-mono font-bold tracking-[0.4em] text-base"
              />
            </div>

            <button
              type="submit"
              disabled={loading || token.length < 6 || linkChecking}
              className={`cta ${loading ? 'loading' : ''}`}
            >
              {loading ? 'Verifying Code...' : 'Verify & Setup Workspace'}
            </button>

            <div className="rule mt-5 mb-4"></div>

            <div className="foot flex items-center justify-between text-xs">
              <span className="text-[#60728f]">Already verified?</span>
              <Link href="/login" className="font-semibold text-[#285de8] hover:underline">
                Log in to your account →
              </Link>
            </div>
          </form>

          {/* Heart Note Footer */}
          <div className="heart-note" aria-hidden="true">
            <span>Precision cricket administration</span>
            <span className="heart">♥</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="footer w-full">
        Cricket Scorecard System · Cobalt Precision Academy Verification
      </footer>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7fc] flex items-center justify-center text-xs text-[#60728f]">
          Loading verification portal...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
