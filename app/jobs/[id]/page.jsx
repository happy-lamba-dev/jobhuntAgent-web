'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api.js';
import { useFetch, useMutation } from '@/lib/hooks.js';
import {
  Card, ScoreBadge, StatusPill, ErrorPanel, Skeleton, Button, Spinner,
  relativeTime, formatSalary,
} from '@/components/ui.jsx';

/**
 * One job, in full.
 *
 * Two things this page is careful about. The score is shown broken down rather
 * than as a single number, because "82" is not a reason and the whole point of
 * a deterministic scorer is that its reasoning can be inspected. And the apply
 * link is the company's own URL wherever dedupe found one — the job board entry
 * is listed underneath as provenance, not as the thing to click.
 */

/** Every status the API accepts. Illegal moves are rejected server-side with an
 *  explanation, so the list stays honest rather than second-guessing the
 *  state machine in two places. */
const STATUSES = [
  'NEW', 'SHORTLISTED', 'APPLY_NOW', 'APPLIED', 'OA', 'INTERVIEW',
  'TECHNICAL_INTERVIEW', 'HR', 'OFFER', 'REJECTED', 'WITHDRAWN', 'SKIPPED',
];

const BREAKDOWN_LABELS = {
  skills: 'Skills match',
  experience: 'Experience fit',
  role: 'Role fit',
  location: 'Location',
  company_quality: 'Company',
  growth: 'Growth / pay',
};

