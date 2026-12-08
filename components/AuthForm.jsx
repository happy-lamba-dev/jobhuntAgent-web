'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api.js';
import { Button, Card, Spinner } from '@/components/ui.jsx';

/**
 * Shared shell for /login and /signup. Both end the same way: the API sets an
 * httpOnly session cookie and we go to wherever the person was headed.
 */

export const inputClass =
  'w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-body placeholder:text-muted focus:border-line-strong focus:outline-none aria-[invalid=true]:border-danger aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/30';

/** Only same-site paths, so ?next= cannot bounce someone to another website. */
function destination() {
  const next = new URLSearchParams(window.location.search).get('next') ?? '/';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-secondary">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-relaxed text-muted">{hint}</span>}
    </label>
  );
}

export function AuthShell({ title, subtitle, children, footer }) {
  // Already signed in (e.g. a bookmarked /login)? Skip the form.
  useEffect(() => {
    api.me().then(() => window.location.replace(destination())).catch(() => {});
  }, []);

  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-wash text-lg text-accent">
            ◆
          </span>
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        <Card className="p-5">{children}</Card>
        <p className="mt-4 text-center text-xs text-muted">{footer}</p>
      </div>
    </div>
  );
}

/**
 * @param {{submit: () => Promise<any>, label: string, children: React.ReactNode}} props
 */
export function AuthForm({ submit, label, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submit();
      // A full navigation, so every component starts fresh as the new user.
      window.location.replace(destination());
    } catch (caught) {
      setError(caught.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {children}
      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger-wash px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
        {busy && <Spinner />}
        {label}
      </Button>
    </form>
  );
}

export { Link };
