import Link from 'next/link';

/**
 * A small Markdown renderer for USER_GUIDE.md: headings, paragraphs, lists
 * (one nested level), tables, blockquotes, rules, and inline bold, italic,
 * code and links. It builds React elements, so no HTML from the file is ever
 * injected. Enough for a document we write ourselves, without a dependency.
 */

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|<https?:\/\/[^>\s]+>)/g;

const linkClass = 'text-info hover:underline';

function slug(text) {
  return text.toLowerCase().replace(/[*`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function A({ href, children }) {
  if (href.startsWith('/')) return <Link href={href} className={linkClass}>{children}</Link>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {children}
    </a>
  );
}

function inline(text) {
  return text.split(INLINE).map((part, index) => {
    if (!part) return null;
    if (part.startsWith('**')) return <strong key={index} className="font-semibold text-body">{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith('`')) return <code key={index} className="rounded bg-hover px-1 py-px text-[0.9em]">{part.slice(1, -1)}</code>;
    if (part.startsWith('<')) return <A key={index} href={part.slice(1, -1)}>{part.slice(1, -1)}</A>;
    if (part.startsWith('[')) {
      const [, label, href] = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      return <A key={index} href={href}>{inline(label)}</A>;
    }
    if (part.startsWith('*') && part.length > 2) return <em key={index}>{inline(part.slice(1, -1))}</em>;
    return part;
  });
}

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

function List({ items, ordered }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-1.5 pl-5 marker:text-muted`}>
      {items.map((item, index) => (
        <li key={index} className="pl-1">
          {inline(item.text)}
          {item.children.length > 0 && (
            <div className="mt-1.5">
              <List items={item.children} ordered={item.childOrdered} />
            </div>
          )}
        </li>
      ))}
    </Tag>
  );
}

/** @param {string} source @returns {{blocks: React.ReactNode[], toc: {id: string, text: string}[]}} */
export function renderMarkdown(source) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  const toc = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = blocks.length;

    if (!line.trim()) {
      i += 1;
    } else if (/^#{1,3}\s/.test(line)) {
      const level = line.match(/^#+/)[0].length;
      const text = line.slice(level).trim();
      const id = slug(text);
      if (level === 1) blocks.push(<h1 key={key} className="text-2xl font-semibold tracking-tight">{inline(text)}</h1>);
      if (level === 2) {
        toc.push({ id, text: text.replace(/[*`]/g, '') });
        blocks.push(<h2 key={key} id={id} className="scroll-mt-20 border-t border-line pt-8 text-lg font-semibold tracking-tight">{inline(text)}</h2>);
      }
      if (level === 3) blocks.push(<h3 key={key} id={id} className="scroll-mt-20 pt-2 text-sm font-semibold">{inline(text)}</h3>);
      i += 1;
    } else if (/^---+\s*$/.test(line)) {
      i += 1; // h2 already draws a rule
    } else if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(
        <blockquote key={key} className="rounded-lg border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-secondary">
          {inline(quote.join(' '))}
        </blockquote>,
      );
    } else if (line.trim().startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      const [head, , ...body] = rows;
      blocks.push(
        <div key={key} className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs text-secondary">
              <tr>{cells(head).map((cell, c) => <th key={c} className="px-3 py-2 font-medium">{inline(cell)}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((row, r) => (
                <tr key={r} className="border-t border-line align-top">
                  {cells(row).map((cell, c) => <td key={c} className="px-3 py-2 leading-relaxed text-secondary">{inline(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (LIST_ITEM.test(line)) {
      const items = [];
      const ordered = /^\s*\d+\./.test(line);
      let childOrdered = false;
      while (i < lines.length && LIST_ITEM.test(lines[i])) {
        const [, indent, marker, text] = lines[i].match(LIST_ITEM);
        if (indent.length > 0 && items.length) {
          items.at(-1).children.push({ text, children: [] });
          items.at(-1).childOrdered = /\d/.test(marker);
        } else {
          items.push({ text, children: [], childOrdered });
        }
        i += 1;
      }
      blocks.push(<div key={key} className="text-sm leading-relaxed text-secondary"><List items={items} ordered={ordered} /></div>);
    } else {
      const paragraph = [];
      while (
        i < lines.length && lines[i].trim() &&
        !/^(#{1,3}\s|---|>|\s*\|)/.test(lines[i]) && !LIST_ITEM.test(lines[i])
      ) paragraph.push(lines[i++].trim());
      blocks.push(<p key={key} className="text-sm leading-relaxed text-secondary">{inline(paragraph.join(' '))}</p>);
    }
  }

  return { blocks, toc };
}
