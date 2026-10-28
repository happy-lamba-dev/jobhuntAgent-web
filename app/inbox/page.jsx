'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api.js';
import { useFetch, useMutation } from '@/lib/hooks.js';
import { Button, Card, EmptyState, ErrorPanel, Skeleton, StatusPill, relativeTime } from '@/components/ui.jsx';
import { TaskPanel } from '@/components/TaskPanel.jsx';

/**
 * Inbox: status changes Gmail sync found in employer emails.
 *
 * Every row is a proposal. A job only moves when you press Approve here, and it
 * is recorded as your action. The sync never touches your mailbox: it reads it
 * read-only and changes nothing there.
 */

const SIGNAL_LABEL = {
  ack: 'Application received',
  assessment: 'Assessment',
  interview: 'Interview',
  technical_interview: 'Technical interview',
  hr: 'HR round',
  offer: 'Offer',
  rejection: 'Rejection',
  none: 'No signal',
};

export default function InboxPage() {
  const integrations = useFetch(() => api.integrations());
  const signals = useFetch(() => api.mailSignals('pending,review,unmatched'));
  const lastSync = useFetch(() => api.latestTask('gmail-sync'));

  const error = integrations.error ?? signals.error;
  if (error) return <ErrorPanel error={error} onRetry={() => { integrations.refetch(); signals.refetch(); }} />;

  const configured = integrations.data?.gmail?.configured;
  const list = signals.data?.signals ?? [];
  const pending = list.filter((s) => s.status === 'pending');
  const review = list.filter((s) => s.status === 'review');
  const unmatched = list.filter((s) => s.status === 'unmatched');
  const stale = lastSync.data?.successful?.result?.stale ?? [];

  const refresh = () => {
    signals.refetch();
    lastSync.refetch();
    integrations.refetch();
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold tracking-tight">Inbox</h1>
        <p className="mt-1 text-sm text-secondary">
          Interview invites, assessments, offers and rejections found in Gmail. Nothing changes until you approve it.
        </p>
      </header>

      {integrations.data && !configured && (
        <Card className="p-4 text-xs leading-relaxed text-secondary">
          <p className="text-sm font-medium text-body">Connect Gmail</p>
          <ol className="mt-2 list-decimal space-y-1 pl-4">
            <li>Turn on 2-Step Verification for your Google account.</li>
            <li>Create an app password: Google Account → Security → App passwords.</li>
            <li>
              Add <code className="font-mono">GMAIL_USER</code> and <code className="font-mono">GMAIL_APP_PASSWORD</code> to the
              backend&apos;s <code className="font-mono">.env</code>, then restart the API.
            </li>
          </ol>
          <p className="mt-2 text-muted">The sync opens your mailbox read-only. It never sends, labels, moves or deletes mail.</p>
        </Card>
      )}

      <TaskPanel
        type="gmail-sync"
        label="Sync Gmail"
        disabled={!configured}
        hint={`Looks at mail since the last sync${integrations.data?.gmail?.last_sync ? ` (${relativeTime(integrations.data.gmail.last_sync)})` : ' (or the last 30 days)'} for replies about your open applications. Claude classifies each one from its full text.`}
        onDone={refresh}
      />

      {signals.loading && !signals.data && <Skeleton rows={3} />}

      <section>
        <h2 className="mb-3 text-sm font-medium">Proposed changes {pending.length > 0 && <span className="text-muted">({pending.length})</span>}</h2>
        {pending.length === 0 ? (
          <EmptyState title="Nothing to approve" hint="Run a sync to check for new replies." />
        ) : (
          <div className="space-y-3">
            {pending.map((signal) => <SignalCard key={signal.id} signal={signal} onDone={refresh} approvable />)}
          </div>
        )}
      </section>

      {review.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Needs your decision</h2>
          <p className="mb-3 text-xs text-muted">These contradict what is already recorded. Update the job by hand if they are right.</p>
          <div className="space-y-3">
            {review.map((signal) => <SignalCard key={signal.id} signal={signal} onDone={refresh} />)}
          </div>
        </section>
      )}

      {stale.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">No reply in 30+ days</h2>
          <Card className="divide-y divide-line">
            {stale.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="flex items-center justify-between gap-3 p-3 text-xs hover:bg-hover">
                <span className="text-body">{job.title} @ {job.company}</span>
                <span className="text-muted">{job.status} · last activity {relativeTime(job.last_activity)}</span>
              </Link>
            ))}
          </Card>
        </section>
      )}

      {unmatched.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Couldn&apos;t match to an application</h2>
          <Card className="divide-y divide-line">
            {unmatched.slice(0, 30).map((signal) => (
              <div key={signal.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate text-body">{signal.subject || '(no subject)'}</p>
                  <p className="truncate text-muted">{signal.from} · {relativeTime(signal.date)}</p>
                </div>
                <DismissButton id={signal.id} onDone={refresh} />
              </div>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

function SignalCard({ signal, onDone, approvable = false }) {
  const { run, pending } = useMutation();
  const [failure, setFailure] = useState(null);

  const act = async (action) => {
    setFailure(null);
    try {
      await run(action);
      onDone();
    } catch (error) {
      setFailure(error.message);
      onDone();
    }
  };

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-body">
            <Link href={`/jobs/${signal.job_id}`} className="hover:underline">{signal.title} @ {signal.company}</Link>
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
            <span>{SIGNAL_LABEL[signal.signal] ?? signal.signal}</span>
            {signal.proposed_status && (
              <>
                <StatusPill value={signal.current_status} />
                <span className="text-muted">→</span>
                <StatusPill value={signal.proposed_status} />
              </>
            )}
          </div>
          <p className="text-xs text-muted">
            &ldquo;{signal.subject}&rdquo; · {signal.from} · {relativeTime(signal.date)}
          </p>
          {signal.evidence && <p className="text-xs italic text-secondary">&ldquo;{signal.evidence}&rdquo;</p>}
          {signal.reason && <p className="text-xs text-warn">{signal.reason}</p>}
          {signal.signal === 'offer' && approvable && (
            <p className="text-xs text-warn">Approving records the offer. Accepting or declining it is up to you.</p>
          )}
          {signal.current_status === 'APPLY_NOW' && approvable && (
            <p className="text-xs text-muted">This also marks the application as submitted, dated from this email.</p>
          )}
          {failure && <p className="text-xs text-danger">{failure}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => api.skipMailSignal(signal.id))}>
            {approvable ? 'Skip' : 'Dismiss'}
          </Button>
          {approvable && (
            <Button size="sm" variant="primary" disabled={pending} onClick={() => act(() => api.approveMailSignal(signal.id))}>
              Approve
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function DismissButton({ id, onDone }) {
  const { run, pending } = useMutation();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => api.skipMailSignal(id)).then(onDone, onDone)}>
      Dismiss
    </Button>
  );
}
