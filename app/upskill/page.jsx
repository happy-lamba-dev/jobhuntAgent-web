'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import { Card, EmptyState, ErrorPanel, Skeleton, relativeTime } from '@/components/ui.jsx';
import { TaskPanel } from '@/components/TaskPanel.jsx';

/**
 * Upskill: the skills the jobs you track keep asking for that your resume does
 * not show, and a study plan to close them. The report is built by a
 * background task; this page only reads the newest finished one.
 */

const PRIORITY_TONE = {
  Critical: 'bg-danger-wash text-danger border-danger/30',
  High: 'bg-warn-wash text-warn border-warn/30',
  Medium: 'bg-info-wash text-info border-info/30',
  Low: 'bg-hover text-muted border-line',
};

export default function UpskillPage() {
  return (
    <Suspense fallback={<Skeleton rows={4} />}>
      <Upskill />
    </Suspense>
  );
}

/** `?job=<id>` switches to the gaps for that one job. */
function Upskill() {
  const jobId = useSearchParams().get('job');
  const query = jobId ? { job_id: jobId } : undefined;
  const { data, error, loading, refetch } = useFetch(() => api.latestTask('upskill', query), [jobId]);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  const report = data?.successful?.result ?? null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold tracking-tight">Upskill</h1>
        <p className="mt-1 text-sm text-secondary">
          {jobId ? 'Skill gaps for one job, and what to study first.' : 'Skill gaps across the jobs you are tracking, and what to study first.'}
        </p>
        {jobId && <Link href="/upskill" className="mt-1 inline-block text-xs text-accent hover:underline">← All jobs</Link>}
      </header>

      <TaskPanel
        key={jobId ?? 'all'}
        type="upskill"
        label="Build report"
        query={query}
        params={() => (jobId ? { job_id: jobId } : {})}
        hint={jobId
          ? 'Compares this posting with your master resume, then asks Claude for a study plan with real, link-checked resources.'
          : 'Compares every tracked job scoring 45+ with your master resume, then asks Claude for the gaps a keyword match misses and a study plan with real, link-checked resources. Takes a few minutes.'}
        onDone={refetch}
      />

      {loading && !data && <Skeleton rows={4} />}

      {!loading && !report && (
        <EmptyState title="No report yet" hint="Build one once the agent has found and scored some jobs." />
      )}

      {report && <Report report={report} />}
    </div>
  );
}

function Report({ report }) {
  return (
    <div className="space-y-6">
      <p className="text-xs text-muted">
        {report.mode === 'targeted' && report.target
          ? `Targeted: ${report.target.title} @ ${report.target.company}`
          : `${report.jobs_analysed} jobs analysed`}
        {' · '}generated {relativeTime(report.generated_at)}
        {report.total_hours ? ` · ~${report.total_hours}h of study in total` : ''}
        {!report.web_research && ' · no web research (resources not listed)'}
      </p>

      {report.since_last && (report.since_last.closed.length > 0 || report.since_last.new.length > 0) && (
        <Card className="p-4">
          <p className="text-sm font-medium">Since the last report</p>
          {report.since_last.closed.length > 0 && (
            <p className="mt-2 text-xs text-secondary">
              <span className="text-accent">Closed:</span> {report.since_last.closed.join(', ')}
            </p>
          )}
          {report.since_last.new.length > 0 && (
            <p className="mt-1 text-xs text-secondary">
              <span className="text-warn">New:</span> {report.since_last.new.join(', ')}
            </p>
          )}
        </Card>
      )}

      <section>
        <h2 className="mb-3 text-sm font-medium">Gap heatmap</h2>
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="p-3 font-medium">Priority</th>
                <th className="p-3 font-medium">Skill / area</th>
                <th className="p-3 font-medium">Type</th>
                <th className="p-3 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.heatmap.map((row) => (
                <tr key={`h-${row.skill}`}>
                  <td className="p-3"><Priority value={row.priority} /></td>
                  <td className="p-3 text-body">{row.skill}</td>
                  <td className="p-3 text-secondary">Hard</td>
                  <td className="p-3 text-muted" title={row.examples.join('\n')}>
                    {row.jobs} job{row.jobs === 1 ? '' : 's'}, score {row.score}
                  </td>
                </tr>
              ))}
              {report.synthesized_gaps.map((gap) => (
                <tr key={`s-${gap.area}`}>
                  <td className="p-3"><Priority value={gap.priority} /></td>
                  <td className="p-3 text-body">{gap.area}</td>
                  <td className="p-3 capitalize text-secondary">{gap.type}</td>
                  <td className="p-3 text-muted" title={gap.reason}>model synthesis</td>
                </tr>
              ))}
            </tbody>
          </table>
          {report.heatmap.length === 0 && report.synthesized_gaps.length === 0 && (
            <p className="p-4 text-xs text-muted">No gaps found against your resume.</p>
          )}
        </Card>
      </section>

      {report.learning_plan.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium">Learning plan</h2>
          <div className="space-y-4">
            {report.learning_plan.map((group) => (
              <Card key={group.theme} className="p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">{group.theme}</p>
                <div className="mt-3 space-y-4">
                  {group.entries.map((entry) => (
                    <div key={entry.skill}>
                      <p className="text-sm text-body">
                        {entry.skill}
                        <span className="ml-2 text-[11px] text-muted">
                          {entry.type}{entry.hours ? ` · ~${entry.hours}h` : ''}
                        </span>
                      </p>
                      {entry.resources.length > 0 && (
                        <ul className="mt-1.5 space-y-1">
                          {entry.resources.map((resource) => (
                            <li key={resource.url} className="text-xs leading-relaxed text-secondary">
                              <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                                {resource.name}
                              </a>
                              {resource.why && <span className="text-muted"> · {resource.why}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {entry.study_direction && (
                        <p className="mt-1.5 text-xs leading-relaxed text-secondary">{entry.study_direction}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {report.study_order.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium">Suggested study order</h2>
          <Card className="divide-y divide-line">
            {report.study_order.map((row, index) => (
              <div key={`${row.topic}-${index}`} className="flex items-start gap-3 p-3 text-xs">
                <span className="w-5 shrink-0 text-right tabular-nums text-muted">{index + 1}</span>
                <div className="flex-1">
                  <p className="text-body">{row.topic}</p>
                  {row.note && <p className="mt-0.5 text-muted">{row.note}</p>}
                </div>
                <span className="shrink-0 text-muted">{row.type}{row.hours ? ` · ~${row.hours}h` : ''}</span>
              </div>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

function Priority({ value }) {
  return (
    <span className={`${PRIORITY_TONE[value] ?? PRIORITY_TONE.Low} inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium`}>
      {value}
    </span>
  );
}
