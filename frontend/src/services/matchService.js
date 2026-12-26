import { apiClient } from './api';

export async function getMatches(signal) {
  const { data } = await apiClient.get('/api/matches', { signal });
  return data;
}

export async function getMatchBalls(matchId, since = 0, signal) {
  const safeId = encodeURIComponent(matchId);
  const safeSince = Number.isFinite(Number(since)) && Number(since) >= 0 ? Math.floor(Number(since)) : 0;
  const { data } = await apiClient.get(`/api/matches/${safeId}/balls`, {
    params: { since: safeSince },
    signal,
  });
  return data;
}

export async function getMatchLeaderboard(matchId, signal) {
  const safeId = encodeURIComponent(matchId);
  const { data } = await apiClient.get(`/api/matches/${safeId}/leaderboard`, { signal });
  return data;
}

export async function submitPrediction(matchId, { innings, over, bucket }) {
  const safeId = encodeURIComponent(matchId);
  const { data } = await apiClient.post(`/api/matches/${safeId}/predictions`, {
    innings: Number(innings),
    over: Number(over),
    bucket,
  });
  return data;
}

export async function sendChatMessage(matchId, { text }) {
  const safeId = encodeURIComponent(matchId);
  const { data } = await apiClient.post(`/api/matches/${safeId}/chat`, {
    text,
  });
  return data;
}

export async function askMatchQuestion(matchId, { question }) {
  const safeId = encodeURIComponent(matchId);
  const { data } = await apiClient.post(`/api/matches/${safeId}/ask`, {
    question,
  });
  return data;
}

export async function simulateMatch(matchId) {
  const safeId = encodeURIComponent(matchId);
  const { data } = await apiClient.post(`/api/matches/${safeId}/simulate`);
  return data;
}
