'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';

  const applyTheme = (t: 'light' | 'dark') => {
    if (typeof document !== 'undefined') {
      if (t === 'light') {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
        document.body.classList.add('light');
      } else {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        document.body.classList.remove('light');
      }
    }
  };

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [academyName, setAcademyName] = useState<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_academy_name');
      if (stored) {
        setAcademyName(stored);
      } else {
        api.get<{ id: string; name: string }>('/academy/profile')
          .then((res) => {
            if (res.success && res.data?.name) {
              setAcademyName(res.data.name);
              localStorage.setItem('auth_academy_name', res.data.name);
            }
          })
          .catch(() => {});
      }

      // Initialize theme preference
      const savedTheme = localStorage.getItem('cricket_os_theme') as 'light' | 'dark' | null;
      const initialTheme = savedTheme || (document.documentElement.classList.contains('light') ? 'light' : 'dark');
      setTheme(initialTheme);
      applyTheme(initialTheme);
    }
  }, []);



  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cricket_os_theme', nextTheme);
    }
    applyTheme(nextTheme);
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_academy_name');
      localStorage.removeItem('auth_academy_id');
      localStorage.removeItem('auth_user_email');
    }
    router.push('/');
  };

  const getBreadcrumb = (path: string) => {
    if (path.startsWith('/dashboard')) return 'Dashboard';
    if (path.startsWith('/history')) return 'Match History';
    if (path.startsWith('/matches')) return 'Live & Fixtures';
    if (path.startsWith('/teams')) return 'Teams & Squads';
    if (path.startsWith('/players')) return 'Players';
    if (path.startsWith('/tournaments')) return 'Tournaments';
    if (path.startsWith('/settings')) return 'Preferences';
    return 'Dashboard';
  };

  const operationsNav = [
    {
      href: '/dashboard',
      label: 'Dashboard',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
    },
    {
      href: '/matches',
      label: 'Live & Fixtures',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" strokeWidth={2} />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 7v5l3 3" />
        </svg>
      ),
    },
    {
      href: '/history',
      label: 'Match History',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      href: '/teams',
      label: 'Teams & Squads',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      href: '/players',
      label: 'Players',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
    {
      href: '/tournaments',
      label: 'Tournaments',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      ),
    },
  ];

  const systemNav = [
    {
      href: '/settings',
      label: 'Preferences',
      icon: (
        <svg className="w-4.5 h-4.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
  ];

  const isNavActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/dashboard' || pathname === '/';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col md:flex-row antialiased transition-colors duration-200">
      {/* Sticky Desktop Sidebar */}
      <aside className="hidden md:flex w-[240px] lg:w-[255px] flex-col justify-between h-screen sticky top-0 flex-shrink-0 border-r border-slate-200 dark:border-[#26364d] bg-white dark:bg-[#0e1726] p-4.5 z-40 transition-colors">
        <div className="flex flex-col">
          {/* Brand Header */}
          <div className="px-2 pt-1 pb-6">
            <Link href="/dashboard" className="block group">
              <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc]">
                CRICKET<span className="text-[#5b871c] dark:text-[#c7fa61] ml-0.5">OS</span>
              </div>
              <div className="text-[11px] font-bold tracking-[1.8px] text-slate-400 dark:text-[#91a2b9] uppercase mt-1.5">
                ACADEMY COMMAND CENTER
              </div>
            </Link>
          </div>

          {/* Venue / Workspace Crest */}
          <div className="border border-slate-200 dark:border-[#26364d] rounded-2xl p-3 sm:p-3.5 flex items-center gap-3 bg-slate-50 dark:bg-[#111c2d] mb-5 shadow-2xs">
            <div className="w-9 h-9 rounded-xl bg-slate-200/80 dark:bg-[#29384b] text-slate-700 dark:text-[#c7fa61] flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <strong className="text-xs sm:text-[13px] font-bold block text-slate-900 dark:text-[#f0f5fc] truncate uppercase tracking-wide">
                {academyName || 'Cricket Academy'}
              </strong>
              <small className="text-xs text-slate-500 dark:text-[#91a2b9] block truncate font-medium mt-0.5">
                Workspace Â· 2026
              </small>
            </div>
          </div>

          {/* Operations Navigation Group */}
          <div className="text-xs font-bold tracking-[1.8px] text-slate-400 dark:text-[#889cb8] px-2.5 mb-2 uppercase">
            OPERATIONS
          </div>
          <nav className="space-y-1 mb-6" aria-label="Operations navigation">
            {operationsNav.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all duration-150 ${
                    active
                      ? 'bg-slate-900 text-[#c7fa61] shadow-[inset_3px_0_#c7fa61] font-bold dark:bg-[#1a283b] dark:text-[#c7fa61]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium dark:text-[#9bb0c9] dark:hover:text-[#f0f5fc] dark:hover:bg-[#152233]'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* System Navigation Group */}
          <div className="text-xs font-bold tracking-[1.8px] text-slate-400 dark:text-[#889cb8] px-2.5 mb-2 uppercase">
            SYSTEM
          </div>
          <nav className="space-y-1" aria-label="System navigation">
            {systemNav.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all duration-150 ${
                    active
                      ? 'bg-slate-900 text-[#c7fa61] shadow-[inset_3px_0_#c7fa61] font-bold dark:bg-[#1a283b] dark:text-[#c7fa61]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium dark:text-[#9bb0c9] dark:hover:text-[#f0f5fc] dark:hover:bg-[#152233]'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Aside Bottom: Admin Profile */}
        <div className="border-t border-slate-200 dark:border-[#26364d] pt-3.5 mt-auto">
          <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-[#111c2d] transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#c7fa61] text-[#101a23] font-black text-xs flex items-center justify-center flex-shrink-0 shadow-2xs">
                AA
              </div>
              <div className="min-w-0">
                <strong className="text-sm font-bold block text-slate-900 dark:text-[#f0f5fc] truncate">
                  Academy Admin
                </strong>
                <small className="text-xs text-slate-500 dark:text-[#91a2b9] block truncate font-medium">
                  Administrator
                </small>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              title="Sign Out"
              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1c293c] text-sm transition-colors cursor-pointer"
            >
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 h-14 sm:h-15 border-b border-slate-200 dark:border-[#26364d] px-4 sm:px-6 flex items-center justify-between bg-white/95 dark:bg-[#0e1726]/95 backdrop-blur-md transition-colors">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden text-lg p-1.5 rounded-lg border border-slate-200 dark:border-[#26364d] text-slate-600 dark:text-slate-300"
              aria-label="Toggle navigation menu"
            >
              â˜°
            </button>
            <div className="flex items-center gap-2 text-sm sm:text-base font-medium text-slate-500 dark:text-slate-400">
              <span className="tracking-tight">Command Center</span>
              <span className="text-slate-300 dark:text-slate-600 font-normal">/</span>
              <strong className="text-slate-900 dark:text-[#f0f5fc] font-bold tracking-tight">
                {getBreadcrumb(pathname)}
              </strong>
            </div>
          </div>

          {/* Right Status Controls & Fast Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Top-Right History Navigation Link */}
            <Link
              href="/history"
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all shadow-2xs ${
                pathname.startsWith('/history')
                  ? 'bg-blue-600 text-white border-blue-500 shadow-blue-500/20'
                  : 'border-slate-200 dark:border-[#26364d] bg-slate-50 dark:bg-[#111c2d] text-slate-700 dark:text-[#f0f5fc] hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400'
              }`}
              title="View Completed Matches & Scorecard PDFs"
            >
              <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>History</span>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-[#44d6a0] tracking-wider uppercase ml-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-dot" />
              SYSTEM ONLINE
            </span>

            <button
              onClick={toggleTheme}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364d] bg-slate-50 dark:bg-[#111c2d] text-slate-700 dark:text-[#f0f5fc] hover:border-[#c7fa61] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Toggle Light / Dark Theme"
            >
              {theme === 'light' ? 'â˜¼ Light' : 'â˜½ Dark'}
            </button>

            <button
              onClick={handleSignOut}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364d] bg-slate-50 dark:bg-[#111c2d] text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-900/60 transition-all cursor-pointer shadow-2xs"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Slide-down Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-[#0e1726] border-b border-slate-200 dark:border-[#26364d] p-3 space-y-1.5 animate-enter">
            {[...operationsNav, ...systemNav].map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 ${
                    active
                      ? 'bg-slate-900 text-[#c7fa61] font-bold dark:bg-[#1a283b]'
                      : 'text-slate-600 dark:text-[#9bb0c9]'
                  }`}
                >
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {/* Page Content Container */}
        <main className="flex-1 w-full max-w-[1550px] mx-auto p-3 sm:p-4 lg:p-5 animate-enter">
          {children}
        </main>

        {/* Minimal Footer */}
        <footer className="border-t border-slate-200/80 dark:border-[#26364d] py-5 px-6 text-xs text-slate-500 dark:text-[#91a2b9]">
          <div className="max-w-[1550px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>Â© {new Date().getFullYear()} Cricket Scorecard System Â· Command Center</p>
            <div className="flex items-center gap-4 text-slate-400 dark:text-[#71849e]">
              <span>Authoritative Scoring Engine</span>
              <span>â€¢</span>
              <span>Live Real-time Spectator Scoreboard</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};