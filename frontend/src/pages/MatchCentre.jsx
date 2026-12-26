import { useMemo, useState } from 'react';
import { RefreshCw, Tv } from 'lucide-react';
import AskMatch from '../components/ai/AskMatch';
import FanChat from '../components/chat/FanChat';
import ErrorMessage from '../components/common/ErrorMessage';
import Navbar from '../components/common/Navbar';
import Leaderboard from '../components/leaderboard/Leaderboard';
import AdminControls from '../components/match/AdminControls';
import BallCommentary from '../components/match/BallCommentary';
import MatchScoreboard from '../components/match/MatchScoreboard';
import PredictionPanel from '../components/prediction/PredictionPanel';
import { useLiveMatch } from '../hooks/useLiveMatch';
import { extractMatchId } from '../utils/scoreUtils';

const DEFAULT_MATCH_ID = 'demo';

export default function MatchCentre() {
  const [selectedMatchId, setSelectedMatchId] = useState(DEFAULT_MATCH_ID);

  const {
    matches,
    matchesLoading,
    matchesError,
    refreshMatches,
    scoreboard,
    balls,
    ballsLoading,
    ballsError,
    lastSeq,
    refreshBalls,
    leaderboard,
    leaderboardLoading,
    leaderboardError,
    refreshLeaderboard,
    chatMessages,
    appendChatMessage,
    predictionUpdates,
    wsStatus,
    wsDetail,
    lastUpdatedAt,
    reconnectSocket,
  } = useLiveMatch(selectedMatchId);

  const matchOptions = useMemo(() => {
    const options = [];
    const seen = new Set();

    for (const m of matches) {
      const id = extractMatchId(m);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const label =
        m.title ??
        m.name ??
        (m.teamA && m.teamB
          ? `${m.teamA?.name ?? m.teamA} vs ${m.teamB?.name ?? m.teamB}`
          : id);
      options.push({ id, label, status: m.status ?? null });
    }

    // Ensure the required default demo match ID is always selectable.
    if (!seen.has(DEFAULT_MATCH_ID)) {
      options.unshift({ id: DEFAULT_MATCH_ID, label: 'Demo Match (demo)', status: null });
    }
    return options;
  }, [matches]);

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC]">
      <Navbar
        wsStatus={wsStatus}
        lastSeq={lastSeq}
        wsDetail={wsDetail}
        onReconnect={reconnectSocket}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 space-y-5">
        {/* Match Selector Bar */}
        <section
          aria-label="Match selector"
          className="flex flex-col gap-3 rounded-2xl border border-[#263449] bg-[#151F32] p-3.5 sm:flex-row sm:items-center sm:justify-between shadow-card"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-thin">
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#94A3B8] mr-1">
              <Tv className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              Matches
            </span>
            {matchOptions.map((item) => {
              const isSelected = item.id === selectedMatchId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedMatchId(item.id)}
                  aria-pressed={isSelected}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#4ADE80]'
                      : 'border-[#263449] bg-[#0B1120]/60 text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F8FAFC]'
                  }`}
                >
                  {item.status && String(item.status).toLowerCase() === 'live' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  )}
                  <span className="max-w-[200px] truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={refreshMatches}
            disabled={matchesLoading}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#263449] bg-[#0B1120]/70 px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition hover:border-[#38BDF8] hover:text-[#F8FAFC] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${matchesLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Matches
          </button>
        </section>

        {matchesError && (
          <ErrorMessage
            title="Could not load match list"
            message={matchesError}
            onRetry={refreshMatches}
          />
        )}

        {!matchesLoading && !matchesError && matches.length === 0 && (
          <div className="rounded-xl border border-[#263449] bg-[#151F32]/70 px-4 py-2.5 text-xs text-[#94A3B8]">
            No matches were returned by <span className="font-mono text-[#CBD5E1]">GET /api/matches</span> yet.
            Listening directly on default match ID <span className="font-mono text-[#4ADE80]">demo</span>.
          </div>
        )}

        {/* Admin Controls (visible only to authenticated admins; backend enforces authorization) */}
        <AdminControls
          matchId={selectedMatchId}
          onSimulated={() => {
            refreshBalls().catch(() => {});
            refreshLeaderboard();
          }}
        />

        {/* Responsive Dashboard Grid: Main (Scoreboard, Commentary, Prediction) + Side (Leaderboard, Chat, AI Q&A) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="space-y-5 lg:col-span-8 min-w-0">
            <MatchScoreboard
              matchId={selectedMatchId}
              scoreboard={scoreboard}
              wsStatus={wsStatus}
              loading={matchesLoading || ballsLoading}
              lastUpdatedAt={lastUpdatedAt}
            />

            <BallCommentary
              balls={balls}
              loading={ballsLoading}
              error={ballsError}
              onRetry={refreshBalls}
            />

            <PredictionPanel
              matchId={selectedMatchId}
              scoreboard={scoreboard}
              predictionUpdates={predictionUpdates}
              onPredictionSubmitted={() => {
                refreshLeaderboard();
              }}
            />
          </div>

          <aside className="space-y-5 lg:col-span-4 min-w-0">
            <Leaderboard
              entries={leaderboard}
              loading={leaderboardLoading}
              error={leaderboardError}
              onRefresh={refreshLeaderboard}
            />

            <FanChat
              matchId={selectedMatchId}
              messages={chatMessages}
              onMessageAccepted={appendChatMessage}
            />

            <AskMatch matchId={selectedMatchId} />
          </aside>
        </div>
      </main>
    </div>
  );
}
