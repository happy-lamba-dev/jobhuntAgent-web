'use client';

import { ScoreBadge, StatusPill, Button, Spinner, relativeTime, formatSalary } from './ui.jsx';

/**
 * A job in the triage feed.
 *
 * Shows enough to decide without opening anything: the score and what drove it,
 * which skills matched and which are missing, and where the listing came from.
 * The whole point of triage is deciding quickly, so the two decisions —
 * approve or skip — are one click each.
 */
export function JobCard({ job, selected, onApprove, onSkip, onSelect, busy }) {
  const salary = formatSalary(job.salary);
  const official = job.sources?.find((source) => source.kind === 'ats');

  return (
    <article
      onClick={onSelect}
      className={`group rounded-xl border bg-surface p-4 transition-all ${
        selected
          ? 'border-info/50 ring-1 ring-info/30'
          : 'border-line hover:border-line-strong hover:bg-raised'
      }`}
    >
      <div className="flex gap-4">
        <ScoreBadge score={job.match_score} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-medium text-body">{job.title}</h3>
              <p className="mt-0.5 truncate text-xs text-secondary">
                {job.company}
                <span className="mx-1.5 text-line-strong">·</span>
                {job.remote ? 'Remote' : job.location || 'Location not stated'}
                {salary && (
                  <>
                    <span className="mx-1.5 text-line-strong">·</span>
                    <span className="text-accent">{salary}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {job.change_state === 'NEW' && <StatusPill value="NEW" />}
              {/* A label, not a control — the buttons are at the bottom right. */}
              <StatusPill
                value={job.priority}
                title={`Scored ${job.match_score}/100 — use Approve or Skip below`}
              />
            </div>
          </div>

          {/* Skills: what lines up, and what does not. Both matter for a decision. */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            {job.matched_skills.slice(0, 6).map((skill) => (
              <span
                key={skill}
                className="rounded border border-accent/25 bg-accent-wash px-1.5 py-0.5 text-[10px] text-accent"
              >
                {skill}
              </span>
            ))}
            {job.missing_skills.slice(0, 3).map((skill) => (
              <span
                key={skill}
                className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted line-through decoration-muted/40"
                title="Required by the posting, not on the master resume"
              >
                {skill}
              </span>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] text-muted">
              <span>{relativeTime(job.posted_date ?? job.first_seen)}</span>
              <span className="text-line-strong">·</span>

              {/* The dedupe trail — several sources collapsing into one job. */}
              <span className="flex items-center gap-1">
                {job.sources.map((source) => (
                  <span
                    key={source.id}
                    className={`rounded px-1 py-px text-[10px] ${
                      source.kind === 'ats'
                        ? 'bg-accent-wash text-accent'
                        : 'bg-hover text-muted'
                    }`}
                    title={source.kind === 'ats' ? 'Company careers board — official apply URL' : 'Job board'}
                  >
                    {source.id}
                  </span>
                ))}
              </span>

              {official && <span className="text-accent" title="Applies on the company's own site">✓ official</span>}

              {job.missing_fields?.length > 0 && (
                <>
                  <span className="text-line-strong">·</span>
                  <span title={`Not provided by the source: ${job.missing_fields.join(', ')}`}>
                    {job.missing_fields.length} gap{job.missing_fields.length > 1 ? 's' : ''}
                  </span>
                </>
              )}
            </div>

            {/*
              Always visible, not hover-revealed. Approve and Skip are the only
              two things this screen exists for; hiding them until hover made
              the card's one clickable-looking element the priority pill beside
              the title — which is a label, and does nothing when clicked.
            */}
            <div
              className="flex items-center gap-1.5"
              onClick={(event) => event.stopPropagation()}
            >
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-transparent px-2.5 py-1 text-xs text-secondary transition-colors hover:bg-hover hover:text-body"
              >
                Open ↗
              </a>
              <Button variant="danger" size="sm" onClick={onSkip} disabled={busy}>
                Skip
              </Button>
              <Button variant="accent" size="sm" onClick={onApprove} disabled={busy}>
                {busy ? <Spinner /> : null}
                Approve
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
