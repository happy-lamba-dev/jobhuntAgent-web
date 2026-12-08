'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api.js';
import { useFetch, usePolling } from '@/lib/hooks.js';

const LINKS = [
  { href: '/', label: 'Dashboard' },
  { href: '/jobs', label: 'Jobs' },
  { href: '/triage', label: 'Triage' },
  { href: '/queue', label: 'Review' },
  { href: '/inbox', label: 'Inbox' },
  { href: '/upskill', label: 'Upskill' },
  { href: '/resume', label: 'Resume' },
  { href: '/expand', label: 'Expand' },
  { href: '/profile', label: 'Profile' },
  { href: '/settings', label: 'Settings' },
];

/** Pages a signed-out visitor can open: no nav, and nothing polled. */
const BARE = ['/login', '/signup', '/guide'];

export function Nav() {
  const pathname = usePathname();
  if (BARE.includes(pathname)) return null;
  return <NavBar pathname={pathname} />;
}

function NavBar({ pathname }) {

  // A slow poll, purely so the "waiting for review" count and the provider dot
  // stay honest as you move around. This is a database read — it costs nothing.
  const { data, error } = usePolling(() => api.stats(), { intervalMs: 15_000 });

  const waiting = data?.headline?.awaiting_approval ?? 0;
  // Missing resume is a standing blocker, not an event — tailoring stays off
  // every run until it is provided, so the nav carries the reminder.
  const needsResume = Boolean(data) && data.resume?.present === false;
  const needsProfile = (data?.profile?.gaps?.length ?? 0) > 0;
  const { data: me } = useFetch(() => api.me());
  const running = Boolean(data?.runs?.active_run_id);
  const providers = data?.llm ?? [];
  const activeProvider = providers.find((provider) => provider.available);
  const anyProvider = providers.some((provider) => provider.enabled);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-6 px-5 py-3">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-wash text-accent">
            ◆
          </span>
          Job Hunt Agent
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          {LINKS.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  active ? 'bg-hover text-body' : 'text-secondary hover:text-body'
                }`}
              >
                {link.label}
                {link.href === '/queue' && waiting > 0 && (
                  <span className="ml-1.5 rounded bg-warn-wash px-1.5 py-px text-[10px] font-medium text-warn tabular-nums">
                    {waiting}
                  </span>
                )}
                {link.href === '/profile' && needsProfile && (
                  <span
                    className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-warn align-middle"
                    title="Your profile is incomplete — jobs are scored against it"
                  />
                )}
                {link.href === '/resume' && needsResume && (
                  <span
                    className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-warn align-middle"
                    title="No master resume yet — the agent cannot prepare applications"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-[11px]">
          {running && (
            <span className="flex items-center gap-1.5 text-info">
              <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-soft" />
              run in progress
            </span>
          )}

          {/* Which provider is carrying the load right now. */}
          {!error && providers.length > 0 && (
            <Link href="/settings" className="flex items-center gap-1.5 text-muted hover:text-body">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeProvider ? 'bg-accent' : anyProvider ? 'bg-warn' : 'bg-line-strong'
                }`}
              />
              {activeProvider ? activeProvider.provider : anyProvider ? 'all cooling down' : 'no llm'}
            </Link>
          )}

          {error && error.status !== 401 && <span className="text-danger">api offline</span>}

          {me?.user && <AccountMenu user={me.user} />}
        </div>
      </div>
    </header>
  );
}

function AccountMenu({ user }) {
  const signOut = async () => {
    try {
      await api.logout();
    } finally {
      window.location.replace('/login');
    }
  };

  return (
    <details className="relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1 text-secondary hover:bg-hover hover:text-body"
        title={user.email}
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-info-wash text-[10px] font-semibold text-info">
          {user.name.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <span className="max-w-24 truncate">{user.name.split(' ')[0]}</span>
        {user.is_admin && <span className="rounded bg-hover px-1 text-[9px] text-muted">admin</span>}
      </summary>
      <div className="absolute right-0 mt-1 w-52 rounded-lg border border-line bg-surface p-1 shadow-lg">
        <p className="truncate px-2.5 py-1.5 text-[11px] text-muted">{user.email}</p>
        <Link href="/profile" className="block rounded-md px-2.5 py-1.5 text-xs text-body hover:bg-hover">
          Profile &amp; connections
        </Link>
        <Link href="/guide" className="block rounded-md px-2.5 py-1.5 text-xs text-body hover:bg-hover">
          User guide
        </Link>
        <button onClick={signOut} className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs text-body hover:bg-hover">
          Sign out
        </button>
      </div>
    </details>
  );
}
