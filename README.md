# Job Hunt Dashboard

The UI for [`jobhuntAgent`](../jobhuntAgent). Next.js 15, React 19, Tailwind 4. Plain JavaScript — no TypeScript, no build step beyond Next's own.

> **Using the site (not developing it)?** See [USER_GUIDE.md](USER_GUIDE.md): sign-up, profile, connecting Gmail, LinkedIn alerts and the daily workflow.

It is a thin client. All state lives in the agent's database and is read through the agent's local API; this app holds no business logic of its own.

## Running it

The agent's API must be running first — it binds to `127.0.0.1`, so both have to be on the same machine.

```bash
npm install
cp .env.local.example .env.local    # already done if .env.local exists
npm run dev                         # http://localhost:3000
```

Or start both at once from the agent repo: `npm run dev`.

`.env.local` holds one value:

```
API_INTERNAL_URL=http://127.0.0.1:4000
```

The browser only ever calls `/api/*` on this dashboard; `next.config.mjs`
forwards it to the agent API. That keeps the session cookie first-party and
httpOnly, and lets other devices use the site (e.g. through `ngrok http 3000`)
without exposing the API. Signed-out visitors are sent to `/login`
(`middleware.js`); new people sign up at `/signup` and fill in their Profile.

If a page says "the agent API is not running", that is exactly what it means — start `npm run api` in the agent repo.

## The screens

| | |
|---|---|
| **Dashboard** | Where the hunt stands. One `/api/stats` call — six tiles fetched separately would mean six round trips and six spinners on every load. |
| **Jobs** | The archive: everything ever seen, including skipped and delisted. Filters live in the URL, so a filtered view is a link and back/forward work properly. |
| **Triage** | The 70–89 band — what the scorer was not confident enough to decide alone. Fully keyboard-driven (`j`/`k` to move, `a` to approve, `s` to skip) with optimistic writes and rollback, because waiting a round trip per job across thirty of them feels like wading. |
| **Review** | Prepared applications waiting on you. Nothing here can submit — see below. |
| **Resume** | Your master resume. Deliberately plain: one text area, one save. |
| **Profile** | What your jobs are scored against, where they come from, your Gmail/Notion connections, and your password. |
| **Settings** | Which LLM writes your applications; provider health. Provider on/off and order are admin-only. |

## Two things the UI is careful about

**It cannot submit an application.** The review screen has no submit action because the API has no submit endpoint. "Mark as submitted" records what *you* already did by hand, and the safety notice on that screen is standing, not a dismissible toast.

**It never spends money.** Every call here is a database read. The agent's API process is structurally forbidden from calling a model, so browsing and polling cost nothing — you can leave a tab open.

## Job detail

The score is shown broken down by dimension rather than as a bare number. The whole point of a deterministic scorer is that its reasoning can be inspected, and "82" is not a reason. The weights are sent by the API rather than duplicated here, because they are configuration and can change.

The apply button points at the company's own URL wherever dedupe found one; job-board entries are listed underneath as provenance, not as the thing to click.

## Layout

```
app/
  page.jsx          dashboard
  jobs/             list + detail
  triage/           the decision feed
  queue/            review + one application in full
  resume/           master resume
  settings/         LLM providers
components/
  ui.jsx            shared primitives — small enough to live in one file
  JobCard.jsx       a job in the triage feed
  Nav.jsx
  RunButton.jsx
lib/
  api.js            fetch wrapper; every endpoint the app uses
  hooks.js          useFetch, usePolling, useMutation, useKeyboard, useCopy
  shapes.js         JSDoc typedefs mirroring the API's serializers
```

`lib/shapes.js` mirrors the agent's `src/api/serialize.js`. Neither side compiles, so the contract is enforced by the API's response tests rather than by a type checker — if you change a serializer, change both.

```bash
npm run build    # verifies every route compiles
```
