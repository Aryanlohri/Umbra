import { ChecklistItem, LetterBlock, uid } from './types';

/**
 * Returns true if pasted text appears to contain structured Markdown syntax
 * (headings, fenced code, blockquotes, GFM tables, or task checklists).
 */
export function looksLikeMarkdown(raw: string): boolean {
  const text = raw.replace(/\r\n/g, '\n').trim();
  if (text.length < 3) return false;
  return (
    /^#{1,3}\s+\S/m.test(text) ||
    /^```[\s\S]*?```/m.test(text) ||
    /^>\s+\S/m.test(text) ||
    /^-\s*\[[ xX]\]\s+/m.test(text) ||
    /^\|.+\|\s*\n\|[\s:|-]+\|/m.test(text)
  );
}

/**
 * Converts pasted Markdown (from Slack, Notion, GitHub, etc.) into editable
 * Umbra letter blocks without external dependencies.
 */
export function parseMarkdownToBlocks(raw: string): LetterBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: LetterBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const codeMatch = line.match(/^```([\w+-]*)\s*$/);
    if (codeMatch) {
      const lang = codeMatch[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: uid(), kind: 'code', language: lang, text: codeLines.join('\n') });
      continue;
    }

    // Heading -> Title block
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ id: uid(), kind: 'title', text: headingMatch[1].trim() });
      i++;
      continue;
    }

    // GFM Table
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|?$/.test(lines[i + 1].trim()) && lines[i + 1].includes('-')) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const columns = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitRow(lines[i]);
        rows.push(columns.map((_, idx) => cells[idx] ?? ''));
        i++;
      }
      blocks.push({ id: uid(), kind: 'table', text: '', columns, rows });
      continue;
    }

    // Checklist items
    if (/^[-*]\s*\[[ xX]\]\s+/.test(line.trim())) {
      const items: ChecklistItem[] = [];
      while (i < lines.length && /^[-*]\s*\[[ xX]\]\s+/.test(lines[i].trim())) {
        const m = lines[i].trim().match(/^[-*]\s*\[([ xX])\]\s+(.*)$/);
        if (m) {
          items.push({ id: uid(), checked: m[1].toLowerCase() === 'x', text: m[2].trim() });
        }
        i++;
      }
      blocks.push({ id: uid(), kind: 'checklist', text: '', items });
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line.trim())) {
      const qLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ id: uid(), kind: 'quote', text: qLines.join('\n').trim() });
      continue;
    }

    // Plain paragraph
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^[-*]\s*\[[ xX]\]\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---'))
    ) {
      para.push(lines[i]);
      i++;
    }
    const text = para.join('\n').trim();
    if (text) blocks.push({ id: uid(), kind: 'text', text });
  }

  return blocks;
}
