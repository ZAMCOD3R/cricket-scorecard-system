'use client';

import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  BentoGrid,
  BentoCard,
  BentoCardHeader,
  BentoCardContent,
} from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';

export default function SettingsPage() {
  const [academyName, setAcademyName] = useState('');
  const [defaultVenue, setDefaultVenue] = useState('Academy Cricket Ground');
  const [defaultOvers, setDefaultOvers] = useState('20');
  const [adminEmail, setAdminEmail] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const name = localStorage.getItem('auth_academy_name') || 'Apex Cricket Academy';
    setAcademyName(name);

    const venue = localStorage.getItem('default_venue') || 'Academy Cricket Ground';
    setDefaultVenue(venue);

    const overs = localStorage.getItem('default_overs') || '20';
    setDefaultOvers(overs);

    const token = localStorage.getItem('auth_token');
    if (token) {
      setAdminEmail('admin@cricketacademy.org');
    } else {
      setAdminEmail('admin@localacademy.org');
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (academyName.trim()) {
      localStorage.setItem('auth_academy_name', academyName.trim());
      localStorage.setItem('default_venue', defaultVenue.trim());
      localStorage.setItem('default_overs', defaultOvers.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Bento Tile */}
      <BentoCard variant="featured" className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold tracking-wider uppercase text-blue-500 font-mono">
              PREFERENCES & GOVERNANCE
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              Academy Settings
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Manage your academy identity, match scoring rules, and administrator authentication.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/60 text-emerald-400 border border-emerald-800/80">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Admin Session Active
            </span>
          </div>
        </div>
      </BentoCard>

      {saved && (
        <Alert type="success">Settings saved successfully.</Alert>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <BentoGrid columns={12}>
          {/* Academy Identity Tile */}
          <BentoCard colSpan={7} mdColSpan={12} variant="default">
            <BentoCardHeader
              tag="IDENTITY"
              title="Academy Profile"
              subtitle="Primary organization details displayed across scorecards, fixtures, and spectator views."
            />
            <BentoCardContent className="pt-4 space-y-4">
              <Input
                label="Academy Name"
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
                required
              />
              <Input
                label="Default Home Ground / Venue"
                value={defaultVenue}
                onChange={(e) => setDefaultVenue(e.target.value)}
              />
            </BentoCardContent>
          </BentoCard>

          {/* Account Credentials Tile */}
          <BentoCard colSpan={5} mdColSpan={12} variant="default">
            <BentoCardHeader
              tag="SECURITY"
              title="Authentication & Session"
              subtitle="Current administrator account session details."
            />
            <BentoCardContent className="pt-4 space-y-4">
              <Input
                label="Admin Email"
                value={adminEmail}
                disabled
                helperText="Verified via email passcode"
              />
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Session Status
                </label>
                <div className="h-10 px-3.5 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between text-xs">
                  <span className="text-slate-300">Active Academy Session</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                    Connected
                  </span>
                </div>
              </div>
            </BentoCardContent>
          </BentoCard>

          {/* Match & Tournament Scoring Defaults Tile */}
          <BentoCard colSpan={12} variant="default">
            <BentoCardHeader
              tag="RULES ENGINE"
              title="Match & Tournament Defaults"
              subtitle="Default parameters prefilled when organizing new matches and tournament fixtures."
            />
            <BentoCardContent className="pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Default Overs per Innings
                  </label>
                  <select
                    value={defaultOvers}
                    onChange={(e) => setDefaultOvers(e.target.value)}
                    className="w-full h-10 px-3.5 bg-slate-900 border border-slate-700/80 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="10">10 Overs (T10)</option>
                    <option value="15">15 Overs (T15)</option>
                    <option value="20">20 Overs (T20)</option>
                    <option value="50">50 Overs (One Day)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Wide Extra Runs
                  </label>
                  <input
                    type="number"
                    disabled
                    value="1"
                    className="w-full h-10 px-3.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    No-Ball Extra Runs
                  </label>
                  <input
                    type="number"
                    disabled
                    value="1"
                    className="w-full h-10 px-3.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-6 border-t border-slate-800/60 mt-6">
                <Button type="submit" variant="primary">
                  Save Preferences
                </Button>
              </div>
            </BentoCardContent>
          </BentoCard>
        </BentoGrid>
      </form>
    </div>
  );
}
