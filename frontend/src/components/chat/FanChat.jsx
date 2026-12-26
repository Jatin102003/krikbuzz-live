import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Send, ShieldAlert, Timer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { sendChatMessage } from '../../services/matchService';
import { sanitizeDisplayText, sanitizeInputText } from '../../utils/sanitize';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10000;
const MAX_MESSAGE_LENGTH = 300;

function formatTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function FanChat({ matchId, messages = [], onMessageAccepted = null }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'error' | 'moderation' | 'ratelimit', message }
  const sendTimestampsRef = useRef([]);
  const endRef = useRef(null);

  useEffect(() => {
    setNotice(null);
    sendTimestampsRef.current = [];
  }, [matchId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = sanitizeInputText(text, MAX_MESSAGE_LENGTH);
    if (!cleaned || isSending) return;

    // Client-side guard to avoid hammering backend beyond 5 msgs / 10s (backend remains authoritative).
    const now = Date.now();
    sendTimestampsRef.current = sendTimestampsRef.current.filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS
    );
    if (sendTimestampsRef.current.length >= RATE_LIMIT_MAX) {
      const oldest = sendTimestampsRef.current[0];
      const waitSeconds = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
      setNotice({
        type: 'ratelimit',
        message: `Rate limit reached (5 messages per 10 seconds). Please wait ${waitSeconds}s before sending again.`,
      });
      return;
    }

    setIsSending(true);
    setNotice(null);

    try {
      const response = await sendChatMessage(matchId, { text: cleaned });
      sendTimestampsRef.current.push(Date.now());
      setText('');

      // Append only after backend accepts the message.
      const acceptedMsg = response?.message ?? response?.data ?? {
        id: response?.id ?? response?._id ?? `accepted-${Date.now()}`,
        text: response?.text ?? cleaned,
        sender: response?.sender ?? user?.name ?? user?.email ?? 'You',
        role: user?.role ?? 'fan',
        timestamp: response?.createdAt ?? response?.timestamp ?? new Date().toISOString(),
        userId: user?.id ?? user?._id ?? null,
      };
      if (typeof onMessageAccepted === 'function') {
        onMessageAccepted(acceptedMsg);
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) {
        setNotice({
          type: 'ratelimit',
          message:
            extractApiError(
              err,
              'Rate limit exceeded (maximum 5 messages per 10 seconds). Please slow down.'
            ),
        });
      } else if (status === 422) {
        setNotice({
          type: 'moderation',
          message:
            extractApiError(
              err,
              'Message blocked by AI moderation. Please keep the chat respectful and relevant to the match.'
            ),
        });
      } else {
        setNotice({
          type: 'error',
          message: extractApiError(err, 'Failed to send message. Please try again.'),
        });
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section
      aria-labelledby="chat-heading"
      className="flex flex-col rounded-2xl border border-[#263449] bg-[#151F32] p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#263449]/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="chat-heading" className="text-base font-semibold text-[#F8FAFC]">
              Fan Chat
            </h2>
            <p className="text-xs text-[#94A3B8]">Moderated · Limit 5 msgs / 10s</p>
          </div>
        </div>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="mt-4 h-64 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#263449] bg-[#0B1120]/40 px-4 text-center">
            <MessageCircle className="h-7 w-7 text-[#64748B]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#F8FAFC]">No chat messages yet</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Start the conversation! Messages accepted by the server appear here.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const sender = sanitizeDisplayText(msg.sender, 'Fan');
            const body = sanitizeDisplayText(msg.text);
            const timeLabel = formatTime(msg.timestamp);
            const isSelf =
              (user?.id && msg.userId && String(user.id) === String(msg.userId)) ||
              (user?.name && sender === user.name);

            return (
              <div
                key={String(msg.id ?? `${idx}-${msg.timestamp ?? ''}`)}
                className={`rounded-xl border px-3 py-2 text-sm ${
                  isSelf
                    ? 'border-[#22C55E]/30 bg-[#22C55E]/10'
                    : 'border-[#263449]/70 bg-[#0B1120]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate font-semibold text-[#F8FAFC]">{sender}</span>
                    {String(msg.role || '').toLowerCase() === 'admin' && (
                      <span className="rounded bg-[#22C55E]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#4ADE80]">
                        Admin
                      </span>
                    )}
                  </div>
                  {timeLabel && (
                    <span className="shrink-0 font-mono text-[10px] text-[#64748B]">
                      {timeLabel}
                    </span>
                  )}
                </div>
                <p className="mt-1 break-words text-[#CBD5E1]">{body}</p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {notice && (
        <div
          role="alert"
          className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            notice.type === 'ratelimit'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : notice.type === 'moderation'
              ? 'border-orange-500/35 bg-orange-500/10 text-orange-200'
              : 'border-red-500/35 bg-red-500/10 text-red-200'
          }`}
        >
          {notice.type === 'ratelimit' ? (
            <Timer className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="break-words">{notice.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <label htmlFor="fan-chat-input" className="sr-only">
          Write a chat message
        </label>
        <input
          id="fan-chat-input"
          type="text"
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Cheer for your team..."
          className="min-w-0 flex-1 rounded-xl border border-[#263449] bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] transition focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
        />
        <button
          type="submit"
          disabled={!text.trim() || isSending}
          aria-label="Send chat message"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 text-sm font-semibold text-[#0B1120] transition hover:bg-[#0EA5E9] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
