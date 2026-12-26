const TEAM_A_BATTERS = [
  'R. Sharma',
  'S. Gill',
  'V. Kohli',
  'S. Iyer',
  'K. Rahul',
  'H. Pandya',
  'R. Jadeja',
];

const TEAM_B_BATTERS = [
  'T. Head',
  'M. Marsh',
  'S. Smith',
  'M. Labuschagne',
  'G. Maxwell',
  'J. Inglis',
  'P. Cummins',
];

const TEAM_A_BOWLERS = ['J. Bumrah', 'M. Shami', 'M. Siraj', 'K. Yadav', 'H. Pandya'];
const TEAM_B_BOWLERS = ['M. Starc', 'P. Cummins', 'J. Hazlewood', 'A. Zampa', 'G. Maxwell'];

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out', 'caught & bowled'];

/**
 * Generates realistic cricket delivery outcomes with weighted probabilities.
 */
export function generateRealisticDelivery(match) {
  const isSecondInnings = match.currentInnings === 2;
  const batters = isSecondInnings ? TEAM_B_BATTERS : TEAM_A_BATTERS;
  const bowlers = isSecondInnings ? TEAM_A_BOWLERS : TEAM_B_BOWLERS;

  const wickets = match.totalWickets || 0;
  const overIndex = Math.floor((match.legalBalls || 0) / 6);

  const batsman = batters[wickets % batters.length];
  const bowler = bowlers[overIndex % bowlers.length];

  const roll = Math.random();

  if (roll < 0.05) {
    const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return { batsman, bowler, runs: 0, extras: 0, extraType: null, isWicket: true, wicketType };
  }
  if (roll < 0.09) {
    return { batsman, bowler, runs: 0, extras: 1, extraType: 'wide', isWicket: false, wicketType: null };
  }
  if (roll < 0.11) {
    const batRuns = Math.random() < 0.4 ? 1 : 0;
    return { batsman, bowler, runs: batRuns, extras: 1, extraType: 'noball', isWicket: false, wicketType: null };
  }
  if (roll < 0.13) {
    const byes = Math.random() < 0.7 ? 1 : 2;
    return {
      batsman,
      bowler,
      runs: 0,
      extras: byes,
      extraType: Math.random() < 0.5 ? 'bye' : 'legbye',
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.42) {
    return { batsman, bowler, runs: 0, extras: 0, extraType: null, isWicket: false, wicketType: null };
  }
  if (roll < 0.70) {
    return { batsman, bowler, runs: 1, extras: 0, extraType: null, isWicket: false, wicketType: null };
  }
  if (roll < 0.81) {
    return { batsman, bowler, runs: 2, extras: 0, extraType: null, isWicket: false, wicketType: null };
  }
  if (roll < 0.93) {
    return { batsman, bowler, runs: 4, extras: 0, extraType: null, isWicket: false, wicketType: null };
  }
  return { batsman, bowler, runs: 6, extras: 0, extraType: null, isWicket: false, wicketType: null };
}
