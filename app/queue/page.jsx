'use client';

import Link from 'next/link';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import {
  Card, ScoreBadge, StatusPill, ErrorPanel, Skeleton, EmptyState, Button, relativeTime,
} from '@/components/ui.jsx';

/**
 * The review queue — applications the agent has prepared and is waiting on you
 * for.
 *
 * Nothing on this page can submit anything. It lists what is ready; the actual
 * decision happens one level down, on the review screen.
 */
export default function QueuePage() {
  const { data, error, loading, refetch } = useFetch(() => api.queue());

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  const entries = data?.queue ?? [];
  const counts = data?.counts ?? {};
  /** Approved, but the materials have not been generated yet. */
  const pending = counts.GENERATING ?? 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Ready for review</h1>
        <p className="mt-1 text-sm text-muted">
          Prepared applications waiting on you.
        </p>
      </header>

      {/*
        The safety notice is a standing part of the page, not a one-time toast.
        Anyone landing here should know immediately who does the submitting.
      */}
      <Card className="border-info/25 bg-info-wash p-4">
        <p className="text-sm font-medium text-info">You submit these, not the agent</p>
        <p className="mt-1 text-xs leading-relaxed text-secondary">
          The agent prepares a tailored resume, a cover letter and draft answers, then stops. It
          cannot open a form, fill a field, or press submit — there is no code path that does. You
          open the company&apos;s own application page, submit it yourself, and mark it here
          afterwards so the tracker stays accurate.
        </p>
      </Card>

      {loading && entries.length === 0 ? (
        <Skeleton rows={3} />
      ) : entries.length === 0 ? (
        /*
         * "Nothing waiting" is only true when nothing is queued at all.
         *
         * Approving a job creates its queue entry in GENERATING and stops —
         * the API never calls a model, so the materials are written by the next
         * agent run. Showing "nothing waiting" in that gap told people their
         * approval had vanished, which is the one thing it must not do.
         */
        pending > 0 ? (
          <EmptyState
            title={`${pending} application${pending > 1 ? 's' : ''} queued — not prepared yet`}
            hint={
              'Your approval was saved. Writing the tailored resume and cover letter costs ' +
              'tokens, so it happens during an agent run rather than on a page click — the ' +
              'dashboard stays free to browse. Start a run and they will appear here.'
            }
            action={
              <Link href="/">
                <Button variant="primary" size="sm">Go to dashboard and run the agent</Button>
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Nothing waiting"
            hint="When a job scores 90+, or you approve one from triage, the agent prepares the application on its next run and it lands here."
            action={
              <Link href="/triage" className="text-xs text-info hover:underline">
                Go to triage →
              </Link>
            }
          />
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs text-muted">
            <span>{entries.length} ready</span>
            {counts.GENERATING > 0 && (
              <>
                <span className="text-line-strong">·</span>
                <span className="text-info">{counts.GENERATING} being prepared</span>
              </>
            )}
            {counts.SUBMITTED_BY_HUMAN > 0 && (
              <>
                <span className="text-line-strong">·</span>
                <span className="text-accent">{counts.SUBMITTED_BY_HUMAN} submitted by you</span>
              </>
            )}
            {counts.FAILED > 0 && (
              <>
                <span className="text-line-strong">·</span>
                <span className="text-danger">{counts.FAILED} failed to generate</span>
              </>
            )}
          </div>

          <div className="space-y-2">
            {entries.map((entry) => (
              <Link key={entry.id} href={`/queue/${entry.id}`} className="block">
                <Card className="flex items-center gap-4 p-4 transition-colors hover:border-line-strong hover:bg-raised">
                  <ScoreBadge score={entry.match_score} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-body">{entry.title}</p>
                    <p className="truncate text-xs text-secondary">
                      {entry.company}
                      {entry.location && (
                        <>
                          <span className="mx-1.5 text-line-strong">·</span>
                          {entry.location}
                        </>
                      )}
                      <span className="mx-1.5 text-line-strong">·</span>
                      prepared {relativeTime(entry.created_at)}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {entry.unanswered_count > 0 && (
                        <span className="rounded border border-warn/30 bg-warn-wash px-1.5 py-0.5 text-warn">
                          {entry.unanswered_count} question
                          {entry.unanswered_count > 1 ? 's' : ''} need you
                        </span>
                      )}
                      {entry.issue_count > 0 && (
                        <span className="rounded border border-line px-1.5 py-0.5 text-muted">
                          {entry.issue_count} thing{entry.issue_count > 1 ? 's' : ''} to check
                        </span>
                      )}
                      {entry.generated_by && (
                        <span className="text-muted">
                          written by {entry.generated_by.provider}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusPill value={entry.status} />
                    <span className="text-xs text-info">Review →</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
