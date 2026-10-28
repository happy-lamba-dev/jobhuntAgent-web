'use client';

import { useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch, usePolling } from '@/lib/hooks.js';
import { Card, Button, Spinner, ErrorPanel, Skeleton, relativeTime } from '@/components/ui.jsx';
import { TaskPanel } from '@/components/TaskPanel.jsx';

/**
 * LLM provider control.
 *
 * Both Groq and Gemini run on free tiers, which means hitting a rate limit is
 * the normal state of affairs rather than an incident. This page exists so that
 * when it happens the answer is visible ("Groq is cooling down for 47s, Gemini
 * took over") and actionable ("force Gemini for the rest of today"), instead of
 * the run just feeling broken.
 *
 * Health polls every five seconds. That is a database read of persisted
 * provider state — it does not touch a provider. The only call on this page
 * that reaches one is "Test connection", which is capped at a few tokens and
 * rate limited server-side.
 */

const MODE_COPY = {
  auto: {
    label: 'Auto failover',
    hint: 'Try providers in priority order. When one is rate limited, switch to the next automatically.',
  },
  'force_claude-code': {
    label: 'Claude Code only',
    hint: 'Use the logged-in Claude Code CLI exclusively. If its usage limit is hit, tailoring is deferred rather than switching.',
  },
  force_groq: {
    label: 'Groq only',
    hint: 'Use Groq exclusively. If it is rate limited, tailoring is deferred rather than switching.',
  },
  force_gemini: {
    label: 'Gemini only',
    hint: 'Use Gemini exclusively. If it is rate limited, tailoring is deferred rather than switching.',
  },
};

const HEALTH_COPY = {
  HEALTHY: { label: 'Healthy', tone: 'text-accent', dot: 'bg-accent' },
  COOLING_DOWN: { label: 'Cooling down', tone: 'text-warn', dot: 'bg-warn' },
  RATE_LIMITED: { label: 'Rate limited', tone: 'text-warn', dot: 'bg-warn' },
  QUOTA_EXHAUSTED: { label: 'Daily quota used up', tone: 'text-danger', dot: 'bg-danger' },
  BAD_KEY: { label: 'Key rejected', tone: 'text-danger', dot: 'bg-danger' },
  UNKNOWN: { label: 'Not used yet', tone: 'text-muted', dot: 'bg-line-strong' },
};

