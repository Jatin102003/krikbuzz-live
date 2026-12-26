import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deriveScoreboard,
  extractBallSeq,
  formatBallLabel,
  formatOversFromBalls,
  formatRunRate,
  getBallBadge,
  getBallTotalRuns,
  getExtraInfo,
  getTeamInitials,
  mergeBallsBySequence,
  normalizeBallsResponse,
  normalizeLeaderboardResponse,
  normalizeMatchesResponse,
} from '../src/utils/scoreUtils.js';
import { sanitizeDisplayText, sanitizeInputText } from '../src/utils/sanitize.js';

test('mergeBallsBySequence deduplicates, preserves ascending seq order, and tracks maxSeq', () => {
  const existing = [
    { seq: 2, runs: 1 },
    { seq: 1, runs: 4 },
  ];
  const incoming = [
    { seq: 2, runs: 99 }, // duplicate seq must be ignored
    { seq: 4, runs: 6 },
    { seq: 3, runs: 0 },
  ];

  const result = mergeBallsBySequence(existing, incoming);
  assert.equal(result.addedCount, 2);
  assert.equal(result.maxSeq, 4);
  assert.deepEqual(
    result.balls.map((b) => extractBallSeq(b)),
    [1, 2, 3, 4]
  );
  // Existing entry for seq 2 must not be overwritten.
  assert.equal(result.balls.find((b) => b.seq === 2).runs, 1);
});

test('mergeBallsBySequence returns original reference when all balls are duplicates', () => {
  const existing = [{ seq: 1, runs: 2 }];
  const result = mergeBallsBySequence(existing, [{ seq: 1, runs: 2 }]);
  assert.equal(result.addedCount, 0);
  assert.equal(result.maxSeq, 1);
  assert.equal(result.balls, existing);
});

test('extras and legal delivery handling works for wides, no-balls, byes, and leg byes', () => {
  assert.deepEqual(getExtraInfo({ extras: { wides: 1 } }), {
    extraRuns: 1,
    label: 'WD',
    isLegal: false,
  });
  assert.deepEqual(getExtraInfo({ extras: 'no ball' }), {
    extraRuns: 1,
    label: 'NB',
    isLegal: false,
  });
  assert.deepEqual(getExtraInfo({ extras: { legByes: 2 } }), {
    extraRuns: 2,
    label: 'LB',
    isLegal: true,
  });
  assert.equal(getBallTotalRuns({ runs: 1, extras: { noBalls: 1 } }), 2);
  assert.equal(getBallTotalRuns({ runs: 5, includesExtras: true, extras: { wides: 1 } }), 5);
});

test('overs and run rate formatting', () => {
  assert.equal(formatOversFromBalls(0), '0.0');
  assert.equal(formatOversFromBalls(6), '1.0');
  assert.equal(formatOversFromBalls(110), '18.2');
  assert.equal(formatRunRate(156, 110), '8.51');
  assert.equal(formatRunRate(0, 0), '0.00');
});

test('badge classification covers dot, single, double, four, six, wicket, and extras', () => {
  assert.equal(getBallBadge({ runs: 0 }).key, 'dot');
  assert.equal(getBallBadge({ runs: 1 }).key, 'single');
  assert.equal(getBallBadge({ runs: 2 }).key, 'double');
  assert.equal(getBallBadge({ runs: 4 }).key, 'four');
  assert.equal(getBallBadge({ runs: 6 }).key, 'six');
  assert.equal(getBallBadge({ runs: 0, wicket: true }).key, 'wicket');
  assert.equal(getBallBadge({ runs: 0, extras: { wides: 1 } }).text, 'WD');
});

test('deriveScoreboard uses only provided backend data and never invents scores', () => {
  const empty = deriveScoreboard(null, []);
  assert.equal(empty.score, null);
  assert.equal(empty.wickets, null);
  assert.equal(empty.overs, null);
  assert.equal(empty.runRate, null);

  const match = {
    teamA: 'Mumbai Indians',
    teamB: 'Chennai Super Kings',
    totalOvers: 20,
    target: 180,
    currentInnings: 2,
  };
  const balls = [
    { seq: 1, innings: 2, over: 1, ball: 1, runs: 4 },
    { seq: 2, innings: 2, over: 1, ball: 2, runs: 6 },
    { seq: 3, innings: 2, over: 1, ball: 3, runs: 0, extras: { wides: 1 } },
    { seq: 4, innings: 2, over: 1, ball: 4, runs: 0, wicket: true },
  ];
  const board = deriveScoreboard(match, balls);
  assert.equal(board.score, 11);
  assert.equal(board.wickets, 1);
  assert.equal(board.overs, '0.3');
  assert.equal(board.runRate, '22.00');
  assert.equal(board.battingTeam, 'Chennai Super Kings');
  assert.equal(board.bowlingTeam, 'Mumbai Indians');
  assert.equal(board.runsNeeded, 169);
  assert.equal(board.ballsRemaining, 117);
  assert.equal(board.lastOverRuns, 11);
  assert.equal(board.currentOver, 1);
  assert.equal(board.overStartedBalls, 4);
});

test('helpers handle team initials, ball labels, sanitization, and API envelopes', () => {
  assert.equal(getTeamInitials('Royal Challengers'), 'RC');
  assert.equal(getTeamInitials('India'), 'IND');
  assert.equal(formatBallLabel({ over: 18, ball: 2 }), '18.2');
  assert.equal(formatBallLabel({ seq: 7 }), '#7');
  assert.equal(sanitizeDisplayText('  Great\u0000 shot!  '), 'Great shot!');
  assert.equal(sanitizeInputText('hello\u0007 world', 5), 'hello');
  assert.equal(normalizeMatchesResponse({ matches: [{ id: 'demo' }] }).length, 1);
  assert.equal(normalizeBallsResponse({ deliveries: [{ seq: 1 }] }).length, 1);
  assert.equal(normalizeLeaderboardResponse({ rankings: [{ rank: 1 }] }).length, 1);
});
