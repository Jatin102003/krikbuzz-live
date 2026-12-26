import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorMessage({
  message,
  title = null,
  onRetry = null,
  retryLabel = 'Retry',
  compact = false,
  className = '',
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 ${
        compact ? 'px-3 py-2 text-xs' : 'p-3.5 text-sm'
      } ${className}`}
    >
      <AlertCircle className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 text-red-400 mt-0.5`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-red-300">{title}</p>}
        <p className={title ? 'mt-0.5 text-red-200/90 break-words' : 'break-words'}>{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-200 transition hover:bg-red-500/20"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
