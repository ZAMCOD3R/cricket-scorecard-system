'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { AskScorecardResponse } from '@/types/ai';

interface AskYourScorecardProps {
  matchIdOrToken: string;
  isPublic?: boolean;
  className?: string;
}

const DEFAULT_SUGGESTED_QUESTIONS = [
  'Which over changed the momentum of the match?',
  'Who scored the most runs and with what strike rate?',
  'Which bowler took the most wickets?',
  'How many extras were conceded in total?',
  'What were the major turning points in the innings?',
];

export function AskYourScorecard({
  matchIdOrToken,
  isPublic = false,
  className = '',
}: AskYourScorecardProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{ question: string; response: AskScorecardResponse }>
  >([]);

  const handleAsk = async (queryText?: string) => {
    const q = (queryText || question).trim();
    if (!q || loading) return;

    setLoading(true);
    setError(null);

    const endpoint = isPublic
      ? `/public/matches/${matchIdOrToken}/ask`
      : `/ai/matches/${matchIdOrToken}/ask`;

    try {
      const res = await api.post<AskScorecardResponse>(endpoint, { question: q });
      if (res.success) {
        setHistory((prev) => [{ question: q, response: res.data }, ...prev]);
        setQuestion('');
      } else {
        setError(res.error?.message || 'Could not fetch answer from scorecard.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to submit question to scorecard.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden ${className}`}>
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Ask Your Scorecard
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                Grounded Q&A
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Query official match figures, partnerships, critical overs, and turning points.
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Suggested Question Chips */}
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
            Suggested Queries
          </span>
          <div className="flex flex-wrap gap-2">
            {DEFAULT_SUGGESTED_QUESTIONS.map((suggested, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuestion(suggested);
                  void handleAsk(suggested);
                }}
                disabled={loading}
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-blue-950/30 dark:hover:border-blue-800 transition-colors text-left"
              >
                {suggested}
              </button>
            ))}
          </div>
        </div>

        {/* Input Field */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Which partnership was the most productive?"
            disabled={loading}
            className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors flex items-center gap-1.5"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Analyzing...</span>
              </>
            ) : (
              <span>Ask</span>
            )}
          </button>
        </form>

        {/* Error message */}
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={() => void handleAsk()}
              className="font-semibold underline ml-2 hover:text-rose-900 dark:hover:text-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {/* Answer Cards History */}
        {history.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Answers</span>
              <button
                type="button"
                onClick={() => setHistory([])}
                className="hover:text-slate-600 dark:hover:text-slate-200"
              >
                Clear History
              </button>
            </div>

            {history.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2 animate-fadeIn"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1">
                    <span>Q:</span> {item.question}
                  </span>
                  {item.response.isAiGenerated && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      Answer
                    </span>
                  )}

                </div>

                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                  {item.response.answer}
                </p>

                {item.response.citations && item.response.citations.length > 0 && (
                  <div className="text-[11px] text-slate-400 pt-1 flex items-center gap-1">
                    <span>Source:</span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {item.response.citations.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
