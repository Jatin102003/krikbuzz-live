import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractApiError } from '../services/api';
import { getMatchBalls, getMatchLeaderboard, getMatches } from '../services/matchService';
import { MatchWebSocketClient } from '../services/websocketService';
import {
  deriveScoreboard,
  extractBallSeq,
  extractMatchId,
  mergeBallsBySequence,
  normalizeBallsResponse,
  normalizeLeaderboardResponse,
  normalizeMatchesResponse,
} from '../utils/scoreUtils';

function getChatMessageKey(msg) {
  if (!msg || typeof msg !== 'object') return '';
  if (msg.id || msg._id || msg.messageId) {
    return String(msg.id ?? msg._id ?? msg.messageId);
  }
  return `${msg.userId ?? msg.sender ?? msg.user?.name ?? ''}|${msg.createdAt ?? msg.timestamp ?? ''}|${msg.text ?? msg.message ?? ''}`;
}

export function useLiveMatch(activeMatchId = 'demo') {
  const [matches, setMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState(null);

  const [balls, setBalls] = useState([]);
  const [ballsLoading, setBallsLoading] = useState(true);
  const [ballsError, setBallsError] = useState(null);
  const [lastSeq, setLastSeq] = useState(0);

  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState(null);

  const [chatMessages, setChatMessages] = useState([]);
  const [predictionUpdates, setPredictionUpdates] = useState({});
  const [matchOverride, setMatchOverride] = useState(null);

  const [wsStatus, setWsStatus] = useState('disconnected');
  const [wsDetail, setWsDetail] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);

  const lastSeqRef = useRef(0);
  const wsClientRef = useRef(null);
  const seenChatKeysRef = useRef(new Set());

  const fetchMatches = useCallback(async (signal) => {
    setMatchesLoading(true);
    setMatchesError(null);
    try {
      const payload = await getMatches(signal);
      const list = normalizeMatchesResponse(payload);
      setMatches(list);
      return list;
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load matches.');
      if (msg) setMatchesError(msg);
      return [];
    } finally {
      if (!signal?.aborted) setMatchesLoading(false);
    }
  }, []);

  const fetchLeaderboard = useCallback(
    async (signal) => {
      if (!activeMatchId) return;
      setLeaderboardLoading(true);
      setLeaderboardError(null);
      try {
        const payload = await getMatchLeaderboard(activeMatchId, signal);
        setLeaderboard(normalizeLeaderboardResponse(payload));
      } catch (err) {
        const msg = extractApiError(err, 'Failed to load leaderboard.');
        if (msg) setLeaderboardError(msg);
      } finally {
        if (!signal?.aborted) setLeaderboardLoading(false);
      }
    },
    [activeMatchId]
  );

  const applyIncomingBalls = useCallback((incomingList) => {
    if (!Array.isArray(incomingList) || incomingList.length === 0) return lastSeqRef.current;

    let highestSeq = lastSeqRef.current;
    for (const item of incomingList) {
      const seq = extractBallSeq(item);
      if (seq !== null && seq > highestSeq) highestSeq = seq;
    }

    setBalls((prev) => {
      const result = mergeBallsBySequence(prev, incomingList);
      if (result.maxSeq > lastSeqRef.current) {
        lastSeqRef.current = result.maxSeq;
        wsClientRef.current?.setLastSeq(result.maxSeq);
        setLastSeq(result.maxSeq);
      }
      if (result.addedCount > 0) {
        setLastUpdatedAt(new Date().toISOString());
      }
      return result.balls;
    });

    if (highestSeq > lastSeqRef.current) {
      lastSeqRef.current = highestSeq;
      wsClientRef.current?.setLastSeq(highestSeq);
      setLastSeq(highestSeq);
    }
    return highestSeq;
  }, []);

  const appendChatMessage = useCallback((message) => {
    if (!message || typeof message !== 'object') return;
    const normalized = {
      id: message.id ?? message._id ?? message.messageId ?? null,
      text: message.text ?? message.message ?? '',
      sender:
        message.sender ??
        message.userName ??
        message.author ??
        message.user?.name ??
        message.user?.email ??
        'Fan',
      role: message.role ?? message.user?.role ?? null,
      timestamp: message.createdAt ?? message.timestamp ?? message.sentAt ?? null,
      userId: message.userId ?? message.user?.id ?? message.user?._id ?? null,
    };
    if (!normalized.text) return;

    const key = getChatMessageKey(normalized);
    if (key && seenChatKeysRef.current.has(key)) return;
    if (key) seenChatKeysRef.current.add(key);

    setChatMessages((prev) => {
      const next = [...prev, normalized];
      return next.length > 200 ? next.slice(next.length - 200) : next;
    });
  }, []);

  // Load match list once on mount.
  useEffect(() => {
    const controller = new AbortController();
    fetchMatches(controller.signal);
    return () => controller.abort();
  }, [fetchMatches]);

  // Reset match-scoped state, hydrate balls, load leaderboard, and open native WebSocket.
  useEffect(() => {
    if (!activeMatchId) return undefined;

    const controller = new AbortController();
    let isCancelled = false;

    lastSeqRef.current = 0;
    seenChatKeysRef.current = new Set();
    setBalls([]);
    setBallsError(null);
    setBallsLoading(true);
    setLastSeq(0);
    setChatMessages([]);
    setPredictionUpdates({});
    setMatchOverride(null);
    setLastUpdatedAt(null);

    const recoverMissedBalls = async (sinceSeq) => {
      try {
        const payload = await getMatchBalls(activeMatchId, sinceSeq);
        const list = normalizeBallsResponse(payload);
        if (isCancelled) return sinceSeq;
        if (list.length > 0) {
          return applyIncomingBalls(list);
        }
        return lastSeqRef.current;
      } catch (err) {
        if (!isCancelled) {
          const msg = extractApiError(err, 'Could not recover missed deliveries.');
          if (msg) setBallsError(msg);
        }
        return lastSeqRef.current;
      }
    };

    const initialize = async () => {
      // Fetch initial ball history first to establish lastSeq before opening WS,
      // preventing conflicting duplicate replay requests.
      try {
        const ballsPayload = await getMatchBalls(activeMatchId, 0, controller.signal);
        if (!isCancelled) {
          const initialList = normalizeBallsResponse(ballsPayload);
          if (initialList.length > 0) {
            applyIncomingBalls(initialList);
          }
        }
      } catch (err) {
        if (!isCancelled) {
          const msg = extractApiError(err, 'Failed to load match commentary.');
          if (msg) setBallsError(msg);
        }
      } finally {
        if (!isCancelled) setBallsLoading(false);
      }

      if (isCancelled) return;

      // Load initial leaderboard in parallel with WS connection.
      fetchLeaderboard(controller.signal);

      const client = new MatchWebSocketClient({
        matchId: activeMatchId,
        initialSeq: lastSeqRef.current,
        onStatusChange: (status, detail) => {
          if (isCancelled) return;
          setWsStatus(status);
          setWsDetail(detail);
        },
        onMessage: (event) => {
          if (isCancelled || !event || typeof event !== 'object') return;

          if (event.type === 'ball') {
            const seq = extractBallSeq(event);
            if (seq !== null && seq <= lastSeqRef.current) {
              // Ignore duplicate or already-processed sequence numbers.
              return;
            }
            setBallsError(null);
            applyIncomingBalls([event]);
            return;
          }

          // Update commentary in-place once async AI commentary completes.
          if (event.type === 'commentary') {
            const targetSeq = extractBallSeq(event);
            if (targetSeq !== null && event.commentary) {
              setBalls((prev) =>
                prev.map((b) =>
                  extractBallSeq(b) === targetSeq
                    ? {
                        ...b,
                        commentary: event.commentary,
                        aiCommentary: event.aiCommentary ?? event.commentary,
                        isAiCommentary: Boolean(event.isAiCommentary),
                      }
                    : b
                )
              );
            }
            return;
          }

          // Respect any backend-emitted chat event contract without inventing one.
          if (event.type === 'chat') {
            appendChatMessage(event.message ?? event.payload ?? event);
            return;
          }

          if (event.type === 'leaderboard') {
            const nextRows = normalizeLeaderboardResponse(event.leaderboard ?? event.data ?? event);
            if (nextRows.length > 0) {
              setLeaderboard(nextRows);
              setLeaderboardError(null);
            } else {
              fetchLeaderboard();
            }
            return;
          }

          if (event.type === 'prediction' || event.type === 'prediction_result') {
            const overKey = `${event.innings ?? 1}-${event.over}`;
            if (event.over !== undefined) {
              setPredictionUpdates((prev) => ({
                ...prev,
                [overKey]: event,
              }));
            }
            fetchLeaderboard();
            return;
          }

          if (event.type === 'match' && (event.match || event.data)) {
            setMatchOverride(event.match ?? event.data);
          }
        },
        onError: () => {
          // Connection status updates handle user-facing WebSocket errors cleanly.
        },
        onBeforeReconnect: async (sinceSeq) => recoverMissedBalls(sinceSeq),
      });

      wsClientRef.current = client;
      client.connect();
    };

    initialize();

    return () => {
      isCancelled = true;
      controller.abort();
      if (wsClientRef.current) {
        wsClientRef.current.disconnect();
        wsClientRef.current = null;
      }
    };
  }, [activeMatchId, applyIncomingBalls, appendChatMessage, fetchLeaderboard]);

  const activeMatch = useMemo(() => {
    const found = matches.find((m) => extractMatchId(m) === String(activeMatchId)) || null;
    if (matchOverride && found) return { ...found, ...matchOverride };
    return matchOverride || found;
  }, [matches, activeMatchId, matchOverride]);

  const scoreboard = useMemo(
    () => deriveScoreboard(activeMatch, balls),
    [activeMatch, balls]
  );

  const reconnectSocket = useCallback(() => {
    wsClientRef.current?.reconnectNow();
  }, []);

  return {
    matches,
    matchesLoading,
    matchesError,
    refreshMatches: () => fetchMatches(),

    activeMatch,
    scoreboard,

    balls,
    ballsLoading,
    ballsError,
    lastSeq,
    refreshBalls: () => getMatchBalls(activeMatchId, lastSeqRef.current).then((p) => applyIncomingBalls(normalizeBallsResponse(p))),

    leaderboard,
    leaderboardLoading,
    leaderboardError,
    refreshLeaderboard: () => fetchLeaderboard(),

    chatMessages,
    appendChatMessage,

    predictionUpdates,

    wsStatus,
    wsDetail,
    lastUpdatedAt,
    reconnectSocket,
  };
}
