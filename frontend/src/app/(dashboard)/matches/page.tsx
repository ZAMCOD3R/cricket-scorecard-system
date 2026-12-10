'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Card, CardContent } from '@/components/ui/card';
import { BentoGrid, BentoCard, BentoCardHeader, BentoCardContent } from '@/components/ui/bento-grid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { CardSkeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { generateScorecardPdf, ScorecardPdfData } from '@/lib/scorecard-pdf';

// Dynamic lazy-loading of heavy modals to optimize initial bundle size & TTI
const QrModal = dynamic(() => import('@/components/qr-modal').then((mod) => mod.QrModal), {
  ssr: false,
});
const CreateMatchModal = dynamic(
  () => import('@/components/create-match-modal').then((mod) => mod.CreateMatchModal),
  { ssr: false }
);

interface MatchListItem {
  matchId: string;
  publicToken?: string;
  matchNumber?: number;
  tournamentId?: string | null;
  tournamentName?: string;
  stage?: string;
  team1: { id: string; name: string };
  team2: { id: string; name: string };
  team1Score?: { runs: number; overs: string; wickets: number } | null;
  team2Score?: { runs: number; overs: string; wickets: number } | null;
  venue?: string;
  date?: string;
  status: string;
  result?: string | null;
  winMargin?: string | null;
  winnerId?: string | null;
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [qrMatch, setQrMatch] = useState<{ token: string; title: string } | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const handleDownloadPdf = async (m: MatchListItem) => {
    setDownloadingPdfId(m.matchId);
    try {
      const res = await api.get<ScorecardPdfData>(`/matches/${m.matchId}/scorecard`);
      if (res.success && res.data) {
        generateScorecardPdf(res.data);
      }
    } catch {
      // Ignore or let user retry
    } finally {
      setDownloadingPdfId(null);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function loadMatches() {
      setLoading(true);
      try {
        const res = await api.get<{ items: MatchListItem[] } | MatchListItem[]>('/matches');
        if (!ignore && res.success && res.data) {
          const raw = res.data;
          const list = Array.isArray(raw) ? raw : (raw as { items?: MatchListItem[] }).items || [];
          setMatches(list);
        }
      } catch {
        if (!ignore) setMatches([]);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadMatches();

    return () => {
      ignore = true;
    };
  }, []);

  const filteredMatches = matches.filter((m) => {
    const term = search.toLowerCase().trim();
    const t1 = m.team1?.name?.toLowerCase() || '';
    const t2 = m.team2?.name?.toLowerCase() || '';
    const tourn = m.tournamentName?.toLowerCase() || '';
    const ven = m.venue?.toLowerCase() || '';
    const matchesSearch = !term || t1.includes(term) || t2.includes(term) || tourn.includes(term) || ven.includes(term);

    const s = m.status.toUpperCase();
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'LIVE' && (s === 'LIVE' || s === 'IN_PROGRESS')) ||
      (statusFilter === 'UPCOMING' && (s === 'UPCOMING' || s === 'SCHEDULED')) ||
      (statusFilter === 'COMPLETED' && (s === 'COMPLETED' || s === 'FINALIZED'));

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-[1550px] mx-auto animate-enter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="text-[10px] font-extrabold tracking-[2px] text-[#558019] dark:text-[#c7fa61] uppercase">
            FIXTURE OPERATIONS
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-[#f0f5fc] mt-1">
            Live & Fixtures
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#91a2b9] mt-0.5">
            Search, filter, and score all academy cricket matches.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link href="/history">
            <Button
              variant="outline"
              size="md"
              className="border-slate-200 dark:border-[#26364d] bg-white dark:bg-[#111c2d] text-slate-700 dark:text-[#f0f5fc] hover:border-blue-500 hover:text-blue-500 cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            >
              <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Match History</span>
            </Button>
          </Link>

          <Button
            variant="lime"
            size="md"
            onClick={() => setShowCreateModal(true)}
            className="cursor-pointer flex items-center gap-1.5 text-xs font-bold"
          >
            <span>＋</span> New match
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="w-full sm:flex-1">
          <Input
            placeholder="⌕ Search teams, tournament, venue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-slate-200 dark:border-[#26364d] bg-white dark:bg-[#111c2d] text-slate-900 dark:text-[#f0f5fc]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto">
          {[
            { id: 'ALL', label: 'All matches' },
            { id: 'LIVE', label: '● Live now' },
            { id: 'UPCOMING', label: 'Upcoming' },
            { id: 'COMPLETED', label: 'Completed' },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStatusFilter(pill.id)}
              className={`text-xs font-bold px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                statusFilter === pill.id
                  ? 'bg-[#c7fa61]/20 border-[#758e4d] text-[#558019] dark:text-[#c7fa61]'
                  : 'border-slate-200 dark:border-[#26364d] bg-white dark:bg-[#111c2d] text-slate-600 dark:text-[#91a2b9] hover:bg-slate-50 dark:hover:bg-[#17253a]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Matches Content */}
      {loading ? (
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filteredMatches.length === 0 ? (
        <EmptyState
          icon="🏏"
          title="No matches found"
          description={
            search || statusFilter !== 'ALL'
              ? 'No matches match your search criteria. Try clearing your filters.'
              : 'Create a standalone practice match or schedule fixtures via tournaments.'
          }
          actionLabel="+ Create Match"
          onAction={() => setShowCreateModal(true)}
        />
      ) : (
        <BentoGrid columns={3} gap="md">
          {filteredMatches.map((m) => {
            const isLive = m.status === 'LIVE' || m.status === 'IN_PROGRESS';
            const isDone = m.status === 'COMPLETED' || m.status === 'FINALIZED';

            return (
              <BentoCard
                key={m.matchId}
                variant={isLive ? 'featured' : 'default'}
                className="flex flex-col justify-between"
              >
                <BentoCardHeader
                  tag={m.tournamentName || 'FIXTURE'}
                  badge={
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={m.status} />
                      {m.matchNumber && (
                        <span className="text-[10px] text-slate-400 font-mono">#{m.matchNumber}</span>
                      )}
                    </div>
                  }
                  title={
                    <span className="text-sm font-bold truncate block">
                      {m.team1.name} <span className="text-slate-400 font-normal text-xs">vs</span> {m.team2.name}
                    </span>
                  }
                  subtitle={
                    <span>📍 {m.venue || 'Academy Ground'} {m.date ? `• ${new Date(m.date).toLocaleDateString()}` : ''}</span>
                  }
                />

                <BentoCardContent className="space-y-3.5 py-4">
                  {/* Scores Area */}
                  <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-[#152336] border border-slate-200/80 dark:border-[#26364d] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{m.team1.name}</span>
                      {m.team1Score ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {m.team1Score.runs}/{m.team1Score.wickets} <span className="font-normal text-[11px] text-slate-500">({m.team1Score.overs} ov)</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">Yet to bat</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{m.team2.name}</span>
                      {m.team2Score ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {m.team2Score.runs}/{m.team2Score.wickets} <span className="font-normal text-[11px] text-slate-500">({m.team2Score.overs} ov)</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">Yet to bat</span>
                      )}
                    </div>

                    {m.result && (
                      <div className="pt-1.5 border-t border-slate-200/60 dark:border-[#26364d] text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                        ✓ {m.result}
                      </div>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1a293e]">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/matches/${m.matchId}`}>
                        <Button variant="outline" size="sm" className="text-xs">
                          Match Center
                        </Button>
                      </Link>

                      {isLive && (
                        <Link href={`/matches/${m.matchId}/score`}>
                          <Button variant="danger" size="sm" className="text-xs font-bold">
                            ● Live
                          </Button>
                        </Link>
                      )}

                      {isDone && (
                        <Link href={`/matches/${m.matchId}/scorecard`}>
                          <Button variant="outline" size="sm" className="text-xs">
                            Scorecard
                          </Button>
                        </Link>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {isDone && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownloadPdf(m)}
                          disabled={downloadingPdfId === m.matchId}
                          className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                          title="Download Match Scorecard PDF"
                        >
                          {downloadingPdfId === m.matchId ? '...' : '📄 PDF'}
                        </Button>
                      )}

                      {m.publicToken && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Spectator QR Code"
                          onClick={() =>
                            setQrMatch({
                              token: m.publicToken!,
                              title: `${m.team1.name} vs ${m.team2.name}`,
                            })
                          }
                          className="text-xs"
                        >
                          📱 QR
                        </Button>
                      )}
                    </div>
                  </div>
                </BentoCardContent>
              </BentoCard>
            );
          })}
        </BentoGrid>
      )}

      {/* QR Modal */}
      {qrMatch && (
        <QrModal
          isOpen={Boolean(qrMatch)}
          onClose={() => setQrMatch(null)}
          publicToken={qrMatch.token}
          matchTitle={qrMatch.title}
        />
      )}

      {/* Create Match Modal */}
      <CreateMatchModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </div>
  );
}
