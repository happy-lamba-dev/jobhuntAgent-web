/**
 * Typed-ish fetch wrapper around the local agent API.
 *
 * Every call here is a plain database read or a metadata write. None of them
 * can trigger a model call — the API process refuses those outright — so
 * navigating this dashboard is always free.
 *
 * Shapes are documented in lib/shapes.js.
 */

/**
 * Requests go to this dashboard's own /api/*, which next.config.mjs proxies to
 * the agent API on 127.0.0.1. Same origin is what lets the httpOnly session
 * cookie ride along on every call — and what makes the site work from another
 * device (e.g. through an ngrok tunnel).
 */
const BASE = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';

/** Paths that must not bounce to /login on a 401 — they ARE the login. */
const AUTH_PATHS = ['/api/auth/login', '/api/auth/signup', '/api/auth/me', '/api/auth/config'];

function redirectToLogin() {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (pathname === '/login' || pathname === '/signup') return;
  window.location.href = `/login?next=${encodeURIComponent(pathname + search)}`;
}

/** Thrown for any non-2xx response, carrying the API's own message. */
export class ApiError extends Error {
  /** @param {number} status @param {string} message @param {any} [body] */
  constructor(status, message, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/**
 * @param {string} path
 * @param {RequestInit & {query?: Record<string, any>}} [options]
 */
async function request(path, options = {}) {
  const { query, ...init } = options;

  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }

  let response;
  try {
    response = await fetch(url, {
      credentials: 'same-origin',
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    // The single most common failure in local development, so name the fix
    // rather than surfacing a bare "Failed to fetch".
    throw new ApiError(
      0,
      'Cannot reach the server. Check your connection, or ask whoever runs this site to start the API.',
      { cause: String(error) },
    );
  }

  const text = await response.text();
  const body = text ? safeJson(text) : null;

  if (response.status === 401 && !AUTH_PATHS.includes(path)) redirectToLogin();

  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? `Request failed (${response.status})`, body);
  }

  return body;
}

/** @param {string} text */
function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 300) };
  }
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
const put = (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body ?? {}) });
const del = (path) => request(path, { method: 'DELETE' });

export const api = {
  base: BASE,

  health: () => request('/api/health'),

  // --- account ------------------------------------------------------------
  authConfig: () => request('/api/auth/config'),
  me: () => request('/api/auth/me'),
  signup: (fields) => post('/api/auth/signup', fields),
  login: (email, password) => post('/api/auth/login', { email, password }),
  logout: () => post('/api/auth/logout'),
  changePassword: (currentPassword, newPassword) =>
    post('/api/auth/password', { current_password: currentPassword, new_password: newPassword }),

  // --- profile: what your jobs are scored against ----------------------------
  profile: () => request('/api/profile'),
  saveProfile: (profile) => put('/api/profile', { profile }),
  setJobSource: (jobSource) => put('/api/profile/job-source', { job_source: jobSource }),
  saveIntegrations: (fields) => put('/api/profile/integrations', fields),

  // --- jobs ---------------------------------------------------------------
  /** @param {Record<string, any>} [filters] */
  jobs: (filters) => request('/api/jobs', { query: filters }),
  job: (id) => request(`/api/jobs/${id}`),
  /** The 70–89 band the triage feed works through. */
  triage: (filters = {}) => request('/api/jobs', { query: { band: 'triage', limit: 100, ...filters } }),
  setJobStatus: (id, status, note) => post(`/api/jobs/${id}/status`, { status, note }),
  approveJob: (id, note) => post(`/api/jobs/${id}/approve`, { note }),

  // --- master resume ------------------------------------------------------
  /**
   * The one piece of content every tailored application is grounded in. Read
   * and replace only — there is no partial edit, because the agent is later
   * told this exact text is the only permitted source of facts.
   */
  resume: () => request('/api/resume'),
  saveResume: (content, sourceFilename = '') =>
    put('/api/resume', { content, source_filename: sourceFilename }),
  deleteResume: () => del('/api/resume'),

  // --- application queue --------------------------------------------------
  queue: (filters) => request('/api/queue', { query: filters }),
  queueEntry: (id) => request(`/api/queue/${id}`),
  /** Direct link to a compiled PDF — opened in a new tab, not fetched. */
  queuePdfUrl: (id, file) => new URL(`/api/queue/${id}/${file}`, BASE).toString(),
  /**
   * Records that the HUMAN submitted the application by hand. This does not
   * submit anything — there is no endpoint that would.
   */
  markSubmittedByHuman: (id, note) => post(`/api/queue/${id}/submitted`, { note }),
  discardQueueEntry: (id, reason) => post(`/api/queue/${id}/discard`, { reason }),

  // --- runs ---------------------------------------------------------------
  stats: () => request('/api/stats'),
  changes: () => request('/api/stats/changes'),
  runs: (limit = 10) => request('/api/agent/runs', { query: { limit } }),
  run: (id) => request(`/api/agent/runs/${id}`),
  startRun: (options = {}) => post('/api/agent/run', options),
  cancelRun: (id) => post(`/api/agent/runs/${id}/cancel`),
  plan: (only) => request('/api/agent/plan', { query: { only } }),

  // --- background tasks (upskill, expand, gmail-sync, notion-sync) ---------
  /**
   * Starting a task forks a worker on the backend and returns at once; poll
   * the task for progress. Model calls happen in that worker, never here.
   */
  startTask: (type, params) => post(`/api/tasks/${type}`, params),
  task: (id) => request(`/api/tasks/${id}`),
  latestTask: (type, query) => request(`/api/tasks/latest/${type}`, { query }),
  cancelTask: (id) => post(`/api/tasks/${id}/cancel`),
  integrations: () => request('/api/tasks/integrations'),
  /** Appends the ticked Expand proposals to the master resume. No model call. */
  applyExpand: (id, accept) => post(`/api/tasks/${id}/expand/apply`, { accept }),

  // --- gmail sync proposals ------------------------------------------------
  mailSignals: (status) => request('/api/mail/signals', { query: { status } }),
  approveMailSignal: (id) => post(`/api/mail/signals/${id}/approve`),
  skipMailSignal: (id) => post(`/api/mail/signals/${id}/skip`),

  // --- LLM settings -------------------------------------------------------
  llmSettings: () => request('/api/settings/llm'),
  llmHealth: () => request('/api/settings/llm/health'),
  updateLlmSettings: (patch) => put('/api/settings/llm', patch),
  /** The one call that reaches a provider — capped and rate limited server-side. */
  testProvider: (provider) => post('/api/settings/llm/test', { provider }),
};

export default api;
