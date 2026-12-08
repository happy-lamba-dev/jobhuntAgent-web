'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/hooks.js';
import { Button, Card, ErrorPanel, Skeleton, Spinner } from '@/components/ui.jsx';
import { Field, inputClass } from '@/components/AuthForm.jsx';
import { TaskPanel } from '@/components/TaskPanel.jsx';

/**
 * Your profile: who you are and what you want.
 *
 * Every job a run finds is scored against this — skills, titles, locations,
 * experience — and the contact block of every generated CV and cover letter is
 * taken from it. It is yours alone; other people on this site have their own.
 */

const LIST_FIELDS = [
  'preferred_locations', 'acceptable_locations', 'skills', 'adjacent_skills',
  'target_titles', 'acceptable_titles', 'excluded_titles', 'keywords',
];

const toText = (list) => (list ?? []).join(', ');
const toList = (text) =>
  String(text ?? '')
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

/** API profile → form state (lists become editable comma-separated text). */
function toForm(profile) {
  const form = { ...profile, links: { ...profile.links } };
  for (const key of LIST_FIELDS) form[key] = toText(profile[key]);
  return form;
}

function fromForm(form) {
  const profile = { ...form, links: { ...form.links } };
  for (const key of LIST_FIELDS) profile[key] = toList(form[key]);
  for (const key of ['experience_years', 'target_min_years', 'target_max_years']) {
    profile[key] = Number(form[key]) || 0;
  }
  return profile;
}

export default function ProfilePage() {
  const { data, error, loading, refetch } = useFetch(() => api.profile());

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;
  if (loading && !data) return <Skeleton rows={5} />;

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted">
          Jobs are scored against this, and your CVs and cover letters use its contact details. Only you can see it.
        </p>
      </header>

      <ProfileForm initial={data.profile} gaps={data.user.profile_gaps} onSaved={refetch} />
      <JobSource current={data.job_source} gmailConnected={data.user.integrations.gmail_connected} onChange={refetch} />
      <Connections user={data.user} onChange={refetch} />
      <PasswordForm />
    </div>
  );
}

function Section({ title, hint, children }) {
  return (
    <section>
      <h2 className="text-sm font-medium">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <Card className="mt-3 space-y-4 p-4">{children}</Card>
    </section>
  );
}

/**
 * Take the user to the input the API rejected: scroll it to the middle of the
 * screen (clear of the sticky save bar), focus it, and put the caret at the end
 * so an over-long list's tail is visible.
 */
function goToField(form, field) {
  const input = form?.querySelector(`[name="${CSS.escape(field)}"]`);
  if (!input) return;
  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
  input.focus({ preventScroll: true });
  if (typeof input.setSelectionRange === 'function' && input.type !== 'number' && input.type !== 'email') {
    const end = input.value.length;
    input.setSelectionRange(end, end);
    input.scrollLeft = input.scrollWidth;
  }
}

