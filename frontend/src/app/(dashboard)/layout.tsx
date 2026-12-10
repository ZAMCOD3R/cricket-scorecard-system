'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { api, ApiError } from '@/lib/api';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const checkWorkspace = useCallback(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      router.replace('/login');
      return;
    }

    const academyName = localStorage.getItem('auth_academy_name');
    if (academyName) {
      setLoading(false);
      // Validate session with backend in background
      api.get<{ id: string; name: string }>('/academy/profile')
        .catch((err) => {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('auth_academy_name');
            localStorage.removeItem('auth_academy_id');
            router.replace('/login');
          }
        });
      return;
    }

    setLoading(true);
    setFetchError(null);

    // Verify workspace status with backend for authenticated session
    api.get<{ id: string; name: string }>('/academy/profile')
      .then((res) => {
        if (res.success && res.data?.id && res.data?.name) {
          localStorage.setItem('auth_academy_id', res.data.id);
          localStorage.setItem('auth_academy_name', res.data.name);
          setLoading(false);
        } else if (res.success && !res.data) {
          // Explicitly confirmed that user has no academy assigned yet
          router.replace('/onboarding');
        } else {
          router.replace('/onboarding');
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          localStorage.removeItem('auth_token');
          router.replace('/login');
          return;
        }
        // Network or server error: do not assume no academy exists
        setFetchError('Unable to retrieve academy status. Please check your network and try again.');
        setLoading(false);
      });
  }, [router]);

  useEffect(() => {
    checkWorkspace();
  }, [checkWorkspace]);

  if (fetchError) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-300 p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto text-lg font-bold">
            !
          </div>
          <h2 className="text-base font-semibold text-white">Connection Error</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{fetchError}</p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={checkWorkspace}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('auth_token');
                router.replace('/login');
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex items-center space-x-3 text-xs font-medium">
          <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <span>Loading academy workspace...</span>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}