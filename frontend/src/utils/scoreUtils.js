/**
 * Utilities for normalizing backend match payloads, deduplicating
 * sequence-ordered deliveries, and deriving display formatting.
 *
 * IMPORTANT: No scores or statistics are invented here. Every value
 * comes strictly from backend match data and received ball events.
 */

export function getTeamInitials(name) {
  if (!name || typeof name !== 'string') return 'TM';
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .slice(0, 3)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export function extractMatchId(match) {
  if (!match || typeof match !== 'object') return '';
  return String(match.id ?? match.matchId ?? match._id ?? '');
}

export function extractBallSeq(ball) {
  if (!ball || typeof ball !== 'object') return null;
  const raw = ball.seq ?? ball.sequence;
  const seq = Number(raw);
  return Number.isFinite(seq) && seq >= 0 ? seq : null;
}

export function getExtraInfo(ball) {
  if (!ball || typeof ball !== 'object') return { extraRuns: 0, label: null, isLegal: true };

  const rawExtras = ball.extras;
  let extraRuns = 0;
  let label = null;
  let isLegal = true;

  const extraType = String(ball.extraType ?? ball.extrasType ?? '').toLowerCase();

  if (typeof rawExtras === 'number' && Number.isFinite(rawExtras)) {
    extraRuns = rawExtras;
  } else if (typeof rawExtras === 'string') {
    const lower = rawExtras.toLowerCase();
    if (lower.includes('wide') || lower === 'wd') {
      label = 'WD';
      isLegal = false;
      extraRuns = 1;
    } else if (lower.includes('no ball') || lower.includes('noball') || lower === 'nb') {
      label = 'NB';
      isLegal = false;
      extraRuns = 1;
    } else if (lower.includes('leg bye') || lower === 'lb') {
      label = 'LB';
    } else if (lower.includes('bye') || lower === 'b') {
      label = 'B';
    } else {
      const parsed = Number(rawExtras);
      if (Number.isFinite(parsed)) extraRuns = parsed;
    }
  } else if (rawExtras && typeof rawExtras === 'object') {
    const wides = Number(rawExtras.wides ?? rawExtras.wide ?? rawExtras.wd ?? 0) || 0;
    const noBalls = Number(rawExtras.noBalls ?? rawExtras.noBall ?? rawExtras.noball ?? rawExtras.nb ?? 0) || 0;
    const legByes = Number(rawExtras.legByes ?? rawExtras.legBye ?? rawExtras.lb ?? 0) || 0;
    const byes = Number(rawExtras.byes ?? rawExtras.bye ?? rawExtras.b ?? 0) || 0;
    const total = Number(rawExtras.total ?? rawExtras.runs ?? wides + noBalls + legByes + byes) || 0;

    extraRuns = total;
    if (wides > 0) {
      label = 'WD';
      isLegal = false;
    } else if (noBalls > 0) {
      label = 'NB';
      isLegal = false;
    } else if (legByes > 0) {
      label = 'LB';
    } else if (byes > 0) {
      label = 'B';
    }
  }

  if (!label && extraType) {
    if (extraType.includes('wide') || extraType === 'wd') {
      label = 'WD';
      isLegal = false;
    } else if (extraType.includes('no') || extraType === 'nb') {
      label = 'NB';
      isLegal = false;
    } else if (extraType.includes('leg') || extraType === 'lb') {
      label = 'LB';
    } else if (extraType.includes('bye') || extraType === 'b') {
      label = 'B';
    }
  }

  if (ball.isWide === true) {
    label = 'WD';
    isLegal = false;
  } else if (ball.isNoBall === true) {
    label = 'NB';
    isLegal = false;
  } else if (ball.isLegal === false) {
    isLegal = false;
  }

  return { extraRuns, label, isLegal };
}

export function getBallTotalRuns(ball) {
  if (!ball || typeof ball !== 'object') return 0;
  if (typeof ball.totalRuns === 'number' && Number.isFinite(ball.totalRuns)) {
    return ball.totalRuns;
  }
  const batRuns =
    typeof ball.runs === 'number' && Number.isFinite(ball.runs)
      ? ball.runs
      : typeof ball.runsScored === 'number' && Number.isFinite(ball.runsScored)
      ? ball.runsScored
      : typeof ball.runsOffBat === 'number' && Number.isFinite(ball.runsOffBat)
      ? ball.runsOffBat
      : 0;

  // If extras is already folded into `runs`, backends may set `includesExtras` or `extrasIncluded`.
  if (ball.includesExtras || ball.extrasIncluded) {
    return batRuns;
  }
  const { extraRuns } = getExtraInfo(ball);
  return batRuns + extraRuns;
}

export function isWicketBall(ball) {
  if (!ball || typeof ball !== 'object') return false;
  return Boolean(ball.wicket || ball.isWicket || ball.dismissal);
}

export function getBallBadge(ball) {
  const { label: extraLabel, extraRuns } = getExtraInfo(ball);
  const totalRuns = getBallTotalRuns(ball);
  const batRuns =
    typeof ball?.runs === 'number' && Number.isFinite(ball.runs)
      ? ball.runs
      : typeof ball?.runsOffBat === 'number' && Number.isFinite(ball.runsOffBat)
      ? ball.runsOffBat
      : totalRuns;

  if (isWicketBall(ball)) {
    return {
      key: 'wicket',
      text: 'W',
      label: 'Wicket',
      className: 'bg-red-500/20 text-red-400 border-red-500/40',
    };
  }
  if (extraLabel) {
    const suffix = extraRuns > 0 ? `+${extraRuns}` : '';
    return {
      key: 'extra',
      text: extraLabel,
      label: `${extraLabel}${suffix}`,
      className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    };
  }
  if (batRuns === 6) {
    return {
      key: 'six',
      text: '6',
      label: 'Six',
      className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
    };
  }
  if (batRuns === 4) {
    return {
      key: 'four',
      text: '4',
      label: 'Four',
      className: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
    };
  }
  if (batRuns === 0 && extraRuns === 0) {
    return {
      key: 'dot',
      text: '•',
      label: 'Dot ball',
      className: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
    };
  }
  if (batRuns === 1) {
    return {
      key: 'single',
      text: '1',
      label: 'Single',
      className: 'bg-slate-700/50 text-slate-100 border-slate-600/60',
    };
  }
  if (batRuns === 2) {
    return {
      key: 'double',
      text: '2',
      label: 'Double',
      className: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    };
  }
  return {
    key: 'runs',
    text: String(totalRuns),
    label: `${totalRuns} runs`,
    className: 'bg-slate-700/50 text-slate-100 border-slate-600/60',
  };
}

export function formatOversFromBalls(legalBalls) {
  if (!Number.isFinite(legalBalls) || legalBalls < 0) return '0.0';
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function oversToLegalBalls(overs) {
  if (overs === null || overs === undefined) return null;
  const str = String(overs).trim();
  if (!str) return null;
  const parts = str.split('.');
  const completed = Number(parts[0]);
  const remainder = parts[1] ? Number(parts[1]) : 0;
  if (!Number.isFinite(completed) || !Number.isFinite(remainder)) return null;
  return completed * 6 + remainder;
}

export function formatRunRate(runs, legalBalls) {
  if (!Number.isFinite(runs) || !Number.isFinite(legalBalls) || legalBalls <= 0) {
    return '0.00';
  }
  return ((runs * 6) / legalBalls).toFixed(2);
}

/**
 * Merges incoming ball events into an existing ascending-seq list,
 * ignoring duplicate sequence numbers and preserving strict sequence order.
 */
export function mergeBallsBySequence(existingBalls, incomingBalls) {
  const bySeq = new Map();
  let maxSeq = 0;

  for (const ball of existingBalls || []) {
    const seq = extractBallSeq(ball);
    if (seq !== null) {
      bySeq.set(seq, ball);
      if (seq > maxSeq) maxSeq = seq;
    }
  }

  let addedCount = 0;
  for (const ball of incomingBalls || []) {
    const seq = extractBallSeq(ball);
    if (seq === null) continue;
    if (!bySeq.has(seq)) {
      bySeq.set(seq, ball);
      addedCount += 1;
      if (seq > maxSeq) maxSeq = seq;
    }
  }

  if (addedCount === 0) {
    return { balls: existingBalls || [], maxSeq, addedCount: 0 };
  }

  const merged = Array.from(bySeq.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, ball]) => ball);

  return { balls: merged, maxSeq, addedCount };
}