export default function JobDetailPage({ params }) {
  const { id } = use(params);
  const { data, error, loading, refetch } = useFetch(() => api.job(id), [id]);
  const { run, pending } = useMutation();
  const [failure, setFailure] = useState(null);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;
  if (loading && !data) return <Skeleton rows={6} />;
  if (!data) return null;

  const { job, queue_entry: queueEntry, score_weights: weights } = data;
  const salary = formatSalary(job.salary);
  const official = job.sources?.find((source) => source.kind === 'ats');

  const changeStatus = async (status) => {
    setFailure(null);
    try {
      await run(() => api.setJobStatus(id, status));
      refetch();
    } catch (caught) {
      // A rejected transition is a 409 whose message names what was allowed.
      setFailure(caught.message);
    }
  };

  const approve = async () => {
    setFailure(null);
    try {
      await run(() => api.approveJob(id));
      refetch();
    } catch (caught) {
      setFailure(caught.message);
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/jobs" className="text-xs text-muted hover:text-body">
        ← All jobs
      </Link>

      {/* --- header ------------------------------------------------------- */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-4">
          <ScoreBadge score={job.match_score} size="lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">{job.title}</h1>
            <p className="mt-1 text-sm text-secondary">
              {job.company}
              <span className="mx-1.5 text-line-strong">·</span>
              {job.remote ? 'Remote' : job.location || 'Location not stated'}
              {salary ? (
                <>
                  <span className="mx-1.5 text-line-strong">·</span>
                  <span className="text-accent">{salary}</span>
                </>
              ) : (
                <>
                  <span className="mx-1.5 text-line-strong">·</span>
                  <span className="text-muted">salary not disclosed</span>
                </>
              )}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusPill value={job.status} />
              <StatusPill value={job.priority} />
              {job.change_state === 'NEW' && <StatusPill value="NEW" />}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <a href={job.url} target="_blank" rel="noopener noreferrer">
            <Button variant="primary" size="md">
              {official ? 'Apply on company site ↗' : 'Open listing ↗'}
            </Button>
          </a>
        </div>
      </header>

      {failure && (
        <Card className="border-danger/30 bg-danger-wash p-4">
          <p className="text-xs leading-relaxed text-danger">{failure}</p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* --- description ---------------------------------------------- */}
        <section className="space-y-6 lg:col-span-3">
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-medium">Description</h2>
            {job.description ? (
              <div className="max-h-[36rem] overflow-y-auto whitespace-pre-wrap text-[13px] leading-relaxed text-secondary">
                {job.description}
              </div>
            ) : (
              <p className="text-xs text-muted">
                The source did not provide a description. It is recorded as a gap rather than
                guessed at, which is also why this job may score lower than it deserves.
              </p>
            )}
          </Card>

          {job.tailoring && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-medium">Match analysis</h2>
                <span className="text-[11px] text-muted">
                  {job.tailoring.provider} · {relativeTime(job.tailoring.generated_at)}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-secondary">
                {job.tailoring.match_analysis}
              </p>

              {job.tailoring.recommended_edits?.length > 0 && (
                <>
                  <h3 className="mt-4 mb-2 text-xs font-medium text-body">Suggested resume edits</h3>
                  <ul className="space-y-1.5 text-[13px] leading-relaxed text-secondary">
                    {job.tailoring.recommended_edits.map((edit, index) => (
                      <li key={index} className="flex gap-2">
                        <span className="text-muted">·</span>
                        {edit}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          )}

          {job.interview_prep && <InterviewPrep prep={job.interview_prep} />}

          {job.status_history?.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-medium">History</h2>
              <ol className="space-y-2 text-xs">
                {job.status_history.map((event, index) => (
                  <li key={index} className="flex flex-wrap items-center gap-2">
                    <span className="text-muted">{relativeTime(event.at)}</span>
                    <span className="text-secondary">
                      {event.from} → <span className="text-body">{event.to}</span>
                    </span>
                    <span className="rounded bg-hover px-1.5 py-px text-[10px] text-muted">
                      {event.actor}
                    </span>
                    {event.note && <span className="text-muted">{event.note}</span>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </section>

        {/* --- sidebar --------------------------------------------------- */}
        <aside className="space-y-4 lg:col-span-2">
          {/* Score breakdown — the reason behind the number. */}
          {job.score_breakdown && (
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-medium">Why {job.match_score}</h2>
              <div className="space-y-2">
                {Object.entries(BREAKDOWN_LABELS).map(([key, label]) => {
                  const earned = job.score_breakdown[key];
                  if (earned === undefined) return null;
                  // Breakdown values are already weighted points, so the weight
                  // is the denominator — sent by the API because it is config.
                  const max = weights?.[key] ?? null;
                  const pct = max ? Math.round((earned / max) * 100) : null;

                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-secondary">{label}</span>
                        <span className="tabular-nums text-muted">
                          {Math.round(earned)}
                          {max ? ` / ${max}` : ''}
                        </span>
                      </div>
                      {pct !== null && (
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-hover">
                          <div
                            className="h-full rounded-full bg-accent/70"
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {job.score_reasons?.length > 0 && (
                <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                  {job.score_reasons.map((reason, index) => (
                    <li key={index}>{reason}</li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {/* Skills */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-medium">Skills</h2>
            {job.matched_skills?.length > 0 && (
              <>
                <p className="mb-1.5 text-[11px] uppercase tracking-wide text-muted">You have</p>
                <div className="mb-3 flex flex-wrap gap-1">
                  {job.matched_skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded border border-accent/25 bg-accent-wash px-1.5 py-0.5 text-[11px] text-accent"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </>
            )}
            {job.missing_skills?.length > 0 && (
              <>
                <p className="mb-1.5 text-[11px] uppercase tracking-wide text-muted">
                  Wanted, not on your resume
                </p>
                <div className="flex flex-wrap gap-1">
                  {job.missing_skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </>
            )}
            {!job.matched_skills?.length && !job.missing_skills?.length && (
              <p className="text-xs text-muted">The posting did not list skills we could parse.</p>
            )}
            <Link href={`/upskill?job=${job.id}`} className="mt-3 inline-block text-xs text-accent hover:underline">
              Study plan for this job →
            </Link>
          </Card>

          {/* Actions */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-medium">Actions</h2>

            {queueEntry ? (
              <Link href={`/queue/${queueEntry.id}`} className="block">
                <Button variant="accent" size="md" className="w-full">
                  {queueEntry.status === 'READY_FOR_REVIEW'
                    ? 'Application ready — review it'
                    : `Application ${queueEntry.status.replace(/_/g, ' ').toLowerCase()}`}
                </Button>
              </Link>
            ) : (
              <Button
                variant="accent"
                size="md"
                className="w-full"
                onClick={approve}
                disabled={pending}
              >
                {pending ? <Spinner /> : null}
                Approve — prepare application
              </Button>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Approving queues the job for tailoring on the next run. Nothing is submitted — you
              always do that yourself.
            </p>

            <label className="mt-4 block text-[11px] uppercase tracking-wide text-muted">
              Set status
            </label>
            <select
              value={job.status}
              disabled={pending}
              onChange={(event) => changeStatus(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-body outline-none hover:border-line-strong disabled:opacity-50"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </Card>

          {/* Provenance */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-medium">Where this came from</h2>
            <ul className="space-y-1.5 text-xs">
              {job.sources?.map((source) => (
                <li key={source.id} className="flex items-center justify-between gap-2">
                  <span className={source.kind === 'ats' ? 'text-accent' : 'text-secondary'}>
                    {source.id}
                    {source.kind === 'ats' && ' (official)'}
                  </span>
                  {source.url && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted hover:text-body"
                    >
                      open ↗
                    </a>
                  )}
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[11px]">
              <Row label="Posted" value={relativeTime(job.posted_date)} />
              <Row label="First seen" value={relativeTime(job.first_seen)} />
              <Row label="Last seen" value={relativeTime(job.last_seen)} />
              {job.experience_required?.min != null && (
                <Row
                  label="Experience"
                  value={`${job.experience_required.min}–${job.experience_required.max ?? '?'} yrs`}
                />
              )}
            </dl>

            {job.missing_fields?.length > 0 && (
              <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                Not provided by the source: {job.missing_fields.join(', ')}. Recorded as gaps rather
                than guessed at.
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

/**
 * The interview brief.
 *
 * "Questions this company asks" is absent unless a citation on the company's own
 * domain survived verification — which is rare, and correct. Everything shown
 * here is derived from the job description or the resume, so the empty case is
 * stated rather than quietly hidden.
 */
function InterviewPrep({ prep }) {
  const SECTIONS = [
    ['technical_topics', 'Technical topics', 'Raised by this posting'],
    ['dsa_areas', 'DSA to drill', 'Pitched at this role, not a staff interview'],
    ['system_design_prompts', 'System design', null],
    ['project_questions', 'About your own work', 'Grounded in your resume'],
    ['behavioral_questions', 'Behavioural', null],
  ];

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium">Interview prep</h2>
        <span className="text-[11px] text-muted">
          {prep.provider} · {relativeTime(prep.generated_at)}
        </span>
      </div>

      <div className="space-y-4">
        {SECTIONS.map(([key, title, note]) =>
          prep[key]?.length > 0 ? (
            <div key={key}>
              <h3 className="text-xs font-medium text-body">
                {title}
                {note && <span className="ml-2 font-normal text-muted">{note}</span>}
              </h3>
              <ul className="mt-1.5 space-y-1 text-[13px] leading-relaxed text-secondary">
                {prep[key].map((item, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="text-muted">·</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}

        <div className="border-t border-line pt-3">
          <h3 className="text-xs font-medium text-body">Questions this company asks</h3>
          {prep.company_specific?.length > 0 ? (
            <ul className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-secondary">
              {prep.company_specific.map((item, index) => (
                <li key={index}>
                  {item.question}{' '}
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-info hover:underline"
                  >
                    source ↗
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              None — the agent has no public source for what this company actually asks, so it
              lists nothing rather than inventing a plausible set. Everything above is derived
              from the job description and your resume.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-secondary">{value}</dd>
    </div>
  );
}
