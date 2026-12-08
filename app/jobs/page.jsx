'use client';

import { Suspense, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import {
  Card, ScoreBadge, StatusPill, ErrorPanel, Skeleton, EmptyState, Button,
  relativeTime, formatSalary,
} from '@/components/ui.jsx';

/**
 * Every job the agent has ever seen.
 *
 * Triage is the working queue — the 70–89 band, one decision at a time. This is
 * the archive: everything, filterable, including the jobs that were skipped and
 * the ones that have since been delisted. It is where "what happened to that
 * Razorpay role?" gets answered.
 *
 * Filters live in the URL rather than in component state, so a filtered view is
 * a link — shareable with yourself across a restart, and back/forward work the
 * way they should.
 */

const PRIORITIES = ['APPLY_NOW', 'APPLY', 'REVIEW', 'SKIP'];

const STATUS_GROUPS = [
  { label: 'Open', value: 'NEW,SHORTLISTED,APPLY_NOW' },
  { label: 'Applied', value: 'APPLIED' },
  { label: 'In process', value: 'OA,INTERVIEW,TECHNICAL_INTERVIEW,HR' },
  { label: 'Closed', value: 'OFFER,REJECTED,WITHDRAWN,SKIPPED' },
];

const SORTS = [
  { label: 'Best match', value: 'score' },
  { label: 'Recently seen', value: 'recent' },
  { label: 'Company', value: 'company' },
];

export default function JobsPage() {
  // useSearchParams needs a Suspense boundary to keep this page statically
  // renderable; without it Next refuses to build.
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <JobsBrowser />
    </Suspense>
  );
}

