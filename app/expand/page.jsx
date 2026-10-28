'use client';

import { useMemo, useState } from 'react';
import { api } from '@/lib/api.js';
import { useFetch, useMutation } from '@/lib/hooks.js';
import { Button, Card, EmptyState, ErrorPanel, Skeleton, relativeTime } from '@/components/ui.jsx';
import { TaskPanel } from '@/components/TaskPanel.jsx';

/**
 * Expand: competencies your master resume does not mention yet, found in your
 * public GitHub repositories and in documents you paste here.
 *
 * Proposals only. Nothing is added to the resume until you tick items and press
 * "Add to resume", which appends them with their source — the same resume the
 * agent is told is the only permitted source of facts, so review each one.
 */

const MAX_DOCS = 5;

export default function ExpandPage() {
  const { data, error, loading, refetch } = useFetch(() => api.latestTask('expand'));
  const [includeGithub, setIncludeGithub] = useState(true);
  const [documents, setDocuments] = useState([{ name: '', text: '' }]);

  if (error) return <ErrorPanel error={error} onRetry={refetch} />;

  const finished = data?.successful ?? null;

  const updateDoc = (index, patch) =>
    setDocuments((docs) => docs.map((doc, i) => (i === index ? { ...doc, ...patch } : doc)));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold tracking-tight">Expand profile</h1>
        <p className="mt-1 text-sm text-secondary">
          Find skills and projects your resume does not mention yet. You choose what gets added.
        </p>
      </header>

      <Card className="space-y-4 p-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includeGithub} onChange={(e) => setIncludeGithub(e.target.checked)} />
          Scan my public GitHub repositories (from the github link in config/profile.json)
        </label>

        <div className="space-y-3">
          <p className="text-xs text-secondary">
            Optional documents to scan: paste the text of a LinkedIn export, certificates, a transcript or a reference letter.
          </p>
          {documents.map((doc, index) => (
            <div key={index} className="space-y-1.5">
              <input
                value={doc.name}
                onChange={(e) => updateDoc(index, { name: e.target.value })}
                placeholder={`Name, e.g. "LinkedIn export"`}
                maxLength={80}
                className="w-full rounded-lg border border-line bg-raised px-3 py-1.5 text-sm"
              />
              <textarea
                value={doc.text}
                onChange={(e) => updateDoc(index, { text: e.target.value })}
                rows={4}
                placeholder="Paste text here"
                className="w-full rounded-lg border border-line bg-raised px-3 py-2 font-mono text-xs"
              />
            </div>
          ))}
          {documents.length < MAX_DOCS && (
            <Button size="sm" variant="ghost" onClick={() => setDocuments((d) => [...d, { name: '', text: '' }])}>
              + Another document
            </Button>
          )}
        </div>
      </Card>

      <TaskPanel
        type="expand"
        label="Find new competencies"
        hint="Claude reads the sources and proposes additions. Projects are only accepted from repositories it actually read."
        disabled={!includeGithub && !documents.some((d) => d.text.trim())}
        params={() => ({
          include_github: includeGithub,
          documents: documents
            .filter((d) => d.text.trim())
            .map((d, i) => ({ name: d.name.trim() || `document ${i + 1}`, text: d.text })),
        })}
        onDone={refetch}
      />

      {loading && !data && <Skeleton rows={4} />}
      {!loading && !finished && <EmptyState title="No proposals yet" hint="Run a scan above." />}
      {finished && <Proposals key={finished.id} task={finished} onApplied={refetch} />}
    </div>
  );
}

function Proposals({ task, onApplied }) {
  const { result } = task;
  const applied = new Set(result.applied ?? []);
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState(null);
  const { run, pending, error } = useMutation();

  const groups = useMemo(() => {
    const map = new Map();
    for (const p of result.proposals) {
      const list = map.get(p.category_label) ?? [];
      list.push(p);
      map.set(p.category_label, list);
    }
    return [...map];
  }, [result.proposals]);

  const toggle = (index) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const apply = async () => {
    setNotice(null);
    const response = await run(() => api.applyExpand(task.id, [...selected])).catch(() => null);
    if (!response) return;
    setNotice(response.changed ? `Added ${response.added} item(s). Resume is now version ${response.resume_version}.` : 'Those were already in your resume.');
    setSelected(new Set());
    onApplied();
  };

  if (result.proposals.length === 0) {
    return <EmptyState title="Nothing new found" hint="Your resume already covers what these sources show." />;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {result.proposals.length} proposal(s) · generated {relativeTime(result.generated_at)}
        </p>
        <Button variant="primary" onClick={apply} disabled={pending || selected.size === 0}>
          Add {selected.size || ''} to resume
        </Button>
      </div>
      {notice && <p className="text-xs text-accent">{notice}</p>}
      {error && <p className="text-xs text-danger">{error.message}</p>}

      {groups.map(([label, items]) => (
        <Card key={label} className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <ul className="mt-3 space-y-2.5">
            {items.map((p) => (
              <li key={p.index} className="flex gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  disabled={applied.has(p.index)}
                  checked={applied.has(p.index) || selected.has(p.index)}
                  onChange={() => toggle(p.index)}
                />
                <div className="text-xs leading-relaxed">
                  <p className="text-sm text-body">
                    {p.item}
                    {applied.has(p.index) && <span className="ml-2 text-[11px] text-accent">added</span>}
                  </p>
                  {p.detail && <p className="text-secondary">{p.detail}</p>}
                  <p className="text-muted">
                    {p.source} · {p.method}
                    {p.category === 'behavioral' && ' · inferred, review before relying on it'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {(result.needs_review?.length > 0 || result.sources_skipped?.length > 0) && (
        <Card className="p-4">
          <p className="text-sm font-medium">Needs a look</p>
          <ul className="mt-2 space-y-1">
            {[...(result.sources_skipped ?? []), ...(result.needs_review ?? [])].map((line, i) => (
              <li key={i} className="text-xs text-secondary">{line}</li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
