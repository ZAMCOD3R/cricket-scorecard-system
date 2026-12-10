'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { CricketBallIcon } from '@/components/CricketBallIcon';

interface AcademyResponse {
  id: string;
  name: string;
  location?: string | null;
  contact?: string | null;
  description?: string | null;
  status: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [contact, setContact] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const verifyUserAcademy = useCallback(async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      router.replace('/login');
      return;
    }

    const cachedAcademyName = localStorage.getItem('auth_academy_name');
    if (cachedAcademyName) {
      router.replace('/dashboard');
      return;
    }

    setChecking(true);
    setFetchError(null);

    try {
      const res = await api.get<{ id: string; name: string }>('/academy/profile');

      if (res.success && res.data?.id && res.data?.name) {
        // Returning user already has an academy
        localStorage.setItem('auth_academy_id', res.data.id);
        localStorage.setItem('auth_academy_name', res.data.name);
        router.replace('/dashboard');
        return;
      }

      // Legitimate state: authenticated user has no academy yet
      setChecking(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        localStorage.removeItem('auth_token');
        router.replace('/login');
        return;
      }

      // Network or server error: do not assume user has no academy
      setFetchError(
        'Unable to verify your academy status due to a connection or server error. Please retry.'
      );
      setChecking(false);
    }
  }, [router]);

  useEffect(() => {
    void verifyUserAcademy();
  }, [verifyUserAcademy]);

  const handleSignOut = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_academy_name');
    localStorage.removeItem('auth_academy_id');
    localStorage.removeItem('auth_user_email');
    router.push('/');
  };

  const handleCreateAcademy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setNameError(null);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setNameError('Academy Name is required (minimum 2 characters).');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post<AcademyResponse>('/academy', {
        name: trimmedName,
        location: location.trim() || undefined,
        contact: contact.trim() || undefined,
        description: description.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error?.message || 'Failed to create academy workspace.');
        return;
      }

      const academy = res.data;
      const academyName = academy?.name || trimmedName;
      const academyId = academy?.id || `acad-${Date.now()}`;

      localStorage.setItem('auth_academy_name', academyName);
      localStorage.setItem('auth_academy_id', academyId);

      setSuccess(true);

      setTimeout(() => {
        router.replace('/dashboard');
      }, 900);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 0) {
          setError('Unable to connect to the academy service. Please check your network and try again.');
        } else {
          setError(err.message || 'Failed to create academy workspace.');
        }
      } else {
        setError('An unexpected network error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="canvas">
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
        <button
          type="button"
          onClick={handleSignOut}
          className="edition font-semibold hover:bg-[#dce5f2] transition-colors cursor-pointer"
        >
          Sign Out
        </button>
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
            <h2>Create New Academy</h2>
            <p>
              Set up your academy workspace to start scheduling matches, managing squads, and running live ball-by-ball scoreboards.
            </p>
          </div>

          {/* Connection Error State with Retry */}
          {fetchError ? (
            <div className="space-y-4">
              <div className="notice" role="alert" style={{ borderColor: '#ef4444', background: '#fef2f2' }}>
                <b style={{ color: '#b91c1c' }}>Connection Error</b>
                <p style={{ color: '#991b1b' }}>{fetchError}</p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void verifyUserAcademy()}
                  className="cta"
                >
                  Retry Connection
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="cta"
                  style={{ background: '#eaf0fa', color: '#17233d', boxShadow: 'none' }}
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : checking ? (
            <div className="text-center py-8 text-xs text-[#60728f]">
              <div className="w-5 h-5 border-2 border-[#285de8] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              Checking academy workspace status...
            </div>
          ) : success ? (
            <div className="notice text-center py-6 space-y-2" style={{ borderColor: '#285de8', background: '#f5f8ff' }}>
              <b style={{ color: '#285de8', fontSize: '15px' }}>Academy Created Successfully</b>
              <p style={{ color: '#1f4bc1' }}>
                Opening your academy management dashboard...
              </p>
            </div>
          ) : (
            <form onSubmit={handleCreateAcademy} noValidate>
              {error && (
                <div className="notice mb-4" role="alert" style={{ borderColor: '#ef4444', background: '#fef2f2' }}>
                  <b style={{ color: '#b91c1c' }}>Error</b>
                  <p style={{ color: '#991b1b' }}>{error}</p>
                </div>
              )}

              {/* Academy Name (Required) */}
              <div className="field">
                <label className="label" htmlFor="onboard-academy-name">
                  Academy Name <span className="text-[#285de8]">*</span>
                </label>
                <input
                  id="onboard-academy-name"
                  type="text"
                  required
                  autoFocus
                  disabled={loading}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Apex Cricket Academy"
                  className="input"
                />
                {nameError && (
                  <p className="mt-1 text-[11px] font-semibold text-red-600">{nameError}</p>
                )}
              </div>

              {/* Ground or Venue / City */}
              <div className="field">
                <label className="label" htmlFor="onboard-location">
                  Home Ground or Venue / City
                </label>
                <input
                  id="onboard-location"
                  type="text"
                  disabled={loading}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Academy Main Ground, Pavilion A"
                  className="input"
                />
              </div>

              {/* Official Contact */}
              <div className="field">
                <label className="label" htmlFor="onboard-contact">
                  Official Contact Phone / Email
                </label>
                <input
                  id="onboard-contact"
                  type="text"
                  disabled={loading}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="e.g. contact@apexcricket.org"
                  className="input"
                />
              </div>

              {/* Tagline / Description */}
              <div className="field">
                <label className="label" htmlFor="onboard-description">
                  Tagline / Bio
                </label>
                <input
                  id="onboard-description"
                  type="text"
                  disabled={loading}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Premier youth cricket training and tournaments"
                  className="input"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`cta mt-3 ${loading ? 'loading' : ''}`}
              >
                {loading ? 'Creating Academy...' : 'Create Academy'}
              </button>

              <div className="rule mt-5 mb-4"></div>

              <div className="foot flex items-center justify-between text-xs">
                <span className="text-[#60728f]">Logged in as administrator</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </form>
          )}

          {/* Heart Note Footer */}
          <div className="heart-note" aria-hidden="true">
            <span>Precision cricket administration</span>
            <span className="heart">♥</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="footer w-full">
        Cricket Scorecard System · Cobalt Precision Academy Onboarding
      </footer>
    </div>
  );
}