export function formatBallLabel(ball) {
  if (!ball || typeof ball !== 'object') return '—';
  if (ball.over !== undefined && ball.ball !== undefined) {
    return `${ball.over}.${ball.ball}`;
  }
  if (ball.overNumber !== undefined && ball.ballNumber !== undefined) {
    return `${ball.overNumber}.${ball.ballNumber}`;
  }
  if (ball.overLabel) return String(ball.overLabel);
  if (ball.displayOver) return String(ball.displayOver);
  const seq = extractBallSeq(ball);
  return seq !== null ? `#${seq}` : '—';
}

export function getLastOverRuns(balls, currentInnings) {
  if (!Array.isArray(balls) || balls.length === 0) return null;
  const scoped =
    currentInnings !== null && currentInnings !== undefined
      ? balls.filter((b) => (b.innings ?? currentInnings) === currentInnings)
      : balls;
  if (scoped.length === 0) return null;

  const latest = scoped[scoped.length - 1];
  const targetOver = latest.over ?? latest.overNumber;
  if (targetOver === undefined || targetOver === null) {
    const tail = scoped.slice(-6);
    return tail.reduce((sum, b) => sum + getBallTotalRuns(b), 0);
  }
  const overBalls = scoped.filter((b) => (b.over ?? b.overNumber) === targetOver);
  return overBalls.reduce((sum, b) => sum + getBallTotalRuns(b), 0);
}

