'use client';

/**
 * Small shared primitives. Kept in one file because each is a handful of lines
 * and they are always used together.
 */

/** Score pill. Colour tracks the same 90/80/70 boundaries the scorer uses. */
export function ScoreBadge({ score, size = 'md' }) {
  const tone =
    score >= 90 ? 'bg-accent-wash text-accent border-accent/30'
      : score >= 80 ? 'bg-info-wash text-info border-info/30'
        : score >= 70 ? 'bg-warn-wash text-warn border-warn/30'
          : 'bg-hover text-muted border-line';

  const dimensions = size === 'lg' ? 'h-12 w-12 text-base' : 'h-9 w-9 text-sm';

  return (
    <div
      className={`${dimensions} ${tone} shrink-0 rounded-lg border flex items-center justify-center font-semibold tabular-nums`}
      title={`Match score ${score}/100`}
    >
      {score}
    </div>
  );
}

const PRIORITY_TONE = {
  APPLY_NOW: 'bg-accent-wash text-accent border-accent/30',
  APPLY: 'bg-info-wash text-info border-info/30',
  REVIEW: 'bg-warn-wash text-warn border-warn/30',
  SKIP: 'bg-hover text-muted border-line',
};

const STATUS_TONE = {
  NEW: 'bg-info-wash text-info border-info/30',
  SHORTLISTED: 'bg-violet-wash text-violet border-violet/30',
  APPLY_NOW: 'bg-accent-wash text-accent border-accent/30',
  APPLIED: 'bg-accent-wash text-accent border-accent/30',
  OA: 'bg-violet-wash text-violet border-violet/30',
  INTERVIEW: 'bg-violet-wash text-violet border-violet/30',
  TECHNICAL_INTERVIEW: 'bg-violet-wash text-violet border-violet/30',
  HR: 'bg-violet-wash text-violet border-violet/30',
  OFFER: 'bg-accent-wash text-accent border-accent/30',
  REJECTED: 'bg-danger-wash text-danger border-danger/30',
  WITHDRAWN: 'bg-hover text-muted border-line',
  SKIPPED: 'bg-hover text-muted border-line',
  READY_FOR_REVIEW: 'bg-warn-wash text-warn border-warn/30',
  GENERATING: 'bg-info-wash text-info border-info/30',
  SUBMITTED_BY_HUMAN: 'bg-accent-wash text-accent border-accent/30',
  DISCARDED: 'bg-hover text-muted border-line',
  FAILED: 'bg-danger-wash text-danger border-danger/30',
  SUCCESS: 'bg-accent-wash text-accent border-accent/30',
  PARTIAL: 'bg-warn-wash text-warn border-warn/30',
  RUNNING: 'bg-info-wash text-info border-info/30',
  CANCELLED: 'bg-hover text-muted border-line',
};

export function StatusPill({ value, className = '', ...rest }) {
  if (!value) return null;
  const tone = STATUS_TONE[value] ?? PRIORITY_TONE[value] ?? 'bg-hover text-muted border-line';

  // ...rest so a caller can attach a `title`. Without it the prop was accepted
  // and silently dropped, which is worse than not accepting it.
  return (
    <span
      {...rest}
      className={`${tone} ${className} inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide`}
    >
      {value === 'RUNNING' && <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-soft" />}
      {value.replace(/_/g, ' ')}
    </span>
  );
}

export function Card({ children, className = '', ...rest }) {
  return (
    <div className={`rounded-xl border border-line bg-surface ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  ...rest
}) {
  const variants = {
    default: 'bg-raised border-line text-body hover:bg-hover hover:border-line-strong',
    primary: 'bg-accent text-canvas border-accent hover:bg-accent-dim font-medium',
    accent: 'bg-accent-wash border-accent/40 text-accent hover:bg-accent/20',
    danger: 'bg-transparent border-line text-muted hover:text-danger hover:border-danger/40',
    ghost: 'bg-transparent border-transparent text-secondary hover:bg-hover hover:text-body',
  };
  const sizes = {
    sm: 'px-2.5 py-1 text-xs',
    md: 'px-3.5 py-1.5 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };

  return (
    <button
      className={`${variants[variant]} ${sizes[size]} ${className} inline-flex items-center justify-center gap-1.5 rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Named so a blank screen never looks like a broken one. */
export function EmptyState({ title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <p className="text-sm font-medium text-secondary">{title}</p>
      {hint && <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className = '' }) {
  return (
    <span
      className={`${className} inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent`}
      aria-hidden="true"
    />
  );
}

/**
 * Error panel. `ApiError` with status 0 means the backend is not running, which
 * is the most common cause by a wide margin — so say that instead of showing a
 * generic network failure.
 */
export function ErrorPanel({ error, onRetry }) {
  if (!error) return null;
  const offline = error.status === 0;

  return (
    <Card className="border-danger/30 bg-danger-wash p-5">
      <p className="text-sm font-medium text-danger">
        {offline ? 'The agent API is not running' : 'Something went wrong'}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-secondary">{error.message}</p>
      {offline && (
        <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-[11px] text-muted">
          cd ~/Documents/Projects/jobhuntAgent{'\n'}npm run api
        </pre>
      )}
      {onRetry && (
        <Button size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

/** Skeleton rows, so loading does not collapse the layout. */
export function Skeleton({ rows = 3, className = '' }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-16 animate-pulse-soft rounded-xl border border-line bg-surface" />
      ))}
    </div>
  );
}

/** @param {string|null|undefined} iso */
export function relativeTime(iso) {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  const seconds = Math.round((Date.now() - then) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604_800) return `${Math.floor(seconds / 86_400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Salary display. Returns null when undisclosed — the caller decides how to
 * present that, and it must never render as "₹0".
 */
export function formatSalary(salary) {
  if (!salary) return null;
  if (!salary.min && !salary.max) return salary.raw || null;

  const symbol = salary.currency === 'USD' ? '$' : salary.currency === 'INR' ? '₹' : '';

  const compact = (value) => {
    if (salary.currency === 'INR') {
      const lpa = value / 100_000;
      return `${lpa % 1 === 0 ? lpa : lpa.toFixed(1)}L`;
    }
    return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);
  };

  const low = salary.min ? compact(salary.min) : null;
  const high = salary.max ? compact(salary.max) : null;
  const range = low && high && low !== high ? `${low}–${high}` : (low ?? high);

  return `${symbol}${range}${salary.period === 'month' ? '/mo' : ''}`;
}
