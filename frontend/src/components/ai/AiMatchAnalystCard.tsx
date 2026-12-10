'use client';

import React from 'react';
import { MatchSummaryData } from '@/types/ai';

interface AiMatchAnalystCardProps {
  summary: MatchSummaryData | null;
  isLoading?: boolean;
  onRefresh?: () => void;
  className?: string;
}

export function AiMatchAnalystCard({
  summary,
  isLoading = false,
  onRefresh,
  className = '',
}: AiMatchAnalystCardProps) {
  if (isLoading) {
    return (
      <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 animate-pulse ${className}`}>
        <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-1/4 mb-4" />
        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-full mb-2" />
        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded w-5/6 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-28 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
          <div className="h-28 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center ${className}`}>
        <p className="text-sm text-slate-500 dark:text-slate-400">Match analysis unavailable.</p>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="mt-3 px-3.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 rounded-lg hover:bg-blue-100 transition-colors"
          >
            Load Analysis
          </button>
        )}
      </div>
    );
  }

  const isLive = summary.status === 'IN_PROGRESS';
  const isCompleted = summary.status === 'COMPLETED';

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden ${className}`}>
      {/* Header bar */}
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              AI Match Analyst
              {summary.isAiGenerated && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Analytics
                </span>
              )}

            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isLive ? 'Live analytical stream' : isCompleted ? 'Official post-match breakdown' : 'Pre-match assessment'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              isLive
                ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 animate-pulse'
                : isCompleted
                ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {summary.status.replace('_', ' ')}
          </span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Refresh AI Analysis"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Executive Summary */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            Executive Summary
          </h4>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
            {summary.summary}
          </p>
        </div>

        {/* Current Match Situation */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            Current Match Situation
          </h4>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {summary.situation}
          </p>
        </div>

        {/* Batting vs Bowling Performance side-by-side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
          {/* Batting Highlights */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <h5 className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider mb-2">
              Batting Performance
            </h5>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {summary.battingPerformance}
            </p>
          </div>

          {/* Bowling Highlights */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <h5 className="text-xs font-semibold text-rose-700 dark:text-rose-400 uppercase tracking-wider mb-2">
              Bowling Performance
            </h5>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {summary.bowlingPerformance}
            </p>
          </div>
        </div>

        {/* Turning Points List */}
        {summary.turningPoints && summary.turningPoints.length > 0 && (
          <div className="pt-2">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Key Turning Points Identified
            </h4>
            <div className="space-y-2">
              {summary.turningPoints.map((tp, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-start gap-3"
                >
                  <span className="text-xs font-bold w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div>
                    <h6 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {tp.title}
                    </h6>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {tp.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
