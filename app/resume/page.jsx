'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch, useMutation } from '@/lib/hooks.js';
import { Card, Button, Spinner, ErrorPanel, Skeleton, relativeTime } from '@/components/ui.jsx';

/**
 * The master resume.
 *
 * Everything the agent writes — every tailored resume, cover letter and
 * screening answer — is grounded in this text and nothing else. That makes it
 * the most consequential screen in the app, so it is deliberately plain: one
 * text area, one save. No rich editor, no server-side cleanup, no "improve this
 * for me" button. What you save is byte-for-byte what the model is later told
 * is the only permitted source of facts about you.
 *
 * Upload reads the file in the browser and drops its text into the same box, so
 * uploading and pasting end at exactly the same place — there is no second,
 * unreviewed path into the database.
 */

/** Files we can read as text. A PDF would arrive as binary and is refused. */
const ACCEPTED = '.md,.markdown,.txt,.text';

export default function ResumePage() {
  const { data, error, loading, refetch } = useFetch(() => api.resume());
  const { run, pending } = useMutation();

  const [draft, setDraft] = useState('');
  const [filename, setFilename] = useState('');
  const [notice, setNotice] = useState(null);
  const [failure, setFailure] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const fileInput = useRef(null);

  // Seed the editor once the saved version arrives. Keyed on the hash so a
  // reload after saving picks up the stored text, but typing is never clobbered
  // by a background refetch of the same version.
  useEffect(() => {
    if (data) setDraft(data.content ?? '');
  }, [data?.hash, data?.present]);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;
  if (loading && !data) return <Skeleton rows={5} />;

  const limits = data?.limits ?? { min_chars: 200, max_chars: 60_000 };
  const chars = draft.trim().length;
  const tooShort = chars > 0 && chars < limits.min_chars;
  const tooLong = chars > limits.max_chars;
  const dirty = draft.trim() !== (data?.content ?? '').trim();
  const canSave = chars > 0 && !tooShort && !tooLong && dirty && !pending;

  /** @param {File} file */
  const readFile = async (file) => {
    setFailure(null);
    setNotice(null);

    if (/\.(pdf|docx?|rtf|pages)$/i.test(file.name)) {
      setFailure(
        `${file.name} is not plain text, so reading it here would store binary rather than your ` +
          'resume. Open it, copy the text, and paste it into the box below — or export it as ' +
          '.md/.txt first.',
      );
      return;
    }

    try {
      const text = await file.text();
      setDraft(text);
      setFilename(file.name);
      setNotice(`Loaded ${file.name}. Nothing is saved until you press Save.`);
    } catch {
      setFailure(`Could not read ${file.name}.`);
    }
  };

  const save = async () => {
    setFailure(null);
    setNotice(null);
    try {
      const result = await run(() => api.saveResume(draft, filename));
      setNotice(result.message);
      setFilename('');
      refetch();
    } catch (caught) {
      setFailure(caught.message);
    }
  };

  const remove = async () => {
    setFailure(null);
    setNotice(null);
    try {
      const result = await run(() => api.deleteResume());
      setNotice(result.message);
      setDraft('');
      setConfirmingDelete(false);
      refetch();
    } catch (caught) {
      setFailure(caught.message);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Master resume</h1>
          <p className="mt-1 text-sm text-muted">
            {data?.present ? (
              <>
                version {data.version} · {data.char_count.toLocaleString()} characters · saved{' '}
                {relativeTime(data.updated_at)}
                <span className="mx-1.5 text-line-strong">·</span>
                <span className="font-mono text-[11px]">{data.short_hash}</span>
              </>
            ) : (
              'Not provided yet — the agent cannot prepare applications without it.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) readFile(file);
              event.target.value = '';
            }}
          />
          <Button size="md" onClick={() => fileInput.current?.click()}>
            Upload .md / .txt
          </Button>
          <Button variant="primary" size="md" onClick={save} disabled={!canSave}>
            {pending ? <Spinner /> : null}
            {dirty || !data?.present ? 'Save resume' : 'Saved'}
          </Button>
        </div>
      </header>

      {/*
        This notice is standing, not a one-time toast. Anyone editing this box
        should know what the text is used for before they change it.
      */}
      <Card className="border-info/25 bg-info-wash p-4">
        <p className="text-sm font-medium text-info">This is the only thing the agent may claim</p>
        <p className="mt-1 text-xs leading-relaxed text-secondary">
          Tailored resumes and cover letters are rewritten <em>from</em> this text — reordered and
          rephrased, never extended. A technology, employer, metric or degree that is not here will
          not appear in anything the agent writes; it gets reported as a gap instead. So the more
          complete and accurate this is, the better every application gets.
        </p>
      </Card>

      {failure && (
        <Card className="border-danger/30 bg-danger-wash p-4">
          <p className="text-xs leading-relaxed text-danger">{failure}</p>
        </Card>
      )}

      {notice && !failure && (
        <Card className="border-accent/30 bg-accent-wash p-4">
          <p className="text-xs leading-relaxed text-accent">{notice}</p>
        </Card>
      )}

      {data?.stale_applications > 0 && (
        <Card className="border-warn/30 bg-warn-wash p-4">
          <p className="text-sm font-medium text-warn">
            {data.stale_applications} prepared application
            {data.stale_applications > 1 ? 's were' : ' was'} written against an older version
          </p>
          <p className="mt-1 text-xs leading-relaxed text-secondary">
            Editing the resume does not rewrite work already waiting in Review — that material was
            generated honestly and may still be what you want. To regenerate one against this
            version, discard it and approve the job again from Triage.
          </p>
        </Card>
      )}

      <div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          spellCheck={false}
          placeholder={
            'Paste your resume here as plain text or markdown.\n\n' +
            '# Your Name\n' +
            'Backend Engineer · City, Country · email · github\n\n' +
            '## Experience\n' +
            '### Company — Title (Month Year – Month Year)\n' +
            '- What you built, the technologies you used, and any numbers you can stand behind.\n\n' +
            '## Skills\n' +
            '## Education\n'
          }
          className="h-[28rem] w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 font-mono text-[13px] leading-relaxed text-body outline-none transition-colors placeholder:text-muted focus:border-line-strong"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span
            className={
              tooShort || tooLong ? 'text-danger' : dirty ? 'text-warn' : 'text-muted'
            }
          >
            {chars.toLocaleString()} characters
            {tooShort && ` — at least ${limits.min_chars} needed`}
            {tooLong && ` — over the ${limits.max_chars.toLocaleString()} limit`}
            {!tooShort && !tooLong && dirty && ' — unsaved changes'}
          </span>

          {data?.present && (
            confirmingDelete ? (
              <span className="flex items-center gap-2">
                <span className="text-muted">Remove the saved resume?</span>
                <Button variant="danger" size="sm" onClick={remove} disabled={pending}>
                  Yes, remove it
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(true)}>
                Remove saved resume
              </Button>
            )
          )}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        Stored in your own database and served only over localhost. Have a PDF? Open it, select
        all, and paste — the text is what matters, not the formatting.
      </p>
    </div>
  );
}