function JobsBrowser() {
  const router = useRouter();
  const params = useSearchParams();

  const filters = useMemo(
    () => ({
      priority: params.get('priority') ?? '',
      status: params.get('status') ?? '',
      changeState: params.get('changeState') ?? '',
      q: params.get('q') ?? '',
      sort: params.get('sort') ?? 'score',
      page: Number(params.get('page') ?? 1),
    }),
    [params],
  );

  /**
   * Write a filter into the URL. Any change except paging resets to page 1 —
   * landing on page 4 of a three-page result is the classic way a filtered list
   * looks empty when it is not.
   */
  const setFilter = useCallback(
    (patch) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === '' || value === null || value === undefined) next.delete(key);
        else next.set(key, String(value));
      }
      if (!('page' in patch)) next.delete('page');
      router.replace(`/jobs${next.toString() ? `?${next}` : ''}`, { scroll: false });
    },
    [params, router],
  );

  const query = useMemo(() => {
    const out = { limit: 50, sort: filters.sort, page: filters.page };
    if (filters.priority) out.priority = filters.priority;
    if (filters.status) out.status = filters.status;
    if (filters.changeState) out.changeState = filters.changeState;
    if (filters.q) out.q = filters.q;
    return out;
  }, [filters]);

  const { data, error, loading, refetch } = useFetch(() => api.jobs(query), [query]);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  const jobs = data?.jobs ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };
  const filtered = Boolean(filters.priority || filters.status || filters.changeState || filters.q);
  const sourceLabel = data?.source_scope === 'linkedin-alerts' ? 'LinkedIn ' : '';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Jobs</h1>
          <p className="mt-1 text-sm text-muted">
            {loading && !data
              ? 'Loading…'
              : `${pagination.total.toLocaleString()} ${filtered ? 'matching' : 'tracked'} ${sourceLabel}job${
                  pagination.total === 1 ? '' : 's'
                }`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filters.sort}
            onChange={(event) => setFilter({ sort: event.target.value })}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-secondary outline-none hover:border-line-strong"
          >
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.replace('/jobs', { scroll: false })}
            >
              Clear filters
            </Button>
          )}
        </div>
      </header>

      {/* --- filters ------------------------------------------------------ */}
      <Card className="space-y-3 p-4">
        <input
          type="search"
          defaultValue={filters.q}
          placeholder="Search title, company or skill…"
          onKeyDown={(event) => {
            if (event.key === 'Enter') setFilter({ q: event.currentTarget.value.trim() });
          }}
          onBlur={(event) => {
            const value = event.currentTarget.value.trim();
            if (value !== filters.q) setFilter({ q: value });
          }}
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-body outline-none transition-colors placeholder:text-muted focus:border-line-strong"
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <FilterRow
            label="Priority"
            options={PRIORITIES.map((value) => ({ label: value.replace(/_/g, ' '), value }))}
            active={filters.priority}
            onChange={(priority) => setFilter({ priority })}
          />
          <FilterRow
            label="Status"
            options={STATUS_GROUPS}
            active={filters.status}
            onChange={(status) => setFilter({ status })}
          />
          <FilterRow
            label="Change"
            options={[
              { label: 'New', value: 'NEW' },
              { label: 'Updated', value: 'UPDATED' },
              { label: 'Closing soon', value: 'CLOSING_SOON' },
              { label: 'Delisted', value: 'REMOVED' },
            ]}
            active={filters.changeState}
            onChange={(changeState) => setFilter({ changeState })}
          />
        </div>
      </Card>

      {/* --- results ------------------------------------------------------ */}
      {loading && jobs.length === 0 ? (
        <Skeleton rows={6} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={filtered ? 'No jobs match those filters' : 'No jobs yet'}
          hint={
            filtered
              ? 'Try clearing a filter — skipped and delisted jobs are included here, so an empty result usually means the filters are too narrow.'
              : 'Run the agent to pull listings from the company boards and job APIs. Free sources only — it costs nothing.'
          }
          action={
            filtered ? (
              <Button size="sm" onClick={() => router.replace('/jobs', { scroll: false })}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="space-y-2">
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} />
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted">
              <Button
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setFilter({ page: pagination.page - 1 })}
              >
                ← Previous
              </Button>
              <span>
                Page {pagination.page} of {pagination.pages}
              </span>
              <Button
                size="sm"
                disabled={!pagination.has_more}
                onClick={() => setFilter({ page: pagination.page + 1 })}
              >
                Next →
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** One row of toggle chips. Clicking the active chip clears it. */
function FilterRow({ label, options, active, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
      {options.map((option) => {
        const on = active === option.value;
        return (
          <button
            key={option.value}
            onClick={() => onChange(on ? '' : option.value)}
            className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
              on
                ? 'border-info/40 bg-info-wash text-info'
                : 'border-line text-secondary hover:border-line-strong hover:text-body'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function JobRow({ job }) {
  const salary = formatSalary(job.salary);
  const official = job.sources?.find((source) => source.kind === 'ats');

  return (
    <Link href={`/jobs/${job.id}`} className="block">
      <Card className="flex items-center gap-4 p-4 transition-colors hover:border-line-strong hover:bg-raised">
        <ScoreBadge score={job.match_score} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-body">{job.title}</p>
          <p className="truncate text-xs text-secondary">
            {job.company}
            <span className="mx-1.5 text-line-strong">·</span>
            {job.remote ? 'Remote' : job.location || 'Location not stated'}
            {salary && (
              <>
                <span className="mx-1.5 text-line-strong">·</span>
                <span className="text-accent">{salary}</span>
              </>
            )}
            <span className="mx-1.5 text-line-strong">·</span>
            seen {relativeTime(job.last_seen)}
          </p>

          {job.matched_skills?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {job.matched_skills.slice(0, 5).map((skill) => (
                <span
                  key={skill}
                  className="rounded border border-accent/25 bg-accent-wash px-1.5 py-0.5 text-[10px] text-accent"
                >
                  {skill}
                </span>
              ))}
              {official && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] text-accent"
                  title="Applies on the company's own site"
                >
                  ✓ official link
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusPill value={job.status} />
          {job.change_state === 'REMOVED' && (
            <span className="text-[10px] text-muted">delisted</span>
          )}
          {job.has_tailoring && <span className="text-[10px] text-accent">tailored</span>}
        </div>
      </Card>
    </Link>
  );
}
