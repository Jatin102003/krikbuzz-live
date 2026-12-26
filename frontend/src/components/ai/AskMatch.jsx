import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, User } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { askMatchQuestion } from '../../services/matchService';
import { sanitizeDisplayText, sanitizeInputText } from '../../utils/sanitize';
import ErrorMessage from '../common/ErrorMessage';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs were scored in the last over?',
];

export default function AskMatch({ matchId }) {
  const [question, setQuestion] = useState('');
  const [conversation, setConversation] = useState([]);
  const [isAsking, setIsAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    setConversation([]);
    setQuestion('');
    setErrorMsg(null);
  }, [matchId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation.length, isAsking]);

  const submitQuestion = async (rawQuestion) => {
    const cleaned = sanitizeInputText(rawQuestion, 300);
    if (!cleaned || isAsking) return;

    const entryId = `qa-${Date.now()}`;
    setIsAsking(true);
    setErrorMsg(null);
    setQuestion('');
    setConversation((prev) => [
      ...prev,
      { id: entryId, question: cleaned, answer: null, error: null },
    ]);

    try {
      const response = await askMatchQuestion(matchId, { question: cleaned });
      const answer = sanitizeDisplayText(
        response?.answer ?? response?.message ?? ''
      );
      if (!answer) {
        throw new Error('The server returned an empty answer.');
      }
      setConversation((prev) =>
        prev.map((item) => (item.id === entryId ? { ...item, answer } : item))
      );
    } catch (err) {
      const msg = extractApiError(
        err,
        'Unable to get an AI answer right now. Please try again.'
      );
      setErrorMsg(msg);
      setConversation((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, error: msg } : item
        )
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <section
      aria-labelledby="ask-match-heading"
      className="flex flex-col rounded-2xl border border-[#263449] bg-[#151F32] p-5 shadow-card"
    >
      <div className="flex items-center gap-2.5 pb-4 border-b border-[#263449]/80">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="ask-match-heading" className="text-base font-semibold text-[#F8FAFC]">
            Ask the Match · AI
          </h2>
          <p className="text-xs text-[#94A3B8]">Answers grounded strictly by backend data</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isAsking}
            onClick={() => submitQuestion(q)}
            className="rounded-lg border border-[#263449] bg-[#0B1120]/70 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:border-[#22C55E]/50 hover:text-[#4ADE80] disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <div
        role="log"
        aria-live="polite"
        className="mt-4 max-h-64 min-h-[140px] overflow-y-auto space-y-3 pr-1 scrollbar-thin"
      >
        {conversation.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center rounded-xl border border-dashed border-[#263449] bg-[#0B1120]/40 px-4 text-center">
            <Bot className="h-7 w-7 text-[#64748B]" aria-hidden="true" />
            <p className="mt-2 text-xs text-[#94A3B8]">
              Pick a quick question above or ask anything about match{' '}
              <span className="font-mono text-[#CBD5E1]">{matchId}</span>.
            </p>
          </div>
        ) : (
          conversation.map((item) => (
            <div key={item.id} className="space-y-2">
              <div className="flex items-start gap-2 rounded-xl border border-[#263449]/70 bg-[#0B1120]/60 px-3 py-2 text-xs">
                <User className="h-3.5 w-3.5 shrink-0 text-[#38BDF8] mt-0.5" aria-hidden="true" />
                <p className="text-[#F8FAFC] break-words">{item.question}</p>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#22C55E]/25 bg-[#22C55E]/10 px-3 py-2.5 text-xs">
                <Bot className="h-4 w-4 shrink-0 text-[#4ADE80] mt-0.5" aria-hidden="true" />
                {item.answer ? (
                  <p className="leading-relaxed text-[#E2E8F0] break-words">{item.answer}</p>
                ) : item.error ? (
                  <p className="text-red-300 break-words">{item.error}</p>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4ADE80]" aria-hidden="true" />
                    Thinking...
                  </span>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {errorMsg && <ErrorMessage message={errorMsg} compact className="mt-3" />}

      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <label htmlFor="ask-match-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-match-input"
          type="text"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, wickets, run rate..."
          className="min-w-0 flex-1 rounded-xl border border-[#263449] bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] transition focus:border-[#22C55E] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/25"
        />
        <button
          type="submit"
          disabled={!question.trim() || isAsking}
          aria-label="Ask AI"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] px-3.5 text-sm font-semibold text-[#0B1120] transition hover:bg-[#16A34A] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAsking ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Ask</span>
        </button>
      </form>
    </section>
  );
}