function ProfileForm({ initial, gaps, onSaved }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);
  const [badField, setBadField] = useState(null);
  const formRef = useRef(null);

  useEffect(() => setForm(toForm(initial)), [initial]);

  const set = (key) => (event) => {
    if (badField === key) setBadField(null);
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };
  const setLink = (key) => (event) => {
    if (badField === `links.${key}`) setBadField(null);
    setForm((current) => ({ ...current, links: { ...current.links, [key]: event.target.value } }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    setBadField(null);
    try {
      const result = await api.saveProfile(fromForm(form));
      setStatus({ ok: true, text: result.message });
      onSaved();
    } catch (caught) {
      setStatus({ ok: false, text: caught.message });
      const field = caught.body?.field;
      if (field) {
        setBadField(field);
        goToField(formRef.current, field);
      }
    } finally {
      setSaving(false);
    }
  };

  const listHint = 'Separate with commas.';

  return (
    <form ref={formRef} onSubmit={save} className="space-y-8">
      {gaps.length > 0 && (
        <Card className="border-warn/30 bg-warn-wash p-4">
          <p className="text-sm font-medium text-warn">Finish your profile to start finding jobs</p>
          <p className="mt-0.5 text-xs text-secondary">Still needed: {gaps.join(', ')}.</p>
        </Card>
      )}

      <Section title="What you're looking for" hint="The job boards are searched for these titles, and each job's title is scored against them.">
        <Field label="Job titles you want" hint={`Full credit. e.g. backend engineer, full stack developer. ${listHint}`}>
          <textarea rows={2} value={form.target_titles} name="target_titles" aria-invalid={badField === 'target_titles'} onChange={set('target_titles')} className={inputClass} />
        </Field>
        <Field label="Titles that are also fine" hint={`Partial credit. ${listHint}`}>
          <textarea rows={2} value={form.acceptable_titles} name="acceptable_titles" aria-invalid={badField === 'acceptable_titles'} onChange={set('acceptable_titles')} className={inputClass} />
        </Field>
        <Field label="Never show titles containing" hint={`These jobs are skipped outright. ${listHint}`}>
          <textarea rows={2} value={form.excluded_titles} name="excluded_titles" aria-invalid={badField === 'excluded_titles'} onChange={set('excluded_titles')} className={inputClass} />
        </Field>
        <Field label="Extra search keywords" hint={listHint}>
          <input value={form.keywords} name="keywords" aria-invalid={badField === 'keywords'} onChange={set('keywords')} className={inputClass} />
        </Field>
      </Section>

      <Section title="Skills" hint="Matched against each posting's description.">
        <Field label="Skills you have" hint={`On your resume. Full credit when a job asks for them. ${listHint}`}>
          <textarea rows={3} value={form.skills} name="skills" aria-invalid={badField === 'skills'} onChange={set('skills')} className={inputClass} />
        </Field>
        <Field label="Skills you know a little" hint={`Partial credit. ${listHint}`}>
          <textarea rows={2} value={form.adjacent_skills} name="adjacent_skills" aria-invalid={badField === 'adjacent_skills'} onChange={set('adjacent_skills')} className={inputClass} />
        </Field>
      </Section>

      <Section title="Experience and location">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Years of experience">
            <input type="number" min="0" max="50" step="0.5" value={form.experience_years} name="experience_years" aria-invalid={badField === 'experience_years'} onChange={set('experience_years')} className={inputClass} />
          </Field>
          <Field label="Target roles from (years)">
            <input type="number" min="0" max="50" step="0.5" value={form.target_min_years} name="target_min_years" aria-invalid={badField === 'target_min_years'} onChange={set('target_min_years')} className={inputClass} />
          </Field>
          <Field label="to (years)">
            <input type="number" min="0" max="50" step="0.5" value={form.target_max_years} name="target_max_years" aria-invalid={badField === 'target_max_years'} onChange={set('target_max_years')} className={inputClass} />
          </Field>
        </div>
        <Field label="Preferred cities" hint={`Full credit. ${listHint}`}>
          <input value={form.preferred_locations} name="preferred_locations" aria-invalid={badField === 'preferred_locations'} onChange={set('preferred_locations')} className={inputClass} />
        </Field>
        <Field label="Also acceptable" hint={`Partial credit. ${listHint}`}>
          <input value={form.acceptable_locations} name="acceptable_locations" aria-invalid={badField === 'acceptable_locations'} onChange={set('acceptable_locations')} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where you live">
            <input value={form.base_location} name="base_location" aria-invalid={badField === 'base_location'} onChange={set('base_location')} className={inputClass} />
          </Field>
          <Field label="Country you can work in" hint="Jobs outside it are dropped unless remote.">
            <input value={form.work_country} name="work_country" aria-invalid={badField === 'work_country'} onChange={set('work_country')} className={inputClass} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.open_to_remote} name="open_to_remote" aria-invalid={badField === 'open_to_remote'} onChange={set('open_to_remote')} />
            Open to remote
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.open_to_relocation} name="open_to_relocation" aria-invalid={badField === 'open_to_relocation'} onChange={set('open_to_relocation')} />
            Open to relocating
          </label>
        </div>
      </Section>

      <Section title="Contact details" hint="The header of every CV and cover letter generated for you.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input required value={form.name} name="name" aria-invalid={badField === 'name'} onChange={set('name')} className={inputClass} />
          </Field>
          <Field label="Headline" hint="e.g. Backend Engineer">
            <input value={form.headline} name="headline" aria-invalid={badField === 'headline'} onChange={set('headline')} className={inputClass} />
          </Field>
          <Field label="Contact email" hint="Defaults to your login email.">
            <input type="email" value={form.contact_email} name="contact_email" aria-invalid={badField === 'contact_email'} onChange={set('contact_email')} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input value={form.phone} name="phone" aria-invalid={badField === 'phone'} onChange={set('phone')} className={inputClass} />
          </Field>
          <Field label="Location shown on CV">
            <input value={form.display_location} name="display_location" aria-invalid={badField === 'display_location'} onChange={set('display_location')} className={inputClass} />
          </Field>
          <Field label="LinkedIn URL">
            <input type="url" value={form.links.linkedin} name="links.linkedin" aria-invalid={badField === 'links.linkedin'} onChange={setLink('linkedin')} className={inputClass} />
          </Field>
          <Field label="GitHub URL" hint="Expand reads your public repositories from here.">
            <input type="url" value={form.links.github} name="links.github" aria-invalid={badField === 'links.github'} onChange={setLink('github')} className={inputClass} />
          </Field>
          <Field label="Portfolio URL">
            <input type="url" value={form.links.portfolio} name="links.portfolio" aria-invalid={badField === 'links.portfolio'} onChange={setLink('portfolio')} className={inputClass} />
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-4 z-10 flex items-center gap-3 rounded-xl border border-line bg-surface/95 p-3 backdrop-blur">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving && <Spinner />}
          Save profile
        </Button>
        {status && <span className={`text-xs ${status.ok ? 'text-accent' : 'text-danger'}`}>{status.text}</span>}
      </div>
    </form>
  );
}

