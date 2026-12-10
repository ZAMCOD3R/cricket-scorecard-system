'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { CardSkeleton } from '@/components/ui/skeleton';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { api, ApiError } from '@/lib/api';

interface Team {
  id: string;
  name: string;
  shortName: string;
  coachName?: string | null;
  logoUrl?: string | null;
  createdAt?: string;
}

export default function TeamsPage() {
  const searchParams = useSearchParams();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [coachName, setCoachName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Team Deletion State
  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('action') === 'create') {
      setIsModalOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;
    async function loadTeams() {
      try {
        setLoading(true);
        const res = await api.get<Team[] | { items: Team[] }>('/teams');
        if (!ignore && res.success && res.data) {
          const raw = res.data;
          const list = Array.isArray(raw) ? raw : (raw as { items?: Team[] }).items || [];
          setTeams(list);
        }
      } catch {
        if (!ignore) setTeams([]);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadTeams();
    return () => {
      ignore = true;
    };
  }, []);

  const handleOpenModal = () => {
    setName('');
    setShortName('');
    setCoachName('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !shortName.trim()) {
      setFormError('Team name and short code are required');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const res = await api.post<Team>('/teams', {
        name: name.trim(),
        shortName: shortName.trim().toUpperCase(),
        coachName: coachName.trim() || undefined,
      });

      if (res.success && res.data) {
        setTeams((prev) => [...prev, res.data]);
        setIsModalOpen(false);
        setSuccessMessage(`Team "${res.data.name}" created successfully.`);
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setFormError('Failed to create team');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error creating team');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await api.delete<{ success: boolean; message: string }>(`/teams/${deleteTarget.id}?force=true`);
      if (res.success) {
        setTeams((prev) => prev.filter((t) => t.id !== deleteTarget.id));
        const deletedName = deleteTarget.name;
        setDeleteTarget(null);
        setSuccessMessage(`Team "${deletedName}" was deleted successfully.`);
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setDeleteError(res.error?.message || 'Failed to delete team.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setDeleteError(err.message || 'Deletion failed due to protected dependencies.');
      } else if (err instanceof Error) {
        setDeleteError(err.message);
      } else {
        setDeleteError('An unexpected error occurred while deleting the team.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1550px] mx-auto animate-enter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[#558019] dark:text-[#c7fa61] uppercase">
            SQUAD DIRECTORY
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc] mt-1">
            Teams & Squads
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#91a2b9] mt-0.5">
            Manage registered academy squads, rosters, and coaching staff.
          </p>
        </div>

        <Button
          variant="lime"
          size="md"
          onClick={handleOpenModal}
          className="self-start sm:self-auto cursor-pointer flex items-center gap-1.5"
        >
          <span>＋</span> Add team
        </Button>
      </div>

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <span>✓</span>
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-600 dark:text-emerald-400 hover:opacity-80"
          >
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : teams.length === 0 ? (
        <EmptyState
          icon="🛡️"
          title="No teams yet"
          description="Build your first academy squad to organize players and schedule matches."
          actionLabel="Create Team"
          onAction={handleOpenModal}
        />
      ) : (
        <BentoGrid columns={3} gap="md">
          {teams.map((team) => (
            <BentoCard
              key={team.id}
              variant="default"
              className="flex flex-col justify-between group"
            >
              <BentoCardHeader
                tag={team.shortName}
                action={
                  <button
                    onClick={() => {
                      setDeleteTarget(team);
                      setDeleteError(null);
                    }}
                    className="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
                    title={`Delete ${team.name}`}
                    aria-label={`Delete ${team.name}`}
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                }
                title={team.name}
                subtitle={`Coach: ${team.coachName || 'Not assigned'}`}
              />

              <BentoCardContent className="pt-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152336] border border-slate-200/80 dark:border-[#26364d] flex items-center justify-between text-xs mb-3">
                  <span className="text-slate-500 font-medium">Academy Division</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">First XI</span>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-[#1a293e] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Roster & Records</span>
                  <Link href={`/teams/${team.id}`}>
                    <Button variant="outline" size="sm" className="text-xs font-semibold">
                      Squad Workspace →
                    </Button>
                  </Link>
                </div>
              </BentoCardContent>
            </BentoCard>
          ))}
        </BentoGrid>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="p-6 pb-4">
              <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Delete {deleteTarget.name}?
              </h2>

              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                This will permanently delete &ldquo;{deleteTarget.name}&rdquo;, unassign its players, and clean up any associated tournament and fixture entries.
              </p>

              {/* Error banner if deletion blocked */}
              {deleteError && (
                <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                  <span className="shrink-0 font-bold">⚠️</span>
                  <div className="leading-relaxed font-medium">
                    {deleteError}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 px-6 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={deleting}
                onClick={handleDeleteTeam}
              >
                Delete Team
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="p-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Create Team
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Add a new squad to your academy</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTeam}>
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="p-3 rounded-lg bg-rose-50 text-xs text-rose-700 border border-rose-200">
                    {formError}
                  </div>
                )}

                <Input
                  label="Team Name *"
                  placeholder="e.g. Mumbai Strikers"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />

                <Input
                  label="Short Code *"
                  placeholder="e.g. MST"
                  maxLength={5}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  required
                />

                <Input
                  label="Head Coach Name"
                  placeholder="e.g. Rahul Dravid"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                />
              </div>

              <div className="p-6 pt-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={submitting}
                >
                  Create Team
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
