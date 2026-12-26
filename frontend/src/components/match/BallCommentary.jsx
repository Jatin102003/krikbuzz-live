import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDownUp, MessageSquareText, Sparkles } from 'lucide-react';
import {
  extractBallSeq,
  formatBallLabel,
  getBallBadge,
  getBallTotalRuns,
  getExtraInfo,
  isWicketBall,
} from '../../utils/scoreUtils';
import { sanitizeDisplayText } from '../../utils/sanitize';
import ErrorMessage from '../common/ErrorMessage';
import { ListSkeleton } from '../common/Loading';

function getPlayerLabel(ball) {
  const batsman =
    ball?.batsman?.name ?? ball?.batsman ?? ball?.batter?.name ?? ball?.batter ?? null;
  const bowler = ball?.bowler?.name ?? ball?.bowler ?? null;

  if (bowler && batsman) return `${bowler} to ${batsman}`;
  if (batsman) return `Batsman: ${batsman}`;
  if (bowler) return `Bowler: ${bowler}`;
  return null;
}

function getWicketDetails(ball) {
  if (!isWicketBall(ball)) return null;
  if (typeof ball.wicket === 'string') return sanitizeDisplayText(ball.wicket);
  if (typeof ball.dismissal === 'string') return sanitizeDisplayText(ball.dismissal);
  if (ball.wicket && typeof ball.wicket === 'object') {
    const kind = ball.wicket.kind ?? ball.wicket.type ?? ball.wicket.description ?? 'Wicket';
    const player = ball.wicket.playerOut ?? ball.wicket.batsman ?? '';
    return sanitizeDisplayText(player ? `${kind} (${player})` : kind);
  }
  return 'Wicket fallen';
}

export default function BallCommentary({ balls, loading = false, error = null, onRetry = null }) {
  const [newestFirst, setNewestFirst] = useState(true);

  const orderedBalls = useMemo(() => {
    if (!Array.isArray(balls)) return [];
    return newestFirst ? [...balls].reverse() : balls;
  }, [balls, newestFirst]);

  return (
    <section
      aria-labelledby="commentary-heading"
      className="rounded-2xl border border-[#263449] bg-[#151F32] p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#263449]/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="commentary-heading" className="text-base font-semibold text-[#F8FAFC]">
              Ball-by-Ball Commentary
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {balls.length > 0
                ? `${balls.length} deliver${balls.length === 1 ? 'y' : 'ies'} received in sequence order`
                : 'Live updates and AI commentary appear here'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setNewestFirst((prev) => !prev)}
          aria-label={`Sort commentary ${newestFirst ? 'oldest first' : 'newest first'}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#263449] bg-[#0B1120]/70 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] transition hover:border-[#38BDF8] hover:text-[#F8FAFC]"
        >
          <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </button>
      </div>

      {error && <ErrorMessage message={error} onRetry={onRetry} className="mt-4" compact />}

      {loading && balls.length === 0 ? (
        <div className="mt-4">
          <ListSkeleton rows={4} />
        </div>
      ) : orderedBalls.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#263449] bg-[#0B1120]/40 px-4 py-10 text-center">
          <MessageSquareText className="h-8 w-8 text-[#64748B]" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-[#F8FAFC]">No commentary yet</p>
          <p className="mt-1 max-w-sm text-xs text-[#94A3B8]">
            Ball-by-ball updates will appear automatically as soon as deliveries are bowled and streamed by the backend.
          </p>
        </div>
      ) : (
        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          className="mt-4 max-h-[480px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin"
        >
          <AnimatePresence initial={false}>
            {orderedBalls.map((ball) => {
              const seq = extractBallSeq(ball);
              const badge = getBallBadge(ball);
              const overLabel = formatBallLabel(ball);
              const totalRuns = getBallTotalRuns(ball);
              const { label: extraLabel, extraRuns } = getExtraInfo(ball);
              const playerLabel = getPlayerLabel(ball);
              const wicketText = getWicketDetails(ball);
              const commentaryText = sanitizeDisplayText(
                ball.aiCommentary ?? ball.commentary ?? ball.description ?? ball.text ?? ''
              );
              const hasAiTag = Boolean(ball.aiCommentary || ball.isAiCommentary);

              return (
                <motion.article
                  key={`ball-${seq ?? overLabel}`}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex gap-3 rounded-xl border border-[#263449]/80 bg-[#0B1120]/60 p-3.5 transition hover:border-[#334155]"
                >
                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <span className="font-mono text-xs font-semibold text-[#94A3B8] tabular-nums">
                      {overLabel}
                    </span>
                    <span
                      title={badge.label}
                      aria-label={badge.label}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold ${badge.className}`}
                    >
                      {badge.text}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {playerLabel && (
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {playerLabel}
                          </span>
                        )}
                        <span className="rounded-md border border-[#263449] bg-[#151F32] px-1.5 py-0.5 text-[11px] font-medium text-[#CBD5E1] font-mono tabular-nums">
                          {totalRuns} run{totalRuns === 1 ? '' : 's'}
                        </span>
                        {extraLabel && (
                          <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                            {extraLabel}
                            {extraRuns > 0 ? ` (+${extraRuns})` : ''}
                          </span>
                        )}
                        {hasAiTag && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#22C55E]/30 bg-[#22C55E]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#4ADE80]">
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            AI
                          </span>
                        )}
                      </div>

                      {seq !== null && (
                        <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          seq #{seq}
                        </span>
                      )}
                    </div>

                    {wicketText && (
                      <p className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-300">
                        OUT · {wicketText}
                      </p>
                    )}

                    {commentaryText ? (
                      <p className="text-sm leading-relaxed text-[#CBD5E1] break-words">
                        {commentaryText}
                      </p>
                    ) : (
                      <p className="text-xs italic text-[#64748B]">
                        {badge.label} recorded
                      </p>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
