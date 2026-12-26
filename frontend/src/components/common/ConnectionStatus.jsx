import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

const STATUS_MAP = {
  connected: {
    label: 'Live Stream',
    dotClass: 'bg-[#22C55E]',
    badgeClass: 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#4ADE80]',
    Icon: Wifi,
  },
  connecting: {
    label: 'Connecting...',
    dotClass: 'bg-[#38BDF8] animate-pulse',
    badgeClass: 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#7DD3FC]',
    Icon: Wifi,
  },
  reconnecting: {
    label: 'Reconnecting...',
    dotClass: 'bg-amber-400 animate-pulse',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    Icon: RefreshCw,
  },
  disconnected: {
    label: 'Disconnected',
    dotClass: 'bg-[#EF4444]',
    badgeClass: 'border-red-500/30 bg-red-500/10 text-red-300',
    Icon: WifiOff,
  },
};

export default function ConnectionStatus({ status = 'disconnected', lastSeq = 0, onReconnect = null, detail = null }) {
  const config = STATUS_MAP[status] || STATUS_MAP.disconnected;
  const Icon = config.Icon;
  const attemptText =
    status === 'reconnecting' && detail?.attempt ? ` (#${detail.attempt})` : '';

  return (
    <div className="inline-flex items-center gap-2">
      <div
        role="status"
        aria-live="polite"
        title={`WebSocket status: ${config.label}${attemptText} · Last seq: ${lastSeq}`}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${config.badgeClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${config.dotClass}`} aria-hidden="true" />
        <Icon
          className={`h-3.5 w-3.5 ${status === 'reconnecting' ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <span>
          {config.label}
          {attemptText}
        </span>
        <span className="hidden sm:inline text-[11px] opacity-75 font-mono tabular-nums">
          · seq {lastSeq}
        </span>
      </div>

      {status === 'disconnected' && onReconnect && (
        <button
          type="button"
          onClick={onReconnect}
          aria-label="Reconnect live match stream"
          className="inline-flex items-center gap-1 rounded-full border border-[#263449] bg-[#151F32] px-2.5 py-1 text-xs font-medium text-[#F8FAFC] transition hover:border-[#38BDF8] hover:text-[#38BDF8]"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">Reconnect</span>
        </button>
      )}
    </div>
  );
}