export default function SettingsPage() {
  const { data, error, loading, refetch } = useFetch(() => api.llmSettings());
  const { data: health } = usePolling(() => api.llmHealth(), { intervalMs: 5000 });

  const [saving, setSaving] = useState(false);
  const [warnings, setWarnings] = useState([]);
  const [saveError, setSaveError] = useState(null);
  const [testing, setTesting] = useState(null);
  const [testResults, setTestResults] = useState({});

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;
  if (loading && !data) return <Skeleton rows={4} />;

  // Prefer the polled snapshot so cooldown countdowns stay live.
  const providers = health?.providers ?? data.providers;
  const mode = health?.mode ?? data.mode;
  const settings = data.settings;

  const save = async (patch) => {
    setSaving(true);
    setSaveError(null);
    try {
      const response = await api.updateLlmSettings(patch);
      setWarnings(response.warnings ?? []);
      refetch();
    } catch (caught) {
      setSaveError(caught);
    } finally {
      setSaving(false);
    }
  };

  const test = async (provider) => {
    setTesting(provider);
    try {
      const result = await api.testProvider(provider);
      setTestResults((current) => ({ ...current, [provider]: result }));
    } catch (caught) {
      setTestResults((current) => ({
        ...current,
        [provider]: { ok: false, error: caught.message },
      }));
    } finally {
      setTesting(null);
      refetch();
    }
  };

  const swapPriority = async (provider) => {
    const others = providers.filter((entry) => entry.provider !== provider.provider);
    const target = others[0];
    if (!target) return;

    await save({
      providers: [
        { provider: provider.provider, priority: target.priority },
        { provider: target.provider, priority: provider.priority },
      ],
    });
  };

  const usable = providers.filter((provider) => provider.enabled && provider.has_api_key && provider.available);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Which model writes your applications, and what happens when it runs out of free quota.
        </p>
      </header>

      {/* --- current state ------------------------------------------------ */}
      <Card
        className={`p-4 ${
          usable.length === 0 ? 'border-warn/30 bg-warn-wash' : 'border-accent/25 bg-accent-wash'
        }`}
      >
        {usable.length > 0 ? (
          <>
            <p className="text-sm font-medium text-accent">
              {usable[0].label} is handling requests
            </p>
            <p className="mt-1 text-xs text-secondary">
              {usable.length > 1
                ? `${usable[1].label} takes over automatically if it hits a rate limit.`
                : 'No second provider is available right now, so tailoring pauses if this one is limited.'}
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-warn">No provider is available</p>
            <p className="mt-1 text-xs leading-relaxed text-secondary">
              Runs still work — jobs are discovered, deduplicated and scored without any model.
              Only resume tailoring is deferred, and it picks up on the next run once a provider
              frees up.
            </p>
          </>
        )}
      </Card>

      {/* --- mode --------------------------------------------------------- */}
      <section>
        <h2 className="mb-3 text-sm font-medium">Provider selection</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(MODE_COPY).map(([value, copy]) => (
            <button
              key={value}
              onClick={() => save({ mode: value })}
              disabled={saving}
              className={`rounded-xl border p-3.5 text-left transition-colors disabled:opacity-50 ${
                mode === value
                  ? 'border-info/50 bg-info-wash'
                  : 'border-line bg-surface hover:border-line-strong hover:bg-raised'
              }`}
            >
              <span className={`text-sm font-medium ${mode === value ? 'text-info' : 'text-body'}`}>
                {copy.label}
              </span>
              <span className="mt-1 block text-[11px] leading-relaxed text-muted">{copy.hint}</span>
            </button>
          ))}
        </div>

        {warnings.length > 0 && (
          <div className="mt-3 space-y-1">
            {warnings.map((warning, index) => (
              <p key={index} className="text-xs text-warn">
                {warning}
              </p>
            ))}
          </div>
        )}
        {saveError && <p className="mt-3 text-xs text-danger">{saveError.message}</p>}
      </section>

      {/* --- providers ---------------------------------------------------- */}
      <section>
        <h2 className="mb-3 text-sm font-medium">Providers</h2>
        <div className="space-y-3">
          {providers.map((provider, index) => (
            <ProviderCard
              key={provider.provider}
              provider={provider}
              isFirst={index === 0}
              models={data.available_models?.[provider.provider] ?? []}
              testing={testing === provider.provider}
              testResult={testResults[provider.provider]}
              saving={saving}
              onToggle={() => save({ providers: [{ provider: provider.provider, enabled: !provider.enabled }] })}
              onPromote={() => swapPriority(provider)}
              onModel={(model) => save({ providers: [{ provider: provider.provider, model }] })}
              onTest={() => test(provider.provider)}
              onResetHealth={() =>
                save({ providers: [{ provider: provider.provider, reset_health: true }] })
              }
            />
          ))}
        </div>
      </section>

      {/* --- tailoring budget --------------------------------------------- */}
      <section>
        <h2 className="mb-3 text-sm font-medium">Tailoring</h2>
        <Card className="divide-y divide-line">
          <Row
            title="Generate applications"
            hint="When off, runs still discover and score jobs but never call a model. Nothing is spent."
          >
            <Toggle
              checked={settings.tailoring_enabled}
              disabled={saving}
              onChange={(value) => save({ tailoring_enabled: value })}
            />
          </Row>

          <Row
            title="Applications per run"
            hint="The main lever for staying inside a free tier. Each one is a handful of model calls."
          >
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="0"
                max="30"
                value={settings.max_tailored_per_run}
                disabled={saving}
                onChange={(event) => save({ max_tailored_per_run: Number(event.target.value) })}
                className="w-32 accent-current"
              />
              <span className="w-6 text-right text-sm tabular-nums text-body">
                {settings.max_tailored_per_run}
              </span>
            </div>
          </Row>

          <Row
            title="Hiring-manager review"
            hint="A second pass critiques each CV and cover letter against the posting and applies its fixes if they pass the no-invention check. One extra model call per application."
          >
            <Toggle
              checked={settings.document_review_enabled ?? true}
              disabled={saving}
              onChange={(value) => save({ document_review_enabled: value })}
            />
          </Row>

          <Row
            title="Paid job sources"
            hint="LinkedIn, Naukri and Wellfound scrapers. Off by default, and still gated by a spend ceiling in config."
          >
            <Toggle
              checked={settings.paid_sources_enabled}
              disabled={saving}
              onChange={(value) => save({ paid_sources_enabled: value })}
            />
          </Row>
        </Card>
      </section>

      <Integrations />

      <p className="text-[11px] leading-relaxed text-muted">
        API keys live in the backend&apos;s <code className="font-mono">.env</code> file and are
        never sent to this dashboard. This page only ever shows whether a key is present.
      </p>
    </div>
  );
}