const SOURCES = [
  { value: 'all', label: 'Job boards', hint: 'Company career pages, Adzuna and other public boards, filtered by your profile.' },
  { value: 'both', label: 'Job boards + LinkedIn alerts', hint: 'Also imports the LinkedIn job-alert emails in your Gmail.', gmail: true },
  { value: 'linkedin-alerts', label: 'LinkedIn alerts only', hint: 'Only the jobs from your LinkedIn alert emails.', gmail: true },
];

function JobSource({ current, gmailConnected, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const pick = async (value) => {
    setBusy(true);
    setError(null);
    try {
      await api.setJobSource(value);
      onChange();
    } catch (caught) {
      setError(caught.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2 className="text-sm font-medium">Where your jobs come from</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {SOURCES.map((source) => {
          const locked = source.gmail && !gmailConnected;
          const active = current === source.value;
          return (
            <button
              key={source.value}
              type="button"
              disabled={busy || locked}
              onClick={() => pick(source.value)}
              className={`rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                active ? 'border-info/50 bg-info-wash' : 'border-line bg-surface hover:border-line-strong hover:bg-raised'
              }`}
            >
              <span className={`text-sm font-medium ${active ? 'text-info' : 'text-body'}`}>{source.label}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-muted">
                {locked ? 'Connect Gmail below to use this.' : source.hint}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </section>
  );
}

function Connections({ user, onChange }) {
  const { integrations } = user;
  const [gmail, setGmail] = useState({ gmail_user: integrations.gmail_user, gmail_app_password: '' });
  const [notion, setNotion] = useState({ notion_token: '', notion_parent_page_id: integrations.notion_parent_page_id });
  const [busy, setBusy] = useState(null);
  const [status, setStatus] = useState({});

  const submit = async (which, fields) => {
    setBusy(which);
    setStatus((current) => ({ ...current, [which]: null }));
    try {
      await api.saveIntegrations(fields);
      setStatus((current) => ({ ...current, [which]: { ok: true, text: 'Saved.' } }));
      setGmail((current) => ({ ...current, gmail_app_password: '' }));
      setNotion((current) => ({ ...current, notion_token: '' }));
      onChange();
    } catch (caught) {
      setStatus((current) => ({ ...current, [which]: { ok: false, text: caught.message } }));
    } finally {
      setBusy(null);
    }
  };

  const Status = ({ which }) =>
    status[which] ? (
      <span className={`text-xs ${status[which].ok ? 'text-accent' : 'text-danger'}`}>{status[which].text}</span>
    ) : null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-medium">Connections</h2>
        <p className="mt-0.5 text-xs text-muted">
          Stored encrypted, used only for your own syncs, and never shown again after you save them.
        </p>
      </div>

      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Gmail</p>
          <span className={`text-xs ${integrations.gmail_connected ? 'text-accent' : 'text-muted'}`}>
            {integrations.gmail_connected ? `connected · ${integrations.gmail_user}` : 'not connected'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Read-only. Used for LinkedIn job alerts and for spotting interview invites and rejections (Inbox). Needs an{' '}
          <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-info hover:underline">
            app password
          </a>{' '}
          — turn on 2-Step Verification, then create one. Not your normal Google password.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Gmail address">
            <input
              type="email"
              value={gmail.gmail_user}
              onChange={(event) => setGmail({ ...gmail, gmail_user: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="App password">
            <input
              type="password"
              autoComplete="off"
              placeholder={integrations.gmail_connected ? '•••• saved — enter a new one to replace' : 'xxxx xxxx xxxx xxxx'}
              value={gmail.gmail_app_password}
              onChange={(event) => setGmail({ ...gmail, gmail_app_password: event.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" disabled={busy === 'gmail' || !gmail.gmail_app_password} onClick={() => submit('gmail', gmail)}>
            {busy === 'gmail' && <Spinner />}
            {integrations.gmail_connected ? 'Update' : 'Connect Gmail'}
          </Button>
          {integrations.gmail_connected && (
            <Button size="sm" variant="danger" disabled={busy === 'gmail'} onClick={() => submit('gmail', { clear_gmail: true })}>
              Disconnect
            </Button>
          )}
          <Status which="gmail" />
        </div>
      </Card>

      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Notion</p>
          <span className={`text-xs ${integrations.notion_connected ? 'text-accent' : 'text-muted'}`}>
            {integrations.notion_connected ? 'connected' : 'not connected'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Optional. Pushes your jobs to a Notion database. Create an internal integration at{' '}
          <a href="https://www.notion.so/my-integrations" target="_blank" rel="noopener noreferrer" className="text-info hover:underline">
            notion.so/my-integrations
          </a>
          , share a page with it, and paste the token and that page&apos;s link here.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Integration token">
            <input
              type="password"
              autoComplete="off"
              placeholder={integrations.notion_connected ? '•••• saved — enter a new one to replace' : 'ntn_…'}
              value={notion.notion_token}
              onChange={(event) => setNotion({ ...notion, notion_token: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Page link or id">
            <input
              value={notion.notion_parent_page_id}
              onChange={(event) => setNotion({ ...notion, notion_parent_page_id: event.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" disabled={busy === 'notion'} onClick={() => submit('notion', notion)}>
            {busy === 'notion' && <Spinner />}
            Save
          </Button>
          {integrations.notion_connected && (
            <Button size="sm" variant="danger" disabled={busy === 'notion'} onClick={() => submit('notion', { clear_notion: true })}>
              Disconnect
            </Button>
          )}
          <Status which="notion" />
        </div>
      </Card>

      {integrations.notion_connected && (
        <TaskPanel type="notion-sync" label="Sync to Notion" disabled={!integrations.notion_parent_page_id} onDone={onChange} />
      )}
    </section>
  );
}

function PasswordForm() {
  const [fields, setFields] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const result = await api.changePassword(fields.current, fields.next);
      setStatus({ ok: true, text: result.message });
      setFields({ current: '', next: '' });
    } catch (caught) {
      setStatus({ ok: false, text: caught.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2 className="text-sm font-medium">Password</h2>
      <Card className="mt-3 p-4">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password">
              <input
                type="password"
                autoComplete="current-password"
                required
                value={fields.current}
                onChange={(event) => setFields({ ...fields, current: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="New password" hint="At least 8 characters. Signs out your other devices.">
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={fields.next}
                onChange={(event) => setFields({ ...fields, next: event.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={busy}>
              {busy && <Spinner />}
              Change password
            </Button>
            {status && <span className={`text-xs ${status.ok ? 'text-accent' : 'text-danger'}`}>{status.text}</span>}
          </div>
        </form>
      </Card>
    </section>
  );
}