/**
 * Computes scoreboard snapshot strictly from backend match metadata + live balls.
 * Never fabricates missing values — returns null for unavailable metrics.
 */
export function deriveScoreboard(match, balls) {
  const teamA =
    match?.teamA?.name ??
    match?.teamA ??
    match?.teams?.[0]?.name ??
    match?.teams?.[0] ??
    match?.homeTeam ??
    null;

  const teamB =
    match?.teamB?.name ??
    match?.teamB ??
    match?.teams?.[1]?.name ??
    match?.teams?.[1] ??
    match?.awayTeam ??
    null;

  const teamALogo = match?.teamA?.logo ?? match?.teams?.[0]?.logo ?? null;
  const teamBLogo = match?.teamB?.logo ?? match?.teams?.[1]?.logo ?? null;

  const latestBall = Array.isArray(balls) && balls.length > 0 ? balls[balls.length - 1] : null;
  const currentInnings =
    latestBall?.innings ??
    match?.currentInnings ??
    match?.innings ??
    (Array.isArray(balls) && balls.length > 0 ? 1 : null);

  // Filter balls belonging to current innings when innings metadata is provided.
  const inningsBalls = Array.isArray(balls)
    ? balls.filter((b) =>
        currentInnings !== null && b.innings !== undefined ? b.innings === currentInnings : true
      )
    : [];

  let runsFromBalls = 0;
  let wicketsFromBalls = 0;
  let legalBallsFromBalls = 0;

  for (const ball of inningsBalls) {
    runsFromBalls += getBallTotalRuns(ball);
    if (isWicketBall(ball)) wicketsFromBalls += 1;
    if (getExtraInfo(ball).isLegal) legalBallsFromBalls += 1;
  }

  // Prefer explicit latest ball running totals when the backend emits them,
  // else match summary, else sum derived from real received deliveries.
  const score =
    latestBall?.score?.runs ??
    latestBall?.teamScore ??
    (typeof latestBall?.totalScore === 'number' ? latestBall.totalScore : null) ??
    (inningsBalls.length > 0 ? runsFromBalls : match?.score?.runs ?? match?.runs ?? null);

  const wickets =
    latestBall?.score?.wickets ??
    (typeof latestBall?.wickets === 'number' ? latestBall.wickets : null) ??
    (inningsBalls.length > 0 ? wicketsFromBalls : match?.score?.wickets ?? match?.wickets ?? null);

  const explicitOvers = latestBall?.score?.overs ?? match?.score?.overs ?? match?.overs ?? null;
  const oversDisplay =
    inningsBalls.length > 0 && latestBall?.score?.overs === undefined
      ? formatOversFromBalls(legalBallsFromBalls)
      : explicitOvers !== null
      ? String(explicitOvers)
      : inningsBalls.length > 0
      ? formatOversFromBalls(legalBallsFromBalls)
      : null;

  const legalBallsCount =
    inningsBalls.length > 0 && latestBall?.score?.overs === undefined
      ? legalBallsFromBalls
      : oversToLegalBalls(oversDisplay) ?? (inningsBalls.length > 0 ? legalBallsFromBalls : null);

  const runRate =
    latestBall?.runRate ??
    match?.runRate ??
    match?.currentRunRate ??
    (score !== null && legalBallsCount !== null && legalBallsCount > 0
      ? formatRunRate(Number(score), legalBallsCount)
      : null);

  const battingTeam =
    latestBall?.battingTeam ??
    match?.battingTeam ??
    (currentInnings === 2 ? teamB : teamA);

  const bowlingTeam =
    latestBall?.bowlingTeam ??
    match?.bowlingTeam ??
    (battingTeam && battingTeam === teamA ? teamB : teamA);

  const target = match?.target ?? latestBall?.target ?? null;
  const totalOvers = Number(match?.totalOvers ?? match?.maxOvers ?? match?.oversLimit ?? 0) || null;
  let requiredRunRate = match?.requiredRunRate ?? latestBall?.requiredRunRate ?? null;
  let runsNeeded = null;
  let ballsRemaining = null;

  if (
    target !== null &&
    score !== null &&
    totalOvers !== null &&
    legalBallsCount !== null
  ) {
    runsNeeded = Math.max(0, Number(target) - Number(score));
    ballsRemaining = Math.max(0, totalOvers * 6 - legalBallsCount);
    if (requiredRunRate === null && ballsRemaining > 0) {
      requiredRunRate = formatRunRate(runsNeeded, ballsRemaining);
    }
  }

  // Determine current over index & next over for prediction panel.
  const currentOver =
    latestBall?.over !== undefined
      ? Number(latestBall.over)
      : latestBall?.overNumber !== undefined
      ? Number(latestBall.overNumber)
      : legalBallsCount !== null
      ? Math.floor(legalBallsCount / 6) + 1
      : match?.currentOver !== undefined
      ? Number(match.currentOver)
      : 1;

  const overStartedBalls =
    latestBall?.ball !== undefined
      ? Number(latestBall.ball)
      : legalBallsCount !== null
      ? legalBallsCount % 6
      : 0;

  return {
    teamA,
    teamB,
    teamALogo,
    teamBLogo,
    battingTeam,
    bowlingTeam,
    currentInnings,
    score: score !== null ? Number(score) : null,
    wickets: wickets !== null ? Number(wickets) : null,
    overs: oversDisplay,
    legalBallsCount,
    runRate: runRate !== null ? Number(runRate).toFixed(2) : null,
    target: target !== null ? Number(target) : null,
    requiredRunRate: requiredRunRate !== null ? Number(requiredRunRate).toFixed(2) : null,
    runsNeeded,
    ballsRemaining,
    totalOvers,
    status: match?.status ?? null,
    venue: match?.venue ?? null,
    title: match?.title ?? match?.name ?? (teamA && teamB ? `${teamA} vs ${teamB}` : null),
    currentOver: Number.isFinite(currentOver) ? currentOver : 1,
    overStartedBalls,
    lastOverRuns: getLastOverRuns(balls, currentInnings),
  };
}

export function normalizeMatchesResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.matches)) return payload.matches;
  if (Array.isArray(payload?.data)) return payload.data;
  if (payload?.match && typeof payload.match === 'object') return [payload.match];
  return [];
}

export function normalizeBallsResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.balls)) return payload.balls;
  if (Array.isArray(payload?.deliveries)) return payload.deliveries;
  if (Array.isArray(payload?.events)) return payload.events;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

export function normalizeLeaderboardResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.leaderboard)) return payload.leaderboard;
  if (Array.isArray(payload?.entries)) return payload.entries;
  if (Array.isArray(payload?.rankings)) return payload.rankings;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}
