'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch, useKeyboard, useMutation } from '@/lib/hooks.js';
import { JobCard } from '@/components/JobCard.jsx';
import { ErrorPanel, Skeleton, EmptyState, Button, Card } from '@/components/ui.jsx';

/**
 * The triage feed — jobs scoring 70–89.
 *
 * This is the band the scorer was not confident enough to decide alone: good
 * enough to be worth a look, not good enough to auto-promote. It is also the
 * highest-volume screen in the app, so two things matter:
 *
 *   - decisions apply optimistically, with rollback if the write fails. Waiting
 *     on a round trip for each of thirty jobs would make this feel like wading.
 *   - it is fully keyboard-drivable: j/k to move, a to approve, s to skip.
 */
export default function TriagePage() {
  const [sort, setSort] = useState('score');
  const { data, error, loading, refetch } = useFetch(() => api.triage({ sort }), [sort]);

  const [jobs, setJobs] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [decisions, setDecisions] = useState([]);
  const { run } = useMutation();

  useEffect(() => {
    if (data?.jobs) {
      setJobs(data.jobs);
      setCursor(0);
    }
  }, [data]);

  /**
   * Remove a job from the feed immediately, restoring it if the write fails.
   * @param {string} id
   * @param {() => Promise<any>} action
   * @param {string} label
   */
  const decide = useCallback(
    async (id, action, label) => {
      const index = jobs.findIndex((job) => job.id === id);
      if (index === -1) return;

      const job = jobs[index];
      const snapshot = jobs;

      setBusyId(id);
      setJobs((current) => current.filter((entry) => entry.id !== id));
      setCursor((current) => Math.min(current, Math.max(0, snapshot.length - 2)));

      try {
        await run(action, () => setJobs(snapshot));
        setDecisions((current) => [{ id, label, title: job.title, company: job.company }, ...current].slice(0, 5));
      } catch {
        // Rollback already happened; the error surfaces on the card list below.
      } finally {
        setBusyId(null);
      }
    },
    [jobs, run],
  );

  const approve = useCallback((job) => decide(job.id, () => api.approveJob(job.id), 'approved'), [decide]);
  const skip = useCallback(
    (job) => decide(job.id, () => api.setJobStatus(job.id, 'SKIPPED', 'Skipped from triage'), 'skipped'),
    [decide],
  );

  useKeyboard(
    {
      j: () => setCursor((current) => Math.min(current + 1, jobs.length - 1)),
      k: () => setCursor((current) => Math.max(current - 1, 0)),
      ArrowDown: () => setCursor((current) => Math.min(current + 1, jobs.length - 1)),
      ArrowUp: () => setCursor((current) => Math.max(current - 1, 0)),
      a: () => jobs[cursor] && approve(jobs[cursor]),
      s: () => jobs[cursor] && skip(jobs[cursor]),
      o: () => jobs[cursor] && window.open(jobs[cursor].url, '_blank', 'noopener'),
    },
    jobs.length > 0,
  );

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Triage</h1>
          <p className="mt-1 text-sm text-muted">
            Jobs scoring 70–89 — strong enough to consider, not strong enough to auto-approve.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['score', 'recent', 'company'].map((option) => (
            <button
              key={option}
              onClick={() => setSort(option)}
              className={`rounded-lg px-2.5 py-1 text-xs transition-colors ${
                sort === option ? 'bg-hover text-body' : 'text-muted hover:text-body'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </header>

      <Card className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-2.5 text-[11px] text-muted">
        <Shortcut keys="j / k" label="move" />
        <Shortcut keys="a" label="approve" />
        <Shortcut keys="s" label="skip" />
        <Shortcut keys="o" label="open listing" />
        <span className="ml-auto">
          Approving queues the application for tailoring — it does not apply.
        </span>
      </Card>

      {decisions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {decisions.map((decision) => (
            <span
              key={decision.id}
              className={`rounded-md border px-2 py-0.5 text-[11px] ${
                decision.label === 'approved'
                  ? 'border-accent/30 bg-accent-wash text-accent'
                  : 'border-line bg-hover text-muted'
              }`}
            >
              {decision.label} · {decision.company}
            </span>
          ))}
        </div>
      )}

      {loading && jobs.length === 0 ? (
        <Skeleton rows={5} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="Triage is clear"
          hint="Nothing is sitting between 70 and 89 right now. Run the agent to pull in new listings, or check the dashboard for jobs that already scored above 90."
          action={
            <Button variant="primary" size="sm" onClick={refetch}>
              Refresh
            </Button>
          }
        />
      ) : (
        <>
          <p className="text-xs text-muted">
            {jobs.length} to review
            {cursor < jobs.length && <span className="ml-2">· {cursor + 1} of {jobs.length}</span>}
          </p>

          <div className="space-y-2">
            {jobs.map((job, index) => (
              <JobCard
                key={job.id}
                job={job}
                selected={index === cursor}
                busy={busyId === job.id}
                onSelect={() => setCursor(index)}
                onApprove={() => approve(job)}
                onSkip={() => skip(job)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Shortcut({ keys, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-secondary">
        {keys}
      </kbd>
      {label}
    </span>
  );
}
