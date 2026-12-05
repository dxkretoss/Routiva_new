import React from 'react';
import { ArrowRight, PauseCircle, PlayCircle, X } from 'lucide-react';

export default function CommuteStatusConfirmModal({
  commute,
  loading = false,
  onCancel,
  onConfirm,
}) {
  if (!commute) return null;

  const isCurrentlyActive = commute.status === 'active';
  const nextStatus = isCurrentlyActive ? 'paused' : 'active';
  const isPausing = nextStatus === 'paused';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        className="bg-card border border-border rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              isPausing
                ? 'bg-amber-50 border-amber-200 text-amber-600'
                : 'bg-emerald-50 border-emerald-200 text-emerald-600'
            }`}
          >
            {isPausing ? (
              <PauseCircle className="w-5 h-5" />
            ) : (
              <PlayCircle className="w-5 h-5" />
            )}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground transition-all disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-foreground">
            {isPausing ? 'Deactivate (Pause) this commute?' : 'Activate this commute?'}
          </h3>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground bg-secondary/70 border border-border px-2.5 py-1 rounded-lg">
            <span>{commute.start_location}</span>
            <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{commute.destination_location}</span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground pt-1">
            {isPausing
              ? 'Pausing this corridor will stop showing it in live route matching until you activate it again. Your stops and schedule remain saved.'
              : 'Activating this corridor will immediately include it in daily matching so compatible co-commuters can discover and connect with you.'}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground transition-all disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm?.(nextStatus)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-60 ${
              isPausing
                ? 'bg-amber-600 hover:bg-amber-700 border border-amber-600'
                : 'bg-emerald-600 hover:bg-emerald-700 border border-emerald-600'
            }`}
          >
            {isPausing ? (
              <PauseCircle className="w-3.5 h-3.5" />
            ) : (
              <PlayCircle className="w-3.5 h-3.5" />
            )}
            <span>
              {loading
                ? 'Updating...'
                : isPausing
                ? 'Yes, Deactivate'
                : 'Yes, Activate'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
