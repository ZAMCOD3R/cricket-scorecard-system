'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { CricketBallIcon } from '@/components/CricketBallIcon';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setEmailError(null);
    setGeneralError(null);

    const emailTrimmed = email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setEmailError('Enter a valid personal email address.');
      return;
    }

    setLoading(true);

    try {
      await api.post('/auth/forgot-password', {
        email: emailTrimmed.toLowerCase(),
      });
      setSubmitted(true);
    } catch {
      // Even if network fails or mock backend, do not reveal account existence
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="canvas">
      {/* Top Header */}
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
        <span className="edition font-semibold">Account Recovery</span>
      </header>

      {/* Main Stage */}
      <main className="flex-1 flex items-center justify-center py-6 px-4">
        <section className="card">
          <div className="emblem" aria-hidden="true">
            <CricketBallIcon size={26} />
          </div>

          <div className="intro">
            <h2>Reset Password</h2>
            <p>Enter your email address and we&apos;ll send you instructions to reset your password.</p>
          </div>

          {submitted ? (
            <div>
              <div className="notice" style={{ borderColor: '#285de8', background: '#f5f8ff' }}>
                <b style={{ color: '#285de8' }}>Instructions Sent</b>
                <p style={{ color: '#1f4bc1' }}>
                  If an account exists with <strong>{email}</strong>, you will receive password recovery instructions shortly.
                </p>
              </div>

              <Link href="/login" className="cta text-center mt-4">
                Return to Login →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              {generalError && (
                <div className="notice mb-4" role="alert" style={{ borderColor: '#ef4444', background: '#fef2f2' }}>
                  <b style={{ color: '#b91c1c' }}>Error</b>
                  <p style={{ color: '#991b1b' }}>{generalError}</p>
                </div>
              )}

              <div className="field">
                <label className="label" htmlFor="forgot-email">
                  Email address
                </label>
                <input
                  id="forgot-email"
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
                className={`cta dark ${loading ? 'loading' : ''}`}
              >
                {loading ? 'Sending Instructions...' : 'Send Recovery Instructions'}
              </button>
            </form>
          )}

          <div className="rule"></div>

          <div className="foot">
            Remembered your password?
            <Link href="/login" className="block text-center mt-1 font-bold">
              Return to Login →
            </Link>
          </div>

          {/* Heart Note */}
          <div className="heart-note" aria-hidden="true">
            <span>Made for the love of the game</span>
            <span className="heart">♥</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="footer w-full">
        Cricket Scorecard System · Professional Academy Scoring Platform
      </footer>
    </div>
  );
}
