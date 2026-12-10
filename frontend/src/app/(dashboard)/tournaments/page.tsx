'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface Tournament {
  id: string;
  name: string;
  description?: string;
  format: string;
  maxTeams: number;
  oversPerInnings: number;
  status: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'DRAFT';
  stage: 'LEAGUE' | 'KNOCKOUT' | 'COMPLETED';
  venue?: string;
  qualificationCount: number;
}

export default function TournamentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<'LEAGUE' | 'KNOCKOUT' | 'T20'>('LEAGUE');
  const [maxTeams, setMaxTeams] = useState(8);
  const [oversPerInnings, setOversPerInnings] = useState(20);
  const [venue, setVenue] = useState('Academy Cricket Ground');
  const [qualificationCount, setQualificationCount] = useState(4);

  useEffect(() => {
    if (searchParams.get('action') === 'create') {
      setShowCreateModal(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;

    async function loadTournaments() {
      try {
        setLoading(true);
        const res = await api.get<Tournament[]>('/tournaments');
        if (!ignore) {
          if (res.success && res.data) {
            setTournaments(res.data);
          } else {
            setTournaments([]);
          }
        }
      } catch (err) {
        if (!ignore) {
          setTournaments([]);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadTournaments();

    return () => {
      ignore = true;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Tournament name is required');
      return;
    }

    try {
      setSubmitting(true);
      setFormError(null);

      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        format,
        maxTeams: Number(maxTeams),
        oversPerInnings: Number(oversPerInnings),
        venue: venue.trim() || undefined,
        qualificationCount: Number(qualificationCount),
      };

      const res = await api.post<Tournament>('/tournaments', payload);

      if (res.success && res.data?.id) {
        setShowCreateModal(false);
        router.push(`/tournaments/${res.data.id}`);
      } else {
        throw new Error(!res.success ? res.error.message : 'Failed to create tournament');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create tournament');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1550px] mx-auto animate-enter">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[#558019] dark:text-[#c7fa61] uppercase">
            COMPETITION INTELLIGENCE
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc] mt-1">
            Tournaments & Standings
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#91a2b9] mt-0.5">
            Academy leagues, points tables, and knockout championships.
          </p>
        </div>
        <Button
          variant="lime"
          size="md"
          onClick={() => {
            setFormError(null);
            setShowCreateModal(true);
          }}
          className="self-start sm:self-auto cursor-pointer flex items-center gap-1.5"
        >
          <span>＋</span> Plan tournament
        </Button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {/* Tournaments Directory (Bento Grid) */}
      <BentoCard colSpan={12} variant="default">
        <BentoCardHeader
          tag="CAMPAIGNS"
          title="Tournaments Directory"
          subtitle="Active campaigns, round-robin leagues, and knockout championships."
          action={
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {tournaments.length} {tournaments.length === 1 ? 'tournament' : 'tournaments'}
            </span>
          }
        />
        <BentoCardContent className="pt-5">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-44 w-full rounded-xl" />
              ))}
            </div>
          ) : tournaments.length === 0 ? (
            <EmptyState
              title="No tournaments scheduled"
              description="Create a round-robin league or knockout tournament to automatically schedule fixtures and track points."
              actionLabel="Create First Tournament"
              onAction={() => setShowCreateModal(true)}
            />
          ) : (
            <BentoGrid columns={3} gap="md">
              {tournaments.map((t) => (
                <BentoCard
                  key={t.id}
                  variant="default"
                  className="p-5 flex flex-col justify-between hover:border-blue-500/40 transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <h3 className="font-bold text-slate-900 dark:text-white text-base leading-snug">
                        {t.name}
                      </h3>
                      <StatusBadge status={t.status} />
                    </div>
                    {t.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3.5 line-clamp-2">
                        {t.description}
                      </p>
                    )}
                    <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 p-3 rounded-xl bg-slate-50 dark:bg-[#152336] border border-slate-200/80 dark:border-[#26364d]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Format:</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-200">{t.format}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Overs / Innings:</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-200 tabular-nums">{t.oversPerInnings} Overs</span>
                      </div>
                      {t.venue && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Venue:</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[160px]">{t.venue}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1a293e]">
                    <Link href={`/tournaments/${t.id}`}>
                      <Button variant="outline" size="sm" className="w-full text-xs font-semibold">
                        Open Tournament →
                      </Button>
                    </Link>
                  </div>
                </BentoCard>
              ))}
            </BentoGrid>
          )}
        </BentoCardContent>
      </BentoCard>

      {/* Create Tournament Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h3 className="text-base font-bold text-white">Create New Tournament</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white p-1 text-sm leading-none"
              >
                ✕
              </button>
            </div>

            {formError && <Alert type="error">{formError}</Alert>}

            <form onSubmit={handleCreate} className="space-y-4 text-sm">
              <Input
                label="Tournament Name *"
                placeholder="e.g. Hyderabad Academy T20 Championship"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <Input
                label="Description / Purpose"
                placeholder="e.g. Under-19 developmental championship"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Tournament Format *
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as any)}
                    className="w-full h-10 px-3.5 bg-slate-900 border border-slate-700/80 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="LEAGUE">League + Knockout</option>
                    <option value="KNOCKOUT">Direct Knockout</option>
                    <option value="T20">T20 Cup</option>
                  </select>
                </div>

                <Input
                  label="Overs Per Innings *"
                  type="number"
                  min={1}
                  max={50}
                  value={oversPerInnings}
                  onChange={(e) => setOversPerInnings(Number(e.target.value))}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Max Teams"
                  type="number"
                  min={4}
                  max={16}
                  value={maxTeams}
                  onChange={(e) => setMaxTeams(Number(e.target.value))}
                />

                <Input
                  label="Knockout Qualifiers"
                  type="number"
                  min={2}
                  max={8}
                  value={qualificationCount}
                  onChange={(e) => setQualificationCount(Number(e.target.value))}
                />
              </div>

              <Input
                label="Primary Venue"
                placeholder="e.g. Academy Main Ground"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Create Tournament'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
