'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import { usePolling } from '@/lib/hooks.js';
import { Button, Card, Spinner, StatusPill, relativeTime } from '@/components/ui.jsx';

/**
 * Start a background task and follow it.
 *
 * The task runs in a worker on the backend (that is where any model call
 * happens); this only starts it and polls its record. `onDone` fires once when
 * a task this panel is watching finishes, so the page can reload its result.
 *
 * @param {{type: string, label: string, params?: () => any, query?: any, onDone?: () => void, hint?: string, disabled?: boolean}} props
 */
export function TaskPanel({ type, label, params, query, onDone, hint, disabled }) {
  const [taskId, setTaskId] = useState(null);
  const [failure, setFailure] = useState(null);
  const [starting, setStarting] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // Pick up a task that is already running (started earlier, or in another tab).
  const { data: latest } = usePolling(() => api.latestTask(type, query), { intervalMs: 10_000, active: !taskId });
  useEffect(() => {
    if (!taskId && latest?.latest?.status === 'RUNNING') setTaskId(latest.latest.id);
  }, [latest?.latest?.id, latest?.latest?.status, taskId]);

  const { data } = usePolling(() => api.task(taskId), { intervalMs: 2000, active: Boolean(taskId) });
  const task = data?.task ?? null;
  const running = task?.status === 'RUNNING';

  useEffect(() => {
    if (task && task.status !== 'RUNNING' && task.id === taskId) {
      setTaskId(null);
      doneRef.current?.(task);
    }
  }, [task?.status, task?.id, taskId]);

  const start = async () => {
    setFailure(null);
    setStarting(true);
    try {
      const response = await api.startTask(type, params ? params() : {});
      setTaskId(response.task_id);
    } catch (error) {
      if (error.body?.task_id) setTaskId(error.body.task_id);
      else setFailure(error.message);
    } finally {
      setStarting(false);
    }
  };

  const last = latest?.latest;
  const shown = task ?? (last && last.status !== 'SUCCESS' ? last : null);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {hint && <p className="max-w-xl text-xs leading-relaxed text-secondary">{hint}</p>}
          {latest?.successful && !running && (
            <p className="mt-1 text-[11px] text-muted">
              Last finished {relativeTime(latest.successful.finished_at)}
              {latest.successful.provider ? ` · ${latest.successful.provider}` : ''}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {running && (
            <Button size="sm" variant="ghost" onClick={() => api.cancelTask(task.id).catch(() => {})}>
              Cancel
            </Button>
          )}
          <Button variant="primary" onClick={start} disabled={disabled || running || starting}>
            {(running || starting) && <Spinner />}
            {running ? 'Running…' : label}
          </Button>
        </div>
      </div>

      {failure && <p className="mt-3 text-xs text-danger">{failure}</p>}

      {shown && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="mb-2 flex items-center gap-2">
            <StatusPill value={shown.status} />
            {shown.error && <span className="text-xs text-danger">{shown.error}</span>}
          </div>
          <ul className="space-y-1">
            {(shown.messages ?? []).slice(-6).map((message, index) => (
              <li
                key={index}
                className={`text-[11px] leading-relaxed ${
                  message.level === 'error' ? 'text-danger' : message.level === 'warn' ? 'text-warn' : 'text-muted'
                }`}
              >
                {message.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
