/**
 * API response shapes, as JSDoc typedefs.
 *
 * This mirrors `src/api/serialize.js` in the backend repo. Since the two repos
 * are separate and neither compiles, this file buys editor autocomplete rather
 * than enforcement — the real contract is checked by the API response tests on
 * the backend side, which is where drift would actually break something.
 *
 * Keep it in sync when serialize.js changes.
 */

/**
 * @typedef {object} Salary
 * @property {number|null} min
 * @property {number|null} max
 * @property {string} currency
 * @property {string} period
 * @property {string} raw
 */

/**
 * @typedef {object} ScoreBreakdown
 * @property {number} skills
 * @property {number} experience
 * @property {number} role
 * @property {number} location
 * @property {number} company_quality
 * @property {number} growth
 */

/**
 * @typedef {object} JobListItem
 * @property {string} id
 * @property {string} fingerprint
 * @property {string} title
 * @property {string} company
 * @property {string} location
 * @property {boolean} remote
 * @property {string} url                      the preferred (usually official) apply URL
 * @property {string} source
 * @property {Array<{id: string, kind: string, url: string}>} sources   the dedupe trail
 * @property {number} match_score              0–100
 * @property {'APPLY_NOW'|'APPLY'|'REVIEW'|'SKIP'} priority
 * @property {string} status
 * @property {'NEW'|'UPDATED'|'UNCHANGED'|'REMOVED'|'CLOSING_SOON'} change_state
 * @property {ScoreBreakdown|null} score_breakdown
 * @property {string[]} matched_skills
 * @property {string[]} missing_skills
 * @property {string[]} skills
 * @property {Salary|null} salary              null means undisclosed, NOT zero
 * @property {{min: number|null, max: number|null, raw: string}|null} experience_required
 * @property {string|null} posted_date
 * @property {string|null} first_seen
 * @property {string|null} last_seen
 * @property {string[]} missing_fields         gaps the source never provided
 * @property {boolean} has_tailoring
 */

/**
 * @typedef {JobListItem & {
 *   description: string,
 *   source_url: string,
 *   score_reasons: string[],
 *   notes: string,
 *   applied_at: string|null,
 *   interview_stage: string,
 *   status_history: Array<{from: string|null, to: string, at: string, actor: string, note: string}>,
 *   tailoring: object|null
 * }} JobDetail
 */

/**
 * @typedef {object} QueueListItem
 * @property {string} id
 * @property {string} job_id
 * @property {string} company
 * @property {string} title
 * @property {string} location
 * @property {string} url                      the official application page
 * @property {number} match_score
 * @property {'GENERATING'|'READY_FOR_REVIEW'|'SUBMITTED_BY_HUMAN'|'DISCARDED'|'FAILED'} status
 * @property {string|null} created_at
 * @property {string|null} submitted_at
 * @property {'human'|null} submitted_by       never anything else
 * @property {number} issue_count
 * @property {number} unanswered_count         screening questions needing a human
 * @property {{provider: string, model: string, at: string|null}|null} generated_by
 */

/**
 * @typedef {object} ScreeningAnswer
 * @property {string} question
 * @property {string} answer                   empty when needs_human is true
 * @property {boolean} grounded                is it supported by the master resume?
 * @property {boolean} needs_human             the agent refused to guess
 * @property {string} reason
 */

/**
 * @typedef {QueueListItem & {
 *   tailored_resume: string,
 *   cover_letter: string,
 *   recruiter_message: string,
 *   resume_version: string,
 *   screening_answers: ScreeningAnswer[],
 *   potential_issues: string[],
 *   submission_note: string,
 *   generation_error: string,
 *   submission: {performed_by: 'human', agent_can_submit: false, notice: string}
 * }} QueueDetail
 */

/**
 * @typedef {object} SourceResult
 * @property {string} id
 * @property {string} kind
 * @property {boolean} ok
 * @property {number} fetched
 * @property {number} kept
 * @property {number} duration_ms
 * @property {string} error
 * @property {number} charged_usd
 */

/**
 * @typedef {object} RunSummary
 * @property {string} id
 * @property {'cli'|'api'|'cron'} trigger
 * @property {'RUNNING'|'SUCCESS'|'PARTIAL'|'FAILED'|'CANCELLED'} status
 * @property {string} phase
 * @property {{current: number, total: number}} progress
 * @property {string|null} started_at
 * @property {string|null} finished_at
 * @property {number} duration_ms
 * @property {Record<string, number>} counts
 * @property {SourceResult[]} per_source
 * @property {Array<{provider: string, model: string, requests: number, input_tokens: number, output_tokens: number, failures: number, failovers_out: number}>} llm_usage
 * @property {boolean} llm_degraded            true when tailoring was skipped
 * @property {number} total_charged_usd
 * @property {number} error_count
 */

/**
 * @typedef {RunSummary & {
 *   messages: Array<{at: string, text: string}>,
 *   errors: Array<{at: string, stage: string, message: string}>,
 *   options: object
 * }} RunDetail
 */

/**
 * @typedef {object} ProviderState
 * @property {'groq'|'gemini'} provider
 * @property {string} label
 * @property {boolean} enabled
 * @property {number} priority                 lower runs first
 * @property {string} model
 * @property {'HEALTHY'|'COOLING_DOWN'|'RATE_LIMITED'|'QUOTA_EXHAUSTED'|'BAD_KEY'|'UNKNOWN'} health
 * @property {boolean} available
 * @property {string|null} cooldown_until
 * @property {number} cooldown_remaining_seconds
 * @property {number} consecutive_failures
 * @property {string} last_error
 * @property {boolean} has_api_key
 * @property {string} console_url
 * @property {{date: string, requests: number, input_tokens: number, output_tokens: number, failures: number}} usage
 * @property {number|null} daily_request_cap
 */

/**
 * @typedef {object} Stats
 * @property {{total_jobs: number, apply_now: number, in_triage: number, awaiting_approval: number, applied: number, interviewing: number, offers: number}} headline
 * @property {object} jobs
 * @property {object} queue
 * @property {{recent: RunSummary[], active_run_id: string|null, last_successful: RunSummary|null}} runs
 * @property {Array<{provider: string, enabled: boolean, health: string, available: boolean, cooldown_remaining_seconds: number, requests_today: number, daily_request_cap: number|null}>} llm
 * @property {Array<{id: string, title: string, company: string, match_score: number, url: string}>} top_opportunities
 */

export {};
