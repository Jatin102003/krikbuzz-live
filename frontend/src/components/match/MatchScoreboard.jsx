import { motion } from 'framer-motion';
import { Activity, Clock, MapPin, Target, Trophy } from 'lucide-react';
import { useState } from 'react';
import { getTeamInitials } from '../../utils/scoreUtils';
import { ScoreboardSkeleton } from '../common/Loading';

function TeamBadge({ name, logo, isBatting = false }) {
  const [imageError, setImageError] = useState(false);
  const initials = getTeamInitials(name);

  if (logo && !imageError) {
    return (
      <img
        src={logo}
        alt={`${name || 'Team'} logo`}
        onError={() => setImageError(true)}
        className={`h-11 w-11 rounded-xl object-cover border ${
          isBatting ? 'border-[#22C55E]/50' : 'border-[#263449]'
        }`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-sm font-bold tracking-wide ${
        isBatting
          ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#4ADE80]'
          : 'border-[#263449] bg-[#1B2740] text-[#94A3B8]'
      }`}
    >
      {initials}
    </div>
  );
}

export default function MatchScoreboard({
  matchId,
  scoreboard,
  wsStatus,
  loading = false,
  lastUpdatedAt = null,
}) {
  if (loading && scoreboard.score === null && !scoreboard.teamA) {
    return <ScoreboardSkeleton />;
  }

  const battingName = scoreboard.battingTeam || scoreboard.teamA || `Match: ${matchId}`;
  const bowlingName =
    scoreboard.bowlingTeam ||
    (scoreboard.teamB && scoreboard.teamB !== battingName ? scoreboard.teamB : null);

  const battingLogo =
    battingName === scoreboard.teamB ? scoreboard.teamBLogo : scoreboard.teamALogo;
  const bowlingLogo =
    bowlingName === scoreboard.teamA ? scoreboard.teamALogo : scoreboard.teamBLogo;

  const isLive =
    wsStatus === 'connected' ||
    String(scoreboard.status || '').toLowerCase() === 'live' ||
    String(scoreboard.status || '').toLowerCase() === 'in_progress';

  const hasScore = scoreboard.score !== null;
  const scoreDisplay = hasScore
    ? `${scoreboard.score}/${scoreboard.wickets ?? 0}`
    : '—/—';

  const updatedLabel = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <section
      aria-labelledby="scoreboard-heading"
      className="relative overflow-hidden rounded-2xl border border-[#263449] bg-[#151F32] p-5 sm:p-6 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#263449]/80">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
              isLive
                ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]'
                : 'border-[#263449] bg-[#1B2740] text-[#94A3B8]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isLive ? 'bg-[#EF4444] animate-pulse' : 'bg-[#64748B]'}`}
              aria-hidden="true"
            />
            {scoreboard.status || (isLive ? 'Live' : 'Match Centre')}
          </span>

          {scoreboard.currentInnings !== null && (
            <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#7DD3FC]">
              Innings {scoreboard.currentInnings}
            </span>
          )}

          <span className="rounded-full border border-[#263449] bg-[#0B1120]/60 px-2.5 py-0.5 text-[11px] font-mono text-[#94A3B8]">
            ID: {matchId}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
          {scoreboard.venue && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              {scoreboard.venue}
            </span>
          )}
          {updatedLabel && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              {updatedLabel}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center gap-3">
            <TeamBadge name={battingName} logo={battingLogo} isBatting />
            <div className="min-w-0">
              <h1
                id="scoreboard-heading"
                className="truncate text-lg sm:text-xl font-bold text-[#F8FAFC]"
              >
                {battingName}
              </h1>
              {bowlingName && (
                <p className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <span>vs</span>
                  <span className="truncate font-medium text-[#CBD5E1]">{bowlingName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <motion.div
              key={scoreDisplay}
              initial={{ opacity: 0.65, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              aria-live="polite"
              className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#F8FAFC] font-mono tabular-nums"
            >
              {scoreDisplay}
            </motion.div>

            <div className="text-sm sm:text-base font-medium text-[#94A3B8] font-mono tabular-nums">
              {scoreboard.overs !== null ? `${scoreboard.overs} Overs` : 'Awaiting deliveries'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
          <div className="rounded-xl border border-[#263449] bg-[#0B1120]/70 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
              <Activity className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
              Run Rate
            </div>
            <p className="mt-1 text-lg font-bold text-[#F8FAFC] font-mono tabular-nums">
              {scoreboard.runRate ?? '—'}
            </p>
          </div>

          <div className="rounded-xl border border-[#263449] bg-[#0B1120]/70 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
              <Trophy className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              Last Over
            </div>
            <p className="mt-1 text-lg font-bold text-[#F8FAFC] font-mono tabular-nums">
              {scoreboard.lastOverRuns !== null ? `${scoreboard.lastOverRuns} runs` : '—'}
            </p>
          </div>

          {scoreboard.target !== null && (
            <div className="rounded-xl border border-[#263449] bg-[#0B1120]/70 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
                <Target className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Target
              </div>
              <p className="mt-1 text-lg font-bold text-[#F8FAFC] font-mono tabular-nums">
                {scoreboard.target}
              </p>
            </div>
          )}

          {scoreboard.requiredRunRate !== null && (
            <div className="rounded-xl border border-[#263449] bg-[#0B1120]/70 px-3.5 py-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
                Req. Rate
              </div>
              <p className="mt-1 text-lg font-bold text-[#38BDF8] font-mono tabular-nums">
                {scoreboard.requiredRunRate}
              </p>
            </div>
          )}
        </div>
      </div>

      {scoreboard.target !== null &&
        scoreboard.runsNeeded !== null &&
        scoreboard.ballsRemaining !== null && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#7DD3FC]">
            <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {scoreboard.runsNeeded === 0
                ? 'Target reached.'
                : `${battingName} needs ${scoreboard.runsNeeded} run${
                    scoreboard.runsNeeded === 1 ? '' : 's'
                  } in ${scoreboard.ballsRemaining} ball${
                    scoreboard.ballsRemaining === 1 ? '' : 's'
                  }.`}
            </span>
          </div>
        )}

      {bowlingName && (
        <div className="mt-4 flex items-center gap-2.5 pt-3 border-t border-[#263449]/60 text-xs text-[#94A3B8]">
          <TeamBadge name={bowlingName} logo={bowlingLogo} />
          <div>
            <span className="font-medium text-[#CBD5E1]">{bowlingName}</span>
            <span className="ml-2 text-[#64748B]">Bowling / Fielding</span>
          </div>
        </div>
      )}
    </section>
  );
}
