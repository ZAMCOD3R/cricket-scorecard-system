'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { BallEventItem } from './over-timeline';

interface EditBallModalProps {
  isOpen: boolean;
  onClose: () => void;
  ballEvents: BallEventItem[];
  onConfirmEdit: (ballId: string, patch: { runsBatter?: number; runsExtra?: number; deliveryType?: string; extraType?: string | null; isWicket?: boolean }) => void;
  isLoading?: boolean;
}

export const EditBallModal: React.FC<EditBallModalProps> = ({
  isOpen,
  onClose,
  ballEvents,
  onConfirmEdit,
  isLoading,
}) => {
  const [selectedSequence, setSelectedSequence] = useState<number | null>(
    ballEvents.length > 0 ? ballEvents[ballEvents.length - 1].sequenceNumber : null
  );
  const [runsBatter, setRunsBatter] = useState<number>(0);
  const [deliveryType, setDeliveryType] = useState<string>('LEGAL');
  const [extraType, setExtraType] = useState<string>('NONE');
  const [isWicket, setIsWicket] = useState<boolean>(false);

  if (!isOpen) return null;

  const selectedBall = ballEvents.find((b) => b.sequenceNumber === selectedSequence);

  const handleSelectBall = (seq: number) => {
    setSelectedSequence(seq);
    const b = ballEvents.find((item) => item.sequenceNumber === seq);
    if (b) {
      setRunsBatter(b.runsBatter);
      setDeliveryType(b.deliveryType);
      setExtraType(b.extraType || 'NONE');
      setIsWicket(b.isWicket);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSequence) return;
    onConfirmEdit(String(selectedSequence), {
      runsBatter,
      deliveryType,
      extraType: extraType === 'NONE' ? null : extraType,
      isWicket,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/40 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-md sm:max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-8 duration-200 max-h-[90vh] overflow-y-auto mt-2 sm:mt-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>Edit Delivery History</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {ballEvents.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">No deliveries to edit.</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            {/* Ball Selector */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Select Ball to Edit:
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
                {ballEvents.map((b) => (
                  <button
                    key={b.sequenceNumber}
                    type="button"
                    onClick={() => handleSelectBall(b.sequenceNumber)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                      selectedSequence === b.sequenceNumber
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    #{b.sequenceNumber}
                  </button>
                ))}
              </div>
            </div>

            {selectedBall && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 bg-slate-50/50 dark:bg-slate-800/20">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Editing Ball #{selectedBall.sequenceNumber}
                </p>

                {/* Runs Batter */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Runs Scored off Bat:</label>
                  <div className="flex gap-2">
                    {[0, 1, 2, 3, 4, 6].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRunsBatter(r)}
                        className={`w-9 h-9 rounded-lg font-bold text-xs transition ${
                          runsBatter === r
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Delivery Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Delivery Type:</label>
                  <div className="flex gap-2">
                    {(['LEGAL', 'WIDE', 'NO_BALL'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setDeliveryType(type)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          deliveryType === type
                            ? 'bg-amber-500 text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Wicket */}
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="isWicketCheck"
                    checked={isWicket}
                    onChange={(e) => setIsWicket(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <label htmlFor="isWicketCheck" className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    Delivery resulted in a Wicket
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isLoading} disabled={!selectedSequence}>
                Apply & Recalculate
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
