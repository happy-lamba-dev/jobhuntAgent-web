'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api.js';
import { useFetch, useCopy, useMutation } from '@/lib/hooks.js';
import {
  Card, Button, Spinner, ScoreBadge, StatusPill, ErrorPanel, Skeleton,
} from '@/components/ui.jsx';

/**
 * THE HUMAN-APPROVAL GATE.
 *
 * The most safety-sensitive screen in the product. Its job is to make the
 * division of labour unmistakable:
 *
 *   the agent  — reads the posting, tailors the resume, drafts a letter,
 *                flags what it could not answer honestly, and STOPS.
 *   the human  — opens the company's own page, submits the application,
 *                and records that they did.
 *
 * Design choices that follow from that, none of them accidental:
 *
 *   - The confirm button reads "I submitted this myself", not "Submit". It
 *     describes something the person already did rather than instructing the
 *     system to act.
 *   - It stays disabled until the application URL has actually been opened, so
 *     the record cannot drift ahead of reality with a stray click.
 *   - Screening questions the resume cannot answer are shown as empty and
 *     flagged, never filled with a plausible guess.
 *   - There is no endpoint behind any of this that could submit. The button
 *     could not do it even if it were relabelled.
 */
export default function ApplicationReviewPage({ params }) {
  const { id } = use(params);
  const router = useRouter();

  const { data, error, loading, refetch } = useFetch(() => api.queueEntry(id), [id]);
  const { copy, copied } = useCopy();
  const { run, pending } = useMutation();

  const [opened, setOpened] = useState(false);
  const [note, setNote] = useState('');
  const [tab, setTab] = useState('resume');
  const [actionError, setActionError] = useState(null);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;
  if (loading && !data) return <Skeleton rows={6} />;

  const entry = data.entry;
  const job = data.job;
  const done = entry.status === 'SUBMITTED_BY_HUMAN';
  const discarded = entry.status === 'DISCARDED';

  const openApplication = () => {
    window.open(entry.url, '_blank', 'noopener,noreferrer');
    setOpened(true);
  };

  const confirmSubmitted = async () => {
    setActionError(null);
    try {
      await run(() => api.markSubmittedByHuman(entry.id, note));
      refetch();
    } catch (caught) {
      setActionError(caught);
    }
  };

  const discard = async () => {
    setActionError(null);
    try {
      await run(() => api.discardQueueEntry(entry.id, note || 'Not applying'));
      router.push('/queue');
    } catch (caught) {
      setActionError(caught);
    }
  };

  const unanswered = entry.screening_answers.filter((answer) => answer.needs_human);

  return (
    <div className="space-y-6">
      <Link href="/queue" className="inline-block text-xs text-muted hover:text-body">
        ← Back to review queue
      </Link>

      {/* --- header ------------------------------------------------------- */}
      <header className="flex flex-wrap items-start gap-4">
        <ScoreBadge score={entry.match_score} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">{entry.title}</h1>
          <p className="mt-0.5 text-sm text-secondary">
            {entry.company}
            {entry.location && (
              <>
                <span className="mx-1.5 text-line-strong">·</span>
                {entry.location}
              </>
            )}
          </p>
        </div>
        <StatusPill value={entry.status} />
      </header>

      {/* --- the standing notice ------------------------------------------ */}
      {!done && !discarded && (
        <Card className="border-info/25 bg-info-wash p-4">
          <p className="text-sm font-medium text-info">This agent never submits</p>
          <p className="mt-1 text-xs leading-relaxed text-secondary">
            Everything below is prepared material. Open the company&apos;s application page, paste
            what you want to use, fill in anything personal, and submit it yourself. Then come back
            and record it so the tracker stays accurate.
          </p>
        </Card>
      )}

      {done && (
        <Card className="border-accent/30 bg-accent-wash p-4">
          <p className="text-sm font-medium text-accent">You submitted this on your own</p>
          <p className="mt-1 text-xs text-secondary">
            Recorded {new Date(entry.submitted_at).toLocaleString()}
            {entry.submission_note && ` · ${entry.submission_note}`}
          </p>
        </Card>
      )}

      {/* --- things to check before submitting ---------------------------- */}
      {entry.potential_issues.length > 0 && !done && (
        <Card className="border-warn/30 bg-warn-wash p-4">
          <p className="text-sm font-medium text-warn">
            {entry.potential_issues.length} thing{entry.potential_issues.length > 1 ? 's' : ''} to check
          </p>
          <ul className="mt-2 space-y-1.5">
            {entry.potential_issues.map((issue, index) => (
              <li key={index} className="flex gap-2 text-xs leading-relaxed text-secondary">
                <span className="text-warn">•</span>
                {issue}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Documents entry={entry} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* --- generated material ---------------------------------------- */}
        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-1">
            {[
              ['resume', 'Tailored resume'],
              ['letter', 'Cover letter'],
              ['answers', `Screening (${entry.screening_answers.length})`],
              ['message', 'Recruiter note'],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${
                  tab === key ? 'bg-hover text-body' : 'text-muted hover:text-body'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2">
              <span className="text-[11px] text-muted">
                {entry.generated_by
                  ? `${entry.generated_by.provider} · ${entry.generated_by.model}`
                  : 'generated'}
                {entry.resume_version && ` · resume ${entry.resume_version}`}
              </span>
              {tab !== 'answers' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    copy(
                      tab === 'resume' ? entry.tailored_resume
                        : tab === 'letter' ? entry.cover_letter
                          : entry.recruiter_message,
                      tab,
                    )
                  }
                >
                  {copied === tab ? '✓ copied' : 'Copy'}
                </Button>
              )}
            </div>

            <div className="max-h-[32rem] overflow-y-auto p-5">
              {tab === 'resume' && <Markdown text={entry.tailored_resume} />}

              {tab === 'letter' && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-secondary">
                  {entry.cover_letter}
                </p>
              )}

              {tab === 'message' && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-secondary">
                  {entry.recruiter_message || 'No recruiter message was generated.'}
                </p>
              )}

              {tab === 'answers' && (
                <div className="space-y-4">
                  {entry.screening_answers.length === 0 && (
                    <p className="text-xs text-muted">No screening questions were anticipated.</p>
                  )}

                  {entry.screening_answers.map((answer, index) => (
                    <div key={index} className="border-l-2 border-line pl-3">
                      <p className="text-xs font-medium text-body">{answer.question}</p>

                      {answer.needs_human ? (
                        <>
                          {/*
                            Deliberately empty. The resume cannot support an
                            answer, so the agent declines to invent one rather
                            than writing something plausible.
                          */}
                          <p className="mt-1.5 text-xs text-warn">You need to answer this one</p>
                          {answer.reason && (
                            <p className="mt-0.5 text-[11px] text-muted">{answer.reason}</p>
                          )}
                        </>
                      ) : (
                        <div className="mt-1.5 flex items-start gap-2">
                          <p className="flex-1 text-xs leading-relaxed text-secondary">
                            {answer.answer}
                          </p>
                          <Button size="sm" variant="ghost" onClick={() => copy(answer.answer, `a${index}`)}>
                            {copied === `a${index}` ? '✓' : 'Copy'}
                          </Button>
                        </div>
                      )}

                      {answer.grounded && (
                        <p className="mt-1 text-[10px] text-accent">✓ supported by your resume</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {job?.description && (
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-muted hover:text-body">
                Original job description
              </summary>
              <Card className="mt-2 max-h-80 overflow-y-auto p-4">
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted">
                  {job.description}
                </p>
              </Card>
            </details>
          )}
        </section>

        {/* --- the gate --------------------------------------------------- */}
        <aside className="space-y-4">
          <Card className="p-4">
            <p className="text-xs uppercase tracking-wide text-muted">Apply</p>

            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpened(true)}
              className="mt-2 block truncate text-xs text-info hover:underline"
              title={entry.url}
            >
              {entry.url}
            </a>

            {!done && !discarded && (
              <>
                <Button variant="primary" size="lg" className="mt-3 w-full" onClick={openApplication}>
                  Open application page ↗
                </Button>

                <div className="mt-4 border-t border-line pt-4">
                  <label className="block text-[11px] text-muted" htmlFor="submission-note">
                    Reference number or notes (optional)
                  </label>
                  <input
                    id="submission-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="e.g. ref #48221"
                    className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-body placeholder:text-muted focus:border-line-strong focus:outline-none"
                  />

                  {/*
                    Wording matters here. "I submitted this myself" reports
                    something the person has already done. A button labelled
                    "Submit" would imply the system is about to act — and it
                    is not, because no endpoint behind this could.
                  */}
                  <Button
                    variant="accent"
                    size="lg"
                    className="mt-3 w-full"
                    disabled={!opened || pending}
                    onClick={confirmSubmitted}
                    title={
                      opened
                        ? 'Records that you submitted this application yourself'
                        : 'Open the application page first'
                    }
                  >
                    {pending ? <Spinner /> : null}
                    I submitted this myself
                  </Button>

                  {!opened && (
                    <p className="mt-2 text-[11px] leading-relaxed text-muted">
                      Open the application page first. This only records what you did — it does not
                      send anything.
                    </p>
                  )}

                  {unanswered.length > 0 && (
                    <p className="mt-2 text-[11px] leading-relaxed text-warn">
                      {unanswered.length} screening question{unanswered.length > 1 ? 's' : ''} still
                      need{unanswered.length > 1 ? '' : 's'} your answer on the form.
                    </p>
                  )}

                  <Button variant="danger" size="sm" className="mt-3 w-full" onClick={discard} disabled={pending}>
                    Not applying — discard
                  </Button>
                </div>
              </>
            )}

            {actionError && <p className="mt-3 text-xs text-danger">{actionError.message}</p>}
          </Card>

          {/* Why this job scored what it did. */}
          {job && (
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wide text-muted">Why this matched</p>

              {job.matched_skills?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {job.matched_skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded border border-accent/25 bg-accent-wash px-1.5 py-0.5 text-[10px] text-accent"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              {job.missing_skills?.length > 0 && (
                <>
                  <p className="mt-3 text-[11px] text-muted">Asked for, not on your resume</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {job.missing_skills.map((skill) => (
                      <span key={skill} className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">
                        {skill}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {job.score_reasons?.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {job.score_reasons.slice(0, 6).map((reason, index) => (
                    <li key={index} className="text-[11px] leading-relaxed text-muted">
                      · {reason}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

/**
 * Minimal markdown renderer for the tailored resume.
 *
 * A full markdown library would be a large dependency for one screen rendering
 * text this system generated itself in a known shape. Anything unrecognized
 * falls through as a plain paragraph rather than breaking the layout.
 */
/**
 * The compiled CV and cover letter, with the checks they passed or failed.
 * A failed check is shown, never hidden: the PDF is still there to inspect.
 */
function Documents({ entry }) {
  const docs = entry.documents;
  if (!docs || docs.status === 'none') return null;

  if (docs.status !== 'ready') {
    return (
      <Card className="p-4">
        <p className="text-sm font-medium">PDF documents {docs.status === 'skipped' ? 'skipped' : 'failed'}</p>
        <p className="mt-1 text-xs leading-relaxed text-secondary">{docs.error}</p>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">Application documents</p>
        <div className="flex gap-2">
          {docs.has_cv && (
            <a href={api.queuePdfUrl(entry.id, 'cv.pdf')} target="_blank" rel="noopener noreferrer">
              <Button size="sm">CV (PDF)</Button>
            </a>
          )}
          {docs.has_cover_letter && (
            <a href={api.queuePdfUrl(entry.id, 'cover-letter.pdf')} target="_blank" rel="noopener noreferrer">
              <Button size="sm">Cover letter (PDF)</Button>
            </a>
          )}
        </div>
      </div>
      <ul className="mt-3 space-y-1.5">
        {docs.checks.map((check) => (
          <li key={check.name} className="flex gap-2 text-xs leading-relaxed text-secondary">
            <span className={check.passed ? 'text-accent' : 'text-danger'}>{check.passed ? '✓' : '✗'}</span>
            <span>
              {check.name}
              <span className="text-muted"> · {check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <Review review={docs.review} />
    </Card>
  );
}

/** The hiring-manager pass over the drafts: what it criticised and whether its fixes were used. */
function Review({ review }) {
  if (!review || !review.verdict || review.verdict === 'off') return null;
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="text-xs font-medium text-body">
        Hiring-manager review
        <span className={`ml-2 font-normal ${review.applied ? 'text-accent' : 'text-muted'}`}>{review.note}</span>
      </p>
      {review.critique.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {review.critique.map((item, index) => (
            <li key={index} className="text-xs leading-relaxed text-secondary">
              <span className="text-muted">{item.area}:</span> {item.issue}
              {item.change && <span className="text-muted"> → {item.change}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Markdown({ text }) {
  if (!text) return <p className="text-xs text-muted">Nothing generated yet.</p>;

  const blocks = text.split('\n');
  const output = [];
  let listItems = [];

  const flushList = (key) => {
    if (listItems.length === 0) return;
    output.push(
      <ul key={`ul-${key}`}>
        {listItems.map((item, index) => (
          <li key={index} dangerouslySetInnerHTML={{ __html: inline(item) }} />
        ))}
      </ul>,
    );
    listItems = [];
  };

  blocks.forEach((line, index) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2));
      return;
    }

    flushList(index);

    if (!trimmed) return;

    if (trimmed.startsWith('### ')) {
      output.push(<h3 key={index} dangerouslySetInnerHTML={{ __html: inline(trimmed.slice(4)) }} />);
    } else if (trimmed.startsWith('## ')) {
      output.push(<h2 key={index} dangerouslySetInnerHTML={{ __html: inline(trimmed.slice(3)) }} />);
    } else if (trimmed.startsWith('# ')) {
      output.push(<h1 key={index} dangerouslySetInnerHTML={{ __html: inline(trimmed.slice(2)) }} />);
    } else {
      output.push(<p key={index} dangerouslySetInnerHTML={{ __html: inline(trimmed) }} />);
    }
  });

  flushList('end');

  return <div className="prose-resume">{output}</div>;
}

/** Escape first, then apply the three inline forms. Order matters. */
function inline(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+?)\*/g, '$1<em>$2</em>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}
