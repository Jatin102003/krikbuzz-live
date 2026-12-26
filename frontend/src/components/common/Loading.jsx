import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...', size = 'md', className = '' }) {
  const sizeClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-sm text-[#94A3B8] ${className}`}
    >
      <Loader2 className={`${sizeClass} animate-spin text-[#38BDF8]`} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonBlock({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[#1B2740]/90 ${className}`}
    />
  );
}

export function ScoreboardSkeleton() {
  return (
    <div className="rounded-2xl border border-[#263449] bg-[#151F32] p-5 sm:p-6 shadow-card">
      <div className="flex items-center justify-between mb-5">
        <SkeletonBlock className="h-5 w-28" />
        <SkeletonBlock className="h-5 w-20" />
      </div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-11 w-11 rounded-xl" />
            <SkeletonBlock className="h-6 w-40" />
          </div>
          <SkeletonBlock className="h-12 w-36" />
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <SkeletonBlock className="h-14 w-20 rounded-xl" />
          <SkeletonBlock className="h-14 w-20 rounded-xl" />
          <SkeletonBlock className="h-14 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3 rounded-xl border border-[#263449]/70 bg-[#0B1120]/40 p-3">
          <SkeletonBlock className="h-9 w-9 rounded-lg shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-3/5" />
            <SkeletonBlock className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default LoadingSpinner;
