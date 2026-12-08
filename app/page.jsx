'use client';

import Link from 'next/link';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import { RunButton } from '@/components/RunButton.jsx';
import {
  Card, ScoreBadge, StatusPill, ErrorPanel, Skeleton, EmptyState, Button, relativeTime,
} from '@/components/ui.jsx';

/**
 * Dashboard — the "where does the hunt stand" screen.
 *
 * Everything here comes from a single /api/stats call, which does its
 * aggregations in parallel server-side. Six tiles fetched separately would mean
 * six round trips and six spinners on every page load.
 */
export default function DashboardPage() {
  const { data, error, loading, refetch } = useFetch(() => api.stats());

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton rows={2} />
        <Skeleton rows={4} />
      </div>
    );
  }

  const { headline, runs, top_opportunities: top, jobs, resume, profile } = data;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            {jobs.total} jobs tracked · {jobs.new_this_week} found this week · average score{' '}
            {jobs.average_score}
          </p>
        </div>
        <RunButton activeRunId={runs.active_run_id} onComplete={refetch} />
      </header>

      {/*
        Without a resume the agent still finds and scores jobs but prepares no
        applications, which otherwise looks like a silent failure. Say so, at
        the top, until it is dealt with.
      */}
      {/* A new account has no skills or target titles yet, so nothing can be scored. */}
      {profile?.gaps?.length > 0 && (
        <Card className="border-info/30 bg-info-wash p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-info">Set up your profile to start finding jobs</p>
              <p className="mt-0.5 text-xs leading-relaxed text-secondary">
                Jobs are scored against your skills, target titles and locations. Still needed: {profile.gaps.join(', ')}.
              </p>
            </div>
            <Link href="/profile">
              <Button variant="primary" size="sm">Open profile</Button>
            </Link>
          </div>
        </Card>
      )}

      {resume && !resume.present && (
        <Card className="border-warn/30 bg-warn-wash p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-warn">Add your resume to unlock applications</p>
              <p className="mt-0.5 text-xs leading-relaxed text-secondary">
                Runs will keep finding and scoring jobs without it — but every tailored resume and
                cover letter is grounded in your master resume, so none can be prepared until you
                provide one.
              </p>
            </div>
            <Link href="/resume">
              <Button variant="primary" size="sm">Add resume</Button>
            </Link>
          </div>
        </Card>
      )}

      {/* --- metrics ------------------------------------------------------ */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total jobs" value={headline.total_jobs} />
        <Stat label="Apply now" value={headline.apply_now} tone="accent" href="/jobs?priority=APPLY_NOW" />
        <Stat label="In triage" value={headline.in_triage} tone="warn" href="/triage" />
        <Stat
          label="Awaiting you"
          value={headline.awaiting_approval}
          tone={headline.awaiting_approval > 0 ? 'warn' : 'default'}
          href="/queue"
        />
        <Stat label="Applied" value={headline.applied} tone="info" />
        <Stat label="Interviewing" value={headline.interviewing} tone="violet" />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* --- top opportunities ----------------------------------------- */}
        <section className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Top opportunities</h2>
            <Link href="/triage" className="text-xs text-muted hover:text-body">
              Open triage →
            </Link>
          </div>

          {top.length === 0 ? (
            <EmptyState
              title="Nothing scored above 90 yet"
              hint="Run the agent to pull in listings from the company boards and job APIs. Free sources only — it costs nothing."
            />
          ) : (
            <div className="space-y-2">
              {top.map((job) => (
                <Card key={job.id} className="flex items-center gap-3 p-3 transition-colors hover:bg-raised">
                  <ScoreBadge score={job.match_score} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-body">{job.title}</p>
                    <p className="truncate text-xs text-secondary">
                      {job.company}
                      <span className="mx-1.5 text-line-strong">·</span>
                      {job.remote ? 'Remote' : job.location || '—'}
                    </p>
                  </div>
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs text-secondary transition-colors hover:bg-hover hover:text-body"
                  >
                    Open ↗
                  </a>
                </Card>
              ))}
            </div>
          )}

          {headline.awaiting_approval > 0 && (
            <Card className="mt-4 border-warn/30 bg-warn-wash p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-warn">
                    {headline.awaiting_approval} application
                    {headline.awaiting_approval > 1 ? 's are' : ' is'} ready for you
                  </p>
                  <p className="mt-0.5 text-xs text-secondary">
                    Materials are prepared. You review and submit them yourself — the agent never does.
                  </p>
                </div>
                <Link href="/queue">
                  <Button variant="primary" size="sm">Review</Button>
                </Link>
              </div>
            </Card>
          )}
        </section>

        {/* --- run history ------------------------------------------------ */}
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-medium">Recent runs</h2>
          {runs.recent.length === 0 ? (
            <EmptyState title="No runs yet" hint="Press Run agent to start the first one." />
          ) : (
            <div className="space-y-2">
              {runs.recent.map((run) => (
                <RunRow key={run.id} run={run} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = 'default', href }) {
  const tones = {
    default: 'text-body',
    accent: 'text-accent',
    warn: 'text-warn',
    info: 'text-info',
    violet: 'text-violet',
  };

  const content = (
    <Card className={`p-3.5 ${href ? 'transition-colors hover:bg-raised hover:border-line-strong' : ''}`}>
      <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tones[tone]}`}>{value}</p>
    </Card>
  );

  return href ? <Link href={href}>{content}</Link> : content;
}

function RunRow({ run }) {
  const failedSources = run.per_source.filter((source) => !source.ok);

  return (
    <Card className="p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusPill value={run.status} />
          <span className="text-[11px] text-muted">{run.trigger}</span>
        </div>
        <span className="text-[11px] text-muted">{relativeTime(run.started_at)}</span>
      </div>

      <p className="mt-2 text-xs text-secondary tabular-nums">
        {run.counts.discovered ?? 0} found
        <span className="mx-1 text-line-strong">·</span>
        {run.counts.duplicates_collapsed ?? 0} deduped
        <span className="mx-1 text-line-strong">·</span>
        {run.counts.inserted ?? 0} new
        <span className="mx-1 text-line-strong">·</span>
        {Math.round((run.duration_ms ?? 0) / 1000)}s
      </p>

      {/* Per-source outcome — one dead board must be visible, not silent. */}
      {run.per_source.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {run.per_source.map((source) => (
            <span
              key={source.id}
              title={source.ok ? `${source.kept} kept of ${source.fetched}` : source.error}
              className={`rounded px-1.5 py-px text-[10px] ${
                source.ok ? 'bg-hover text-muted' : 'bg-danger-wash text-danger'
              }`}
            >
              {source.id}
              {source.ok ? ` ${source.kept}` : ' ✕'}
            </span>
          ))}
        </div>
      )}

      {failedSources.length > 0 && (
        <p className="mt-1.5 text-[11px] text-muted">
          {failedSources.length} source{failedSources.length > 1 ? 's' : ''} failed — the run continued
          without {failedSources.length > 1 ? 'them' : 'it'}.
        </p>
      )}

      {run.llm_degraded && (
        <p className="mt-1.5 text-[11px] text-warn">
          Tailoring deferred — no provider was available.
        </p>
      )}

      {run.llm_usage.length > 0 && (
        <p className="mt-1.5 text-[11px] text-muted">
          {run.llm_usage
            .map((usage) => `${usage.provider} ${usage.requests}×`)
            .join(' · ')}
        </p>
      )}
    </Card>
  );
}
