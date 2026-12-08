import { readFile } from 'node:fs/promises';
import path from 'node:path';
import Link from 'next/link';
import { renderMarkdown } from '@/lib/markdown.jsx';

/**
 * The user guide, rendered from USER_GUIDE.md at the project root, so the file
 * is the one place to edit it. Public: people need it before they sign up.
 */

export const metadata = { title: 'User guide · Job Hunt Agent' };

export default async function GuidePage() {
  const source = await readFile(path.join(process.cwd(), 'USER_GUIDE.md'), 'utf8');
  const { blocks, toc } = renderMarkdown(source);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between text-sm">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-wash text-accent">◆</span>
          Job Hunt Agent
        </Link>
        <Link href="/" className="text-info hover:underline">← Back to the site</Link>
      </div>

      <div className="grid gap-10 lg:grid-cols-[200px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-6 space-y-1 text-xs">
            <p className="mb-2 font-medium text-secondary">On this page</p>
            {toc.map((entry) => (
              <a key={entry.id} href={`#${entry.id}`} className="block rounded px-2 py-1 text-muted hover:bg-hover hover:text-body">
                {entry.text}
              </a>
            ))}
          </div>
        </nav>
        <article className="min-w-0 space-y-4">{blocks}</article>
      </div>
    </div>
  );
}
