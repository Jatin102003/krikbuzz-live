/**
 * Single authoritative cricket scoring service.
 * Always computes overs and run rate from `legalBalls`, never decimal overs.
 */

export const BUCKET_ORDER = ['0-5', '6-10', '11+'];

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completed = Math.floor(safeBalls / 6);
  const remainder = safeBalls % 6;
  return `${completed}.${remainder}`;
}

export function calculateRunRate(totalRuns, legalBalls) {
  const runs = Math.max(0, Number(totalRuns) || 0);
  const balls = Math.max(0, Number(legalBalls) || 0);
  if (balls === 0) return 0;
  return Number(((runs * 6) / balls).toFixed(2));
}

export function getBucketForRuns(runs) {
  const total = Math.max(0, Number(runs) || 0);
  if (total <= 5) return '0-5';
  if (total <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predIdx = BUCKET_ORDER.indexOf(predictedBucket);
  const actualIdx = BUCKET_ORDER.indexOf(actualBucket);

  if (predIdx === -1 || actualIdx === -1) {
    return { points: 0, status: 'incorrect', actualBucket };
  }
  const distance = Math.abs(predIdx - actualIdx);
  if (distance === 0) {
    return { points: 10, status: 'exact', actualBucket };
  }
  if (distance === 1) {
    return { points: 3, status: 'adjacent', actualBucket };
  }
  return { points: 0, status: 'incorrect', actualBucket };
}

/**
 * Computes delivery legality, extras, total runs, and updated match scoreboard state.
 * Cricket rules:
 *  - wide / noball: NOT legal (does not increment legalBalls)
 *  - bye / legbye: legal (increments legalBalls)
 *  - extras always count toward team total
 */
export function normalizeDelivery(delivery) {
  const rawExtraType = delivery.extraType ? String(delivery.extraType).toLowerCase() : null;
  let extraType = null;
  if (rawExtraType === 'wide' || rawExtraType === 'wd') extraType = 'wide';
  else if (rawExtraType === 'noball' || rawExtraType === 'no_ball' || rawExtraType === 'nb')
    extraType = 'noball';
  else if (rawExtraType === 'bye' || rawExtraType === 'b') extraType = 'bye';
  else if (rawExtraType === 'legbye' || rawExtraType === 'leg_bye' || rawExtraType === 'lb')
    extraType = 'legbye';

  const runs = Math.max(0, Number(delivery.runs) || 0);
  const defaultExtra = extraType === 'wide' || extraType === 'noball' ? 1 : 0;
  const extras =
    delivery.extras !== undefined && delivery.extras !== null
      ? Math.max(0, Number(delivery.extras) || 0)
      : defaultExtra;

  const isLegal = extraType !== 'wide' && extraType !== 'noball';
  const totalRuns = runs + extras;
  const isWicket = Boolean(delivery.isWicket);
  const wicketType = isWicket ? String(delivery.wicketType || 'caught') : null;

  return {
    runs,
    extras,
    extraType,
    totalRuns,
    isLegal,
    isWicket,
    wicketType,
  };
}

/**
 * Given the current match counters and a normalized delivery, computes the
 * delivery's (over, ball) coordinate and the next scoreboard snapshot.
 */
export function computeNextScoreState(match, normalizedDelivery) {
  const prevRuns = Math.max(0, Number(match.totalRuns) || 0);
  const prevWickets = Math.max(0, Number(match.totalWickets) || 0);
  const prevLegalBalls = Math.max(0, Number(match.legalBalls) || 0);

  const deliveryOver = Math.floor(prevLegalBalls / 6) + 1;
  const deliveryBall = (prevLegalBalls % 6) + 1;

  const nextRuns = prevRuns + normalizedDelivery.totalRuns;
  const nextWickets = Math.min(10, prevWickets + (normalizedDelivery.isWicket ? 1 : 0));
  const nextLegalBalls = prevLegalBalls + (normalizedDelivery.isLegal ? 1 : 0);
  const nextOvers = formatOvers(nextLegalBalls);
  const nextRunRate = calculateRunRate(nextRuns, nextLegalBalls);

  const overCompleted = normalizedDelivery.isLegal && nextLegalBalls % 6 === 0;
  const nextCurrentOver = Math.floor(nextLegalBalls / 6) + 1;

  return {
    deliveryOver,
    deliveryBall,
    overCompleted,
    nextRuns,
    nextWickets,
    nextLegalBalls,
    nextOvers,
    nextRunRate,
    nextCurrentOver,
    scoreSnapshot: {
      runs: nextRuns,
      wickets: nextWickets,
      overs: nextOvers,
      runRate: nextRunRate,
    },
  };
}