function ProviderCard({
  provider, isFirst, models, testing, testResult, saving,
  onToggle, onPromote, onModel, onTest, onResetHealth,
}) {
  const health = HEALTH_COPY[provider.health] ?? HEALTH_COPY.UNKNOWN;
  const capUsed =
    provider.daily_request_cap
      ? Math.min(100, Math.round((provider.usage.requests / provider.daily_request_cap) * 100))
      : null;

  return (
    <Card className={`p-4 ${!provider.enabled ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${health.dot}`} />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-body">{provider.label}</h3>
              {isFirst && provider.enabled && (
                <span className="rounded bg-hover px-1.5 py-px text-[10px] text-muted">primary</span>
              )}
            </div>

            <p className={`mt-0.5 text-xs ${health.tone}`}>
              {health.label}
              {provider.cooldown_remaining_seconds > 0 && (
                <span className="text-muted"> · {provider.cooldown_remaining_seconds}s left</span>
              )}
              {!provider.has_api_key && <span className="text-danger"> · no API key in .env</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isFirst && provider.enabled && (
            <Button size="sm" variant="ghost" onClick={onPromote} disabled={saving}>
              Make primary
            </Button>
          )}
          <Toggle checked={provider.enabled} disabled={saving} onChange={onToggle} />
        </div>
      </div>

      {/* Why it is unavailable, in the provider's own words. */}
      {provider.last_error && provider.health !== 'HEALTHY' && (
        <div className="mt-3 rounded-lg border border-line bg-canvas px-3 py-2">
          <p className="font-mono text-[10px] leading-relaxed break-words text-muted">
            {provider.last_error.slice(0, 240)}
          </p>
          {provider.health === 'BAD_KEY' && (
            <div className="mt-2 flex items-center gap-2">
              {provider.console_url && (
                <a
                  href={provider.console_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-info hover:underline"
                >
                  Get a new key ↗
                </a>
              )}
              <Button size="sm" variant="ghost" onClick={onResetHealth} disabled={saving}>
                Retry with the current key
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-[11px] text-muted">
          Model
          <select
            value={provider.model}
            disabled={saving || models.length === 0}
            onChange={(event) => onModel(event.target.value)}
            className="rounded-lg border border-line bg-canvas px-2 py-1 font-mono text-[11px] text-body focus:border-line-strong focus:outline-none"
          >
            {(models.length > 0 ? models : [provider.model]).map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </label>

        <Button size="sm" variant="ghost" onClick={onTest} disabled={testing || !provider.has_api_key}>
          {testing ? <Spinner /> : null}
          Test connection
        </Button>

        {testResult && (
          <span className={`text-[11px] ${testResult.ok ? 'text-accent' : 'text-danger'}`}>
            {testResult.ok
              ? `✓ replied in ${testResult.latency_ms}ms`
              : `✕ ${String(testResult.error).slice(0, 70)}`}
          </span>
        )}
      </div>

      {/* Today's usage against the configured free-tier ceiling. */}
      <div className="mt-3 border-t border-line pt-3">
        <div className="flex items-center justify-between text-[11px] text-muted">
          <span>
            Today: {provider.usage.requests} request{provider.usage.requests === 1 ? '' : 's'}
            {provider.usage.input_tokens > 0 && (
              <> · {((provider.usage.input_tokens + provider.usage.output_tokens) / 1000).toFixed(1)}k tokens</>
            )}
          </span>
          {provider.daily_request_cap && (
            <span className="tabular-nums">
              {provider.usage.requests} / {provider.daily_request_cap}
            </span>
          )}
        </div>

        {capUsed !== null && (
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-line">
            <div
              className={`h-full transition-all ${
                capUsed > 85 ? 'bg-danger' : capUsed > 60 ? 'bg-warn' : 'bg-accent'
              }`}
              style={{ width: `${capUsed}%` }}
            />
          </div>
        )}

        {provider.daily_request_cap && (
          <p className="mt-1.5 text-[10px] text-muted">
            The cap shown is what you put in config/llm.json — the provider&apos;s own limit is what
            actually applies.
          </p>
        )}
      </div>
    </Card>
  );
}

/** Gmail and Notion: whether they are set up, and the Notion sync button. */
function Integrations() {
  const { data, refetch } = useFetch(() => api.integrations());
  if (!data) return null;
  const { gmail, notion } = data;

  return (
    <section>
      <h2 className="mb-3 text-sm font-medium">Integrations</h2>
      <div className="space-y-3">
        <Card className="divide-y divide-line">
          <Row
            title="Gmail"
            hint={gmail.configured
              ? `Connected (read-only). ${gmail.last_sync ? `Last synced ${relativeTime(gmail.last_sync)}.` : 'Not synced yet.'} Run it from the Inbox page.`
              : 'Not connected. Set GMAIL_USER and GMAIL_APP_PASSWORD (a Google app password) in the backend .env.'}
          >
            <span className={`text-xs ${gmail.configured ? 'text-accent' : 'text-muted'}`}>{gmail.configured ? 'on' : 'off'}</span>
          </Row>
          <Row
            title="Notion"
            hint={notion.configured
              ? notion.database_url
                ? 'Pushes jobs scoring 60+ and every tracked application to your "Job Search Pipeline" database. One-way; notes you add in Notion are kept.'
                : notion.parent_page_set
                  ? 'Ready. The first sync creates a "Job Search Pipeline" database under your page.'
                  : 'Set NOTION_PARENT_PAGE_ID to a page shared with your integration.'
              : 'Not connected. Create an integration at notion.so/my-integrations, share a page with it, and set NOTION_API_TOKEN and NOTION_PARENT_PAGE_ID in the backend .env.'}
          >
            {notion.database_url ? (
              <a href={notion.database_url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline">
                Open database
              </a>
            ) : (
              <span className={`text-xs ${notion.configured ? 'text-accent' : 'text-muted'}`}>{notion.configured ? 'on' : 'off'}</span>
            )}
          </Row>
        </Card>
        {notion.configured && (
          <TaskPanel type="notion-sync" label="Sync to Notion" disabled={!notion.database_url && !notion.parent_page_set} onDone={refetch} />
        )}
      </div>
    </section>
  );
}

function Row({ title, hint, children }) {
  return (
    <div className="flex items-center justify-between gap-6 p-4">
      <div>
        <p className="text-sm text-body">{title}</p>
        <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-muted">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
        checked ? 'bg-accent' : 'bg-line-strong'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-canvas transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}
