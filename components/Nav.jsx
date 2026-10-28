'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api.js';
import { usePolling } from '@/lib/hooks.js';

const LINKS = [
  { href: '/', label: 'Dashboard' },
  { href: '/jobs', label: 'Jobs' },
  { href: '/triage', label: 'Triage' },
  { href: '/queue', label: 'Review' },
  { href: '/inbox', label: 'Inbox' },
  { href: '/upskill', label: 'Upskill' },
  { href: '/resume', label: 'Resume' },
  { href: '/expand', label: 'Expand' },
  { href: '/settings', label: 'Settings' },
];

export function Nav() {
  const pathname = usePathname();

  // A slow poll, purely so the "waiting for review" count and the provider dot
  // stay honest as you move around. This is a database read — it costs nothing.
  const { data, error } = usePolling(() => api.stats(), { intervalMs: 15_000 });

  const waiting = data?.headline?.awaiting_approval ?? 0;
  // Missing resume is a standing blocker, not an event — tailoring stays off
  // every run until it is provided, so the nav carries the reminder.
  const needsResume = Boolean(data) && data.resume?.present === false;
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

        <nav className="flex items-center gap-1">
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

          {error && <span className="text-danger">api offline</span>}
        </div>
      </div>
    </header>
  );
}
