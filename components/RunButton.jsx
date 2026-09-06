'use client';

import { useState } from 'react';
import { api } from '@/lib/api.js';
import { useRunProgress } from '@/lib/hooks.js';
import { Button, Spinner, Card } from './ui.jsx';

/**
 * Start a pipeline run and watch it.
 *
 * The API forks a worker and returns immediately, so this button never blocks
 * the page — progress arrives by polling the RunLog. That is why the UI stays
 * usable while a run that takes a minute is in flight.
 */
export function RunButton({ activeRunId, onComplete }) {
  const [startedRunId, setStartedRunId] = useState(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(null);
  const [dryRun, setDryRun] = useState(false);

  const runId = startedRunId ?? activeRunId ?? null;
  const { run } = useRunProgress(runId, () => {
    setStartedRunId(null);
    onComplete?.();
  });

  const running = Boolean(runId) && (!run || run.status === 'RUNNING');

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const response = await api.startRun({ dryRun, only: 'free' });
      setStartedRunId(response.run_id);
    } catch (caught) {
      setError(caught);
    } finally {
      setStarting(false);
    }
  };

  const cancel = async () => {
    if (!runId) return;
    try {
      await api.cancelRun(runId);
    } catch (caught) {
      setError(caught);
    }
  };

  const percent =
    run?.progress?.total > 0
      ? Math.min(100, Math.round((run.progress.current / run.progress.total) * 100))
      : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <>
            <Button variant="default" disabled className="cursor-wait">
              <Spinner />
              {run?.phase ? `${run.phase}…` : 'starting…'}
            </Button>
            <Button variant="danger" size="sm" onClick={cancel}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" size="lg" onClick={start} disabled={starting}>
              {starting ? <Spinner /> : <span aria-hidden="true">▸</span>}
              Run agent
            </Button>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted select-none">
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(event) => setDryRun(event.target.checked)}
                className="accent-current"
              />
              Dry run
            </label>
          </>
        )}

        <span className="text-xs text-muted">Free sources only · $0</span>
      </div>

      {running && run && (
        <Card className="animate-slide-up overflow-hidden p-0">
          {percent !== null && (
            <div className="h-0.5 w-full bg-line">
              <div
                className="h-full bg-accent transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
          <div className="max-h-40 overflow-y-auto p-3">
            {(run.messages ?? []).slice(-8).map((message, index) => (
              <p key={index} className="font-mono text-[11px] leading-relaxed text-muted">
                <span className="text-line-strong">
                  {new Date(message.at).toLocaleTimeString(undefined, {
                    hour12: false,
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>{' '}
                {message.text}
              </p>
            ))}
            {(run.messages ?? []).length === 0 && (
              <p className="font-mono text-[11px] text-muted">waiting for the worker…</p>
            )}
          </div>
        </Card>
      )}

      {!running && run && run.status !== 'RUNNING' && (
        <p className="text-xs text-muted">
          Last run {run.status.toLowerCase()} ·{' '}
          {run.counts?.discovered ?? 0} found · {run.counts?.inserted ?? 0} new ·{' '}
          {Math.round((run.duration_ms ?? 0) / 1000)}s
          {run.llm_degraded && (
            <span className="ml-1.5 text-warn">· tailoring deferred (no provider available)</span>
          )}
        </p>
      )}

      {error && <p className="text-xs text-danger">{error.message}</p>}
    </div>
  );
}
