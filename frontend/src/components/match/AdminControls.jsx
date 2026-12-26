import { useState } from 'react';
import { CheckCircle2, Loader2, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { simulateMatch } from '../../services/matchService';
import ErrorMessage from '../common/ErrorMessage';

export default function AdminControls({ matchId, onSimulated = null }) {
  const { isAdmin } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Role check in UI is strictly for visibility; backend enforces authorization.
  if (!isAdmin) return null;

  const handleSimulate = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const response = await simulateMatch(matchId);
      setSuccessMsg(
        response?.message || `Simulation triggered for match "${matchId}".`
      );
      setConfirming(false);
      if (typeof onSimulated === 'function') {
        onSimulated(response);
      }
    } catch (err) {
      const msg = extractApiError(
        err,
        'Failed to start match simulation. Ensure your account has admin authorization.'
      );
      setErrorMsg(msg);
      setConfirming(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      aria-labelledby="admin-controls-heading"
      className="rounded-2xl border border-[#22C55E]/30 bg-[#151F32] p-4 sm:p-5 shadow-card"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="admin-controls-heading" className="text-sm font-semibold text-[#F8FAFC]">
              Admin Controls · Match Simulator
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Trigger the backend ball simulator for match <span className="font-mono text-[#CBD5E1]">{matchId}</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!confirming ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setSuccessMsg(null);
                setErrorMsg(null);
                setConfirming(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-4 py-2 text-sm font-semibold text-[#0B1120] transition hover:bg-[#16A34A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Simulate Match
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="text-xs font-medium text-amber-200">
                Start backend simulation?
              </span>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleSimulate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] px-3 py-1 text-xs font-semibold text-[#0B1120] transition hover:bg-[#16A34A] disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Starting...
                  </>
                ) : (
                  'Confirm'
                )}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-[#263449] bg-[#0B1120] px-3 py-1 text-xs font-medium text-[#94A3B8] transition hover:text-[#F8FAFC] disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {successMsg && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-2 text-xs text-[#4ADE80]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && <ErrorMessage message={errorMsg} compact className="mt-3" />}
    </section>
  );
}
