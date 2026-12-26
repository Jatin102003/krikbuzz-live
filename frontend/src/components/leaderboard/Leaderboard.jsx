import { Award, Medal, RefreshCw, Trophy } from 'lucide-react';
import { sanitizeDisplayText } from '../../utils/sanitize';
import ErrorMessage from '../common/ErrorMessage';
import { ListSkeleton } from '../common/Loading';

function getRankStyle(rank) {
  if (rank === 1) {
    return {
      rowClass: 'border-amber-400/40 bg-amber-500/10',
      badgeClass: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
      Icon: Trophy,
    };
  }
  if (rank === 2) {
    return {
      rowClass: 'border-slate-400/35 bg-slate-400/10',
      badgeClass: 'bg-slate-300/20 text-slate-200 border-slate-300/40',
      Icon: Medal,
    };
  }
  if (rank === 3) {
    return {
      rowClass: 'border-orange-500/35 bg-orange-500/10',
      badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      Icon: Award,
    };
  }
  return {
    rowClass: 'border-[#263449]/70 bg-[#0B1120]/50',
    badgeClass: 'bg-[#151F32] text-[#94A3B8] border-[#263449]',
    Icon: null,
  };
}

export default function Leaderboard({
  entries = [],
  loading = false,
  error = null,
  onRefresh = null,
}) {
  return (
    <section
      aria-labelledby="leaderboard-heading"
      className="rounded-2xl border border-[#263449] bg-[#151F32] p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#263449]/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="leaderboard-heading" className="text-base font-semibold text-[#F8FAFC]">
              Live Leaderboard
            </h2>
            <p className="text-xs text-[#94A3B8]">Top predictors by backend points</p>
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh leaderboard"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#263449] bg-[#0B1120]/70 text-[#94A3B8] transition hover:border-[#38BDF8] hover:text-[#38BDF8] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>

      {error && <ErrorMessage message={error} onRetry={onRefresh} className="mt-4" compact />}

      {loading && entries.length === 0 ? (
        <div className="mt-4">
          <ListSkeleton rows={3} />
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-[#263449] bg-[#0B1120]/40 px-4 py-8 text-center">
          <Trophy className="mx-auto h-7 w-7 text-[#64748B]" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-[#F8FAFC]">No leaderboard entries yet</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Standings will appear once fans submit predictions and overs are scored.
          </p>
        </div>
      ) : (
        <ol className="mt-4 space-y-2 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
          {entries.map((entry, index) => {
            const rank = Number(entry.rank ?? index + 1);
            const name = sanitizeDisplayText(
              entry.name ?? entry.userName ?? entry.playerName ?? entry.user?.name ?? entry.email ?? 'Player'
            );
            const points = Number(entry.points ?? entry.totalPoints ?? entry.score ?? 0);
            const accuracy = entry.accuracy ?? entry.correctPredictions ?? null;
            const totalPredictions = entry.totalPredictions ?? entry.predictionsCount ?? null;
            const style = getRankStyle(rank);
            const RankIcon = style.Icon;

            return (
              <li
                key={String(entry.userId ?? entry.id ?? entry._id ?? `${rank}-${name}`)}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${style.rowClass}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold font-mono ${style.badgeClass}`}
                    aria-label={`Rank ${rank}`}
                  >
                    {RankIcon ? <RankIcon className="h-3.5 w-3.5" aria-hidden="true" /> : rank}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#F8FAFC]">{name}</p>
                    {(accuracy !== null || totalPredictions !== null) && (
                      <p className="text-[11px] text-[#94A3B8]">
                        {totalPredictions !== null ? `${totalPredictions} pred` : ''}
                        {totalPredictions !== null && accuracy !== null ? ' · ' : ''}
                        {accuracy !== null
                          ? typeof accuracy === 'number' && entry.correctPredictions === undefined
                            ? `${accuracy}% acc`
                            : `${accuracy} exact`
                          : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span className="font-mono text-sm font-bold text-[#F8FAFC] tabular-nums">
                    {points}
                  </span>
                  <span className="ml-1 text-[11px] text-[#94A3B8]">pts</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
