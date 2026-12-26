import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Lock, Target, TrendingUp } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { submitPrediction } from '../../services/matchService';
import ErrorMessage from '../common/ErrorMessage';

const PREDICTION_BUCKETS = [
  { value: '0-5', label: '0–5 runs', hint: 'Tight bowling over' },
  { value: '6-10', label: '6–10 runs', hint: 'Balanced scoring' },
  { value: '11+', label: '11+ runs', hint: 'Big hitting over' },
];

export default function PredictionPanel({
  matchId,
  scoreboard,
  predictionUpdates = {},
  onPredictionSubmitted = null,
}) {
  const innings = scoreboard.currentInnings ?? 1;
  const currentOver = scoreboard.currentOver ?? 1;
  const overInProgress = (scoreboard.overStartedBalls ?? 0) > 0;
  // Predict the upcoming over: if the current over has already started, lock it and target the next over.
  const targetOver = overInProgress ? currentOver + 1 : currentOver;
  const totalOvers = scoreboard.totalOvers;
  const matchOversCompleted = Boolean(totalOvers && targetOver > totalOvers);

  const [selectedBucket, setSelectedBucket] = useState(null);
  const [submittedByOver, setSubmittedByOver] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Reset prediction history when switching matches.
  useEffect(() => {
    setSubmittedByOver({});
    setSelectedBucket(null);
    setFeedback(null);
    setErrorMsg(null);
  }, [matchId]);

  const currentKey = `${innings}-${targetOver}`;
  const submittedEntry = submittedByOver[currentKey] || null;
  const isLockedForTarget = Boolean(submittedEntry) || matchOversCompleted;

  const historyEntries = useMemo(() => {
    const merged = new Map();
    for (const [key, entry] of Object.entries(submittedByOver)) {
      const update = predictionUpdates[key];
      merged.set(key, update ? { ...entry, ...update } : entry);
    }
    for (const [key, update] of Object.entries(predictionUpdates)) {
      if (!merged.has(key)) {
        merged.set(key, update);
      }
    }
    return Array.from(merged.entries())
      .map(([key, value]) => ({ key, ...value }))
      .sort((a, b) => (b.innings - a.innings) || (b.over - a.over));
  }, [submittedByOver, predictionUpdates]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBucket || isLockedForTarget || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const response = await submitPrediction(matchId, {
        innings,
        over: targetOver,
        bucket: selectedBucket,
      });

      const savedRecord = {
        innings,
        over: targetOver,
        bucket: selectedBucket,
        status: response?.status ?? 'pending',
        points: response?.points ?? response?.prediction?.points ?? null,
        actualRuns: response?.actualRuns ?? response?.prediction?.actualRuns ?? null,
        result: response?.result ?? response?.prediction?.result ?? null,
        submittedAt: new Date().toISOString(),
      };

      setSubmittedByOver((prev) => ({
        ...prev,
        [currentKey]: savedRecord,
      }));
      setFeedback(
        response?.message ||
          `Prediction locked for Innings ${innings}, Over ${targetOver}: ${selectedBucket} runs.`
      );
      if (typeof onPredictionSubmitted === 'function') {
        onPredictionSubmitted(response);
      }
    } catch (err) {
      const msg = extractApiError(
        err,
        'Unable to submit prediction. The over may have started or you may have already predicted.'
      );
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="prediction-heading"
      className="rounded-2xl border border-[#263449] bg-[#151F32] p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#263449]/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="prediction-heading" className="text-base font-semibold text-[#F8FAFC]">
              Over Run Prediction
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Predict total runs for the upcoming over (1 prediction per over)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-1 text-xs font-semibold text-[#7DD3FC] font-mono tabular-nums">
            Inn {innings} · Over {targetOver}
          </span>
        </div>
      </div>

      {overInProgress && !matchOversCompleted && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Over {currentOver} is already in progress and locked. Submit your prediction for upcoming Over {targetOver}.
          </span>
        </div>
      )}

      {matchOversCompleted && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#263449] bg-[#0B1120]/60 px-3 py-2 text-xs text-[#94A3B8]">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>All overs for this innings are complete. Predictions are closed.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4">
        <fieldset disabled={isLockedForTarget || isSubmitting}>
          <legend className="sr-only">
            Choose predicted total runs for innings {innings}, over {targetOver}
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PREDICTION_BUCKETS.map((option) => {
              const isActive =
                (submittedEntry ? submittedEntry.bucket : selectedBucket) === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setSelectedBucket(option.value);
                    setErrorMsg(null);
                  }}
                  aria-pressed={isActive}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-65 ${
                    isActive
                      ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#F8FAFC] shadow-glow'
                      : 'border-[#263449] bg-[#0B1120]/60 text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:bg-[#1B2740]/60'
                  }`}
                >
                  <span className="text-sm font-bold">{option.label}</span>
                  <span className="mt-0.5 text-[11px] text-[#94A3B8]">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
              Exact: <strong className="text-[#F8FAFC]">10 pts</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" aria-hidden="true" />
              Adjacent: <strong className="text-[#F8FAFC]">3 pts</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#64748B]" aria-hidden="true" />
              Miss: <strong className="text-[#F8FAFC]">0 pts</strong>
            </span>
          </div>

          <button
            type="submit"
            disabled={!selectedBucket || isLockedForTarget || isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-semibold text-[#0B1120] transition hover:bg-[#16A34A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : submittedEntry ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Locked ({submittedEntry.bucket})
              </>
            ) : (
              'Submit Prediction'
            )}
          </button>
        </div>
      </form>

      {feedback && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-2 text-xs text-[#4ADE80]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && <ErrorMessage message={errorMsg} compact className="mt-3" />}

      <div className="mt-5 pt-4 border-t border-[#263449]/70">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
          <TrendingUp className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
          Your Predictions This Session
        </div>

        {historyEntries.length === 0 ? (
          <p className="mt-2 text-xs text-[#64748B]">
            No prediction history yet. Submit a prediction for Over {targetOver} to get started.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {historyEntries.map((entry) => {
              const hasPoints = entry.points !== null && entry.points !== undefined;
              return (
                <li
                  key={entry.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263449]/70 bg-[#0B1120]/50 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#CBD5E1]">
                      Inn {entry.innings} · Ov {entry.over}
                    </span>
                    <span className="rounded-md bg-[#151F32] border border-[#263449] px-2 py-0.5 font-medium text-[#F8FAFC]">
                      {entry.bucket} runs
                    </span>
                    {entry.actualRuns !== null && entry.actualRuns !== undefined && (
                      <span className="text-[#94A3B8]">Actual: {entry.actualRuns}</span>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      hasPoints
                        ? Number(entry.points) >= 10
                          ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                          : Number(entry.points) > 0
                          ? 'bg-[#38BDF8]/15 text-[#7DD3FC]'
                          : 'bg-slate-700/50 text-slate-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {hasPoints ? `${entry.points} pts` : entry.result || 'Awaiting over result'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
