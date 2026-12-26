import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { calculateRunRate, formatOvers } from './scoreService.js';

function buildFactualFallbackCommentary(ball) {
  const who =
    ball.bowler && ball.batsman ? `${ball.bowler} to ${ball.batsman}: ` : '';
  if (ball.isWicket) {
    return `${who}WICKET (${ball.wicketType || 'out'})! Score moves to ${ball.scoreSnapshot?.runs ?? 0}/${ball.scoreSnapshot?.wickets ?? 0}.`;
  }
  if (ball.extraType === 'wide') {
    return `${who}Wide ball, ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'noball') {
    return `${who}No-ball, ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
    const label = ball.extraType === 'legbye' ? 'Leg bye' : 'Bye';
    return `${who}${label}, ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} taken.`;
  }
  if (ball.runs === 6) {
    return `${who}SIX! Ball launched over the boundary.`;
  }
  if (ball.runs === 4) {
    return `${who}FOUR! Driven cleanly to the rope.`;
  }
  if (ball.runs === 0) {
    return `${who}Dot ball, tight line and no run taken.`;
  }
  return `${who}${ball.runs} run${ball.runs === 1 ? '' : 's'} scored.`;
}

async function callChatCompletion(messages, maxTokens = 90) {
  if (!env.aiApiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(`${env.aiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0.2,
        max_tokens: maxTokens,
        messages,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AI provider returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generates concise 1-line commentary strictly grounded in verified ball data.
 */
export async function generateBallCommentary(ballDoc) {
  const facts = {
    overBall: `${ballDoc.over}.${ballDoc.ball}`,
    batsman: ballDoc.batsman || null,
    bowler: ballDoc.bowler || null,
    runsOffBat: ballDoc.runs,
    extras: ballDoc.extras,
    extraType: ballDoc.extraType,
    totalRuns: ballDoc.totalRuns,
    isWicket: ballDoc.isWicket,
    wicketType: ballDoc.wicketType,
    scoreAfterBall: `${ballDoc.scoreSnapshot?.runs ?? 0}/${ballDoc.scoreSnapshot?.wickets ?? 0}`,
    oversAfterBall: ballDoc.scoreSnapshot?.overs ?? '0.0',
  };

  if (env.aiApiKey) {
    try {
      const text = await callChatCompletion(
        [
          {
            role: 'system',
            content:
              'Write exactly ONE crisp cricket commentary sentence based strictly on the provided delivery JSON. Never invent players, speeds, shot directions, or events not in the JSON.',
          },
          { role: 'user', content: JSON.stringify(facts) },
        ],
        60
      );
      if (text) {
        return { commentary: text, isAi: true };
      }
    } catch (err) {
      logger.warn('AI commentary call failed; using factual fallback', {
        matchId: ballDoc.matchId,
        seq: ballDoc.seq,
        message: err.message,
      });
    }
  }

  return {
    commentary: buildFactualFallbackCommentary(ballDoc),
    isAi: false,
  };
}

const UNSUPPORTED_PATTERNS = [
  /\b(weather|rain|forecast|humidity|temperature)\b/i,
  /\b(career|lifetime|world cup|ipl|odi|test average|ranking|icc)\b/i,
  /\b(who will win|predict|prediction|odds|betting|guarantee)\b/i,
  /\b(captain|coach|umpire|salary|injury|ticket)\b/i,
];

function computeVerifiedMatchFacts(match, balls) {
  const battingTeam = match.currentInnings === 2 ? match.teamB : match.teamA;
  const bowlingTeam = match.currentInnings === 2 ? match.teamA : match.teamB;
  const overs = formatOvers(match.legalBalls);
  const runRate = calculateRunRate(match.totalRuns, match.legalBalls);

  const inningsBalls = balls.filter(
    (b) => b.cycle === (match.cycle || 1) && b.innings === match.currentInnings
  );

  const fours = inningsBalls.filter((b) => b.runs === 4 && !b.isWicket).length;
  const sixes = inningsBalls.filter((b) => b.runs === 6 && !b.isWicket).length;
  const extrasTotal = inningsBalls.reduce((sum, b) => sum + (b.extras || 0), 0);
  const dotBalls = inningsBalls.filter((b) => b.totalRuns === 0 && !b.isWicket).length;

  let lastOver = null;
  if (inningsBalls.length > 0) {
    const latest = inningsBalls[inningsBalls.length - 1];
    const targetOverNum = latest.over;
    const overBalls = inningsBalls.filter((b) => b.over === targetOverNum);
    lastOver = {
      over: targetOverNum,
      runs: overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0),
      wickets: overBalls.filter((b) => b.isWicket).length,
      deliveries: overBalls.length,
    };
  }

  let requiredRunRate = null;
  let runsNeeded = null;
  let ballsRemaining = null;
  if (match.currentInnings === 2 && match.target !== null) {
    runsNeeded = Math.max(0, match.target - match.totalRuns);
    ballsRemaining = Math.max(0, match.totalOvers * 6 - match.legalBalls);
    requiredRunRate = ballsRemaining > 0 ? calculateRunRate(runsNeeded, ballsRemaining) : 0;
  }

  return {
    matchId: match.matchId,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    currentInnings: match.currentInnings,
    battingTeam,
    bowlingTeam,
    score: `${match.totalRuns}/${match.totalWickets}`,
    totalRuns: match.totalRuns,
    totalWickets: match.totalWickets,
    overs,
    runRate,
    target: match.target,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    fours,
    sixes,
    extrasTotal,
    dotBalls,
    lastOver,
    totalBallsRecorded: inningsBalls.length,
  };
}

function buildDeterministicAnswer(question, facts) {
  const q = question.toLowerCase();

  if (q.includes('last over') || q.includes('previous over') || q.includes('recent over')) {
    if (!facts.lastOver) {
      return 'No deliveries have been bowled in the current innings yet, so last-over runs are not available.';
    }
    return `In Over ${facts.lastOver.over}, ${facts.battingTeam} scored ${facts.lastOver.runs} run${facts.lastOver.runs === 1 ? '' : 's'} with ${facts.lastOver.wickets} wicket${facts.lastOver.wickets === 1 ? '' : 's'} fallen.`;
  }

  if (q.includes('wicket')) {
    return `${facts.totalWickets} wicket${facts.totalWickets === 1 ? '' : 's'} ${facts.totalWickets === 1 ? 'has' : 'have'} fallen in innings ${facts.currentInnings}. ${facts.battingTeam} is ${facts.score} after ${facts.overs} overs.`;
  }

  if (q.includes('required') && (q.includes('rate') || q.includes('run'))) {
    if (facts.target === null) {
      return `There is no target yet because this is still innings ${facts.currentInnings} (${facts.battingTeam} ${facts.score} in ${facts.overs} overs).`;
    }
    return `${facts.battingTeam} needs ${facts.runsNeeded} runs in ${facts.ballsRemaining} balls (required run rate: ${facts.requiredRunRate}).`;
  }

  if (q.includes('run rate') || q.includes('crr')) {
    return `The current run rate is ${facts.runRate} (${facts.battingTeam}: ${facts.score} in ${facts.overs} overs).`;
  }

  if (q.includes('target') || q.includes('need')) {
    if (facts.target === null) {
      return `No target has been set yet; ${facts.battingTeam} is batting first at ${facts.score} after ${facts.overs} overs.`;
    }
    return `The target is ${facts.target}. ${facts.battingTeam} needs ${facts.runsNeeded} more run${facts.runsNeeded === 1 ? '' : 's'} from ${facts.ballsRemaining} ball${facts.ballsRemaining === 1 ? '' : 's'}.`;
  }

  if (q.includes('four') || q.includes('boundary') || q.includes('six')) {
    return `In innings ${facts.currentInnings} so far, ${facts.battingTeam} has hit ${facts.fours} four${facts.fours === 1 ? '' : 's'} and ${facts.sixes} six${facts.sixes === 1 ? '' : 'es'}.`;
  }

  if (q.includes('extra')) {
    return `There have been ${facts.extrasTotal} extra run${facts.extrasTotal === 1 ? '' : 's'} conceded in innings ${facts.currentInnings}.`;
  }

  if (q.includes('over')) {
    return `${facts.battingTeam} is at ${facts.overs} overs with a score of ${facts.score}.`;
  }

  if (q.includes('score') || q.includes('run') || q.includes('status') || q.includes('who is batting')) {
    return `${facts.battingTeam} is ${facts.score} after ${facts.overs} overs (run rate: ${facts.runRate}).`;
  }

  return 'I can only answer verified statistics from the current match database (score, wickets, overs, run rate, target, required run rate, fours, sixes, extras, and last over runs). That statistic is not available.';
}

/**
 * Answers user questions strictly from verified MongoDB match facts.
 * Refuses unsupported questions and never fabricates statistics.
 */
export async function answerMatchQuestion(matchId, question) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw ApiError.notFound(`Match "${matchId}" not found.`);
  }

  const trimmedQuestion = String(question || '').trim();
  if (!trimmedQuestion) {
    throw ApiError.badRequest('Question is required.');
  }

  if (UNSUPPORTED_PATTERNS.some((re) => re.test(trimmedQuestion))) {
    return {
      answer:
        'I cannot answer that question because that information is not available in the current live match database.',
    };
  }

  const balls = await Ball.find({
    matchId,
    cycle: match.cycle || 1,
    innings: match.currentInnings,
  })
    .sort({ seq: 1 })
    .lean();

  const facts = computeVerifiedMatchFacts(match, balls);

  if (env.aiApiKey) {
    try {
      const llmAnswer = await callChatCompletion(
        [
          {
            role: 'system',
            content:
              'You are Krikbuzz Live Match Q&A. Answer ONLY using the verified JSON facts provided. Never invent numbers, player stats, or events. If the question asks for data not present in the JSON, reply clearly that that statistic is not available in the current match data. Keep the answer concise (1-2 sentences).',
          },
          {
            role: 'user',
            content: `Verified Match Facts:\n${JSON.stringify(facts)}\n\nQuestion: ${trimmedQuestion}`,
          },
        ],
        120
      );
      if (llmAnswer) {
        return { answer: llmAnswer };
      }
    } catch (err) {
      logger.warn('AI Ask the Match failed; using deterministic verified answer', {
        matchId,
        message: err.message,
      });
    }
  }

  return {
    answer: buildDeterministicAnswer(trimmedQuestion, facts),
  };
}
