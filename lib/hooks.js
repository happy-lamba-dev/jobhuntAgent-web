'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/**
 * Data-fetching hooks.
 *
 * Deliberately dependency-free — no SWR or React Query. The dashboard has six
 * screens and one polling pattern; a cache library would be more machinery than
 * the problem needs, and this keeps the two repos' dependency lists honest.
 */

/**
 * Fetch once, with refetch. `deps` re-runs it.
 *
 * @template T
 * @param {() => Promise<T>} fetcher
 * @param {any[]} [deps]
 * @returns {{data: T|null, error: Error|null, loading: boolean, refetch: () => void}}
 */
export function useFetch(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // Keep the latest fetcher without making it a dependency — an inline arrow
  // would otherwise re-run the effect on every render.
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [nonce, setNonce] = useState(0);
  const refetch = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetcherRef
      .current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  return { data, error, loading, refetch };
}

/**
 * Poll while `active` is true. Used for live run progress and provider health.
 *
 * @template T
 * @param {() => Promise<T>} fetcher
 * @param {{intervalMs?: number, active?: boolean}} [options]
 */
export function usePolling(fetcher, options = {}) {
  const { intervalMs = 2000, active = true } = options;

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!active) return undefined;

    let cancelled = false;
    let timer;

    const tick = async () => {
      try {
        const result = await fetcherRef.current();
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) setError(caught);
      } finally {
        // setTimeout rather than setInterval: a slow response must not stack
        // requests on top of each other.
        if (!cancelled) timer = setTimeout(tick, intervalMs);
      }
    };

    tick();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, intervalMs]);

  return { data, error };
}

/**
 * Watch a run until it finishes, then stop polling and notify.
 *
 * @param {string|null} runId
 * @param {() => void} [onComplete]
 */
export function useRunProgress(runId, onComplete) {
  const [finished, setFinished] = useState(false);

  const { data, error } = usePolling(() => api.run(runId), {
    intervalMs: 1500,
    active: Boolean(runId) && !finished,
  });

  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const status = data?.run?.status;

  useEffect(() => {
    if (!status || status === 'RUNNING') return;
    setFinished(true);
    completeRef.current?.();
  }, [status]);

  useEffect(() => {
    setFinished(false);
  }, [runId]);

  return { run: data?.run ?? null, error, finished };
}

/**
 * Optimistic mutation with rollback.
 *
 * The triage feed applies decisions instantly — waiting on a round trip for
 * every skip would make working through thirty jobs feel like wading. If the
 * write fails, the caller restores the previous state.
 *
 * @returns {{run: (action: () => Promise<any>, rollback?: () => void) => Promise<any>, pending: boolean, error: Error|null}}
 */
export function useMutation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (action, rollback) => {
    setPending(true);
    setError(null);
    try {
      return await action();
    } catch (caught) {
      setError(caught);
      rollback?.();
      throw caught;
    } finally {
      setPending(false);
    }
  }, []);

  return { run, pending, error };
}

/**
 * Keyboard shortcuts, ignored while typing in an input.
 *
 * @param {Record<string, (event: KeyboardEvent) => void>} bindings
 * @param {boolean} [enabled]
 */
export function useKeyboard(bindings, enabled = true) {
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  useEffect(() => {
    if (!enabled) return undefined;

    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

      const handler = bindingsRef.current[event.key];
      if (handler) {
        event.preventDefault();
        handler(event);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

/** Copy to clipboard with a short "copied" flag for button feedback. */
export function useCopy() {
  const [copied, setCopied] = useState(null);

  const copy = useCallback(async (text, key = 'default') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { copy, copied };
}
