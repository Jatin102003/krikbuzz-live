import { LogOut, Radio, ShieldCheck, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ConnectionStatus from './ConnectionStatus';

export default function Navbar({ wsStatus = null, lastSeq = 0, wsDetail = null, onReconnect = null }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || user?.email || 'Fan';

  return (
    <header className="sticky top-0 z-40 border-b border-[#263449] bg-[#0B1120]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          aria-label="Krikbuzz Live home"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E]">
            <Radio className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-[#F8FAFC]">
                Krikbuzz
              </span>
              <span className="rounded-md bg-[#EF4444]/15 border border-[#EF4444]/35 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EF4444]">
                Live
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-[#94A3B8]">
              AI-Powered Match Centre
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {wsStatus !== null && (
            <ConnectionStatus
              status={wsStatus}
              lastSeq={lastSeq}
              detail={wsDetail}
              onReconnect={onReconnect}
            />
          )}

          <div className="hidden md:flex items-center gap-2 rounded-full border border-[#263449] bg-[#151F32] px-3 py-1.5">
            {isAdmin ? (
              <ShieldCheck className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
            ) : (
              <User className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            )}
            <span className="max-w-[140px] truncate text-xs font-medium text-[#F8FAFC]">
              {displayName}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                isAdmin
                  ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                  : 'bg-[#38BDF8]/15 text-[#7DD3FC]'
              }`}
            >
              {isAdmin ? 'Admin' : 'Fan'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#263449] bg-[#151F32] px-3 py-2 text-xs font-medium text-[#94A3B8] transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
