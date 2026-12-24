import { ChecklistItem, DiagramEdge, DiagramNode, LetterBlock, uid } from './types';
import { applyDeveloperSyntax } from './transcript';

export type LiveIntentKind = 'table' | 'code' | 'checklist' | 'diagram' | 'quote' | 'title';

export interface LiveVoiceIntent {
  kind: LiveIntentKind;
  language?: string;
  body: string;
  /** True when the user asked for a table with numeric dimensions (e.g. "3 by 2 table"). */
  tableDims?: { cols: number; rows: number };
}

const LANG_ALIASES: Record<string, string> = {
  python: 'python',
  py: 'python',
  typescript: 'ts',
  ts: 'ts',
  javascript: 'js',
  js: 'js',
  node: 'js',
  bash: 'bash',
  shell: 'bash',
  sh: 'bash',
  sql: 'sql',
  rust: 'rust',
  rs: 'rust',
  go: 'go',
  golang: 'go',
  java: 'java',
  html: 'html',
  css: 'css',
  json: 'json',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  'c#': 'csharp',
  csharp: 'csharp',
};

const LANG_KEYS = Object.keys(LANG_ALIASES).sort((a, b) => b.length - a.length);
const LANG_PATTERN = LANG_KEYS.map((k) => k.replace(/[+#]/g, '\\$&')).join('|');

function spokenCodeSyntax(raw: string): string {
  return applyDeveloperSyntax(raw)
    .replace(/\bopen paren\b/gi, '(')
    .replace(/\bclose paren\b/gi, ')')
    .replace(/\bopen bracket\b/gi, '[')
    .replace(/\bclose bracket\b/gi, ']')
    .replace(/\bopen brace\b/gi, '{')
    .replace(/\bclose brace\b/gi, '}')
    .replace(/\bsemicolon\b/gi, ';')
    .replace(/\bcolon\b/gi, ':')
    .replace(/\bequals\b/gi, '=')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s*:\s*$/gm, ':')
    .replace(/\s*;\s*/g, ';')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .trim();
}

function parseTableDimensions(text: string): { cols: number; rows: number } | undefined {
  const m = text.match(/\b(\d+|one|two|three|four|five|six)\s*(?:by|x|×)\s*(\d+|one|two|three|four|five|six)\b/i);
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const toNum = (v: string) => words[v.toLowerCase()] ?? Number(v);
  if (m) {
    const cols = Math.max(2, Math.min(6, toNum(m[1])));
    const rows = Math.max(1, Math.min(8, toNum(m[2])));
    if (Number.isFinite(cols) && Number.isFinite(rows)) return { cols, rows };
  }
  const colOnly = text.match(/\b(\d+|two|three|four|five|six)\s+columns?\b/i);
  if (colOnly) {
    const cols = Math.max(2, Math.min(6, toNum(colOnly[1])));
    if (Number.isFinite(cols)) return { cols, rows: 2 };
  }
  return undefined;
}

/**
 * Detects spoken block-creation intent in REAL TIME (even mid-utterance during interim speech)
 * so Umbra can start sketching a table, code block, checklist, diagram, or quote live on paper.
 */
export function detectLiveVoiceIntent(raw: string): LiveVoiceIntent | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (text.length < 7) return null;

  // 1. Table intent
  const tableMatch = text.match(
    /^(?:please\s+|can you\s+|hey\s+|now\s+)?(?:make|create|start|build|add|draw|insert)\s+(?:a\s+|an\s+|new\s+)?(?:(\d+|two|three|four|five|six)\s*(?:by|x|×)\s*(\d+|one|two|three|four|five|six)\s+)?(?:(\d+|two|three|four|five|six)\s+columns?\s+)?table\b(?:\s*(?:with|of|for|columns?|headers?)?\s*[:,-]?\s*(.*))?$/i,
  );
  if (tableMatch) {
    const tableDims = parseTableDimensions(text);
    const body = (tableMatch[4] ?? '').trim();
    return { kind: 'table', body, tableDims };
  }

  // 2. Code intent (supports "write code in python ...", "write a typescript function ...", "create bash script ...")
  const codeLead = new RegExp(
    `^(?:please\\s+|can you\\s+|now\\s+)?(?:write|make|create|start|add|insert)\\s+(?:a\\s+|an\\s+|some\\s+|new\\s+)?(?:(${LANG_PATTERN})\\s+)?(?:code(?:\\s+block)?|function|script|snippet|query|command)(?:\\s+in\\s+(${LANG_PATTERN}))?\\b\\s*[:,-]?\\s*(.*)$`,
    'i',
  );
  const codeMatch = text.match(codeLead);
  if (codeMatch) {
    const langRaw = (codeMatch[1] || codeMatch[2] || '').toLowerCase();
    const language = LANG_ALIASES[langRaw] || (langRaw ? langRaw : 'text');
    const body = (codeMatch[3] ?? '').trim();
    return { kind: 'code', language, body };
  }

  // 3. Checklist / todo intent
  const todoMatch = text.match(
    /^(?:please\s+|can you\s+|now\s+)?(?:make|create|start|add|build|insert)\s+(?:a\s+|new\s+)?(?:checklist|to[- ]?do(?:\s+list)?|task\s+list)\b(?:\s*(?:of|with|for)?\s*[:,-]?\s*(.*))?$/i,
  );
  if (todoMatch) {
    return { kind: 'checklist', body: (todoMatch[1] ?? '').trim() };
  }

  // 4. Diagram / flowchart intent
  const diagMatch = text.match(
    /^(?:please\s+|can you\s+|now\s+)?(?:draw|make|create|start|sketch|add|insert)\s+(?:a\s+|new\s+)?(?:diagram|flowchart|flow\s+chart|flow|mind\s*map)\b(?:\s*(?:of|for|showing|with)?\s*[:,-]?\s*(.*))?$/i,
  );
  if (diagMatch) {
    return { kind: 'diagram', body: (diagMatch[1] ?? '').trim() };
  }

  // 5. Quote intent
  const quoteMatch = text.match(
    /^(?:please\s+|now\s+)?(?:add|make|write|insert|put)\s+(?:a\s+)?quote\b\s*[:,-]?\s*(.*)$/i,
  );
  if (quoteMatch) {
    return { kind: 'quote', body: (quoteMatch[1] ?? '').trim() };
  }

  // 6. Title / heading intent
  const titleMatch = text.match(
    /^(?:please\s+|now\s+)?(?:make|create|add|put|write|insert)\s+(?:a\s+|new\s+)?(?:title|heading)\b\s*[:,-]?\s*(.*)$/i,
  );
  if (titleMatch) {
    return { kind: 'title', body: (titleMatch[1] ?? '').trim() };
  }

  return null;
}

function buildTableFromBody(body: string, dims?: { cols: number; rows: number }): { columns: string[]; rows: string[][] } {
  const clean = body.trim().replace(/[.!?]+$/, '').replace(/^(?:with\s+)?(?:columns?|headers?)\s+/i, '').trim();
  const isDimsOnly =
    /^(?:with\s+)?(?:\d+|one|two|three|four|five|six)\s*(?:by|x|×)\s*(?:\d+|one|two|three|four|five|six)(?:\s+columns?)?$/i.test(clean) ||
    /^(?:with\s+)?(?:\d+|two|three|four|five|six)\s+columns?$/i.test(clean);
  if (!clean || isDimsOnly) {
    const cols = dims?.cols ?? 3;
    const rowCount = dims?.rows ?? 2;
    return {
      columns: Array.from({ length: cols }, (_, i) => `Column ${i + 1}`),
      rows: Array.from({ length: rowCount }, () => Array(cols).fill('')),
    };
  }

  // Support explicit "columns A, B, C rows 1, 2, 3; 4, 5, 6"
  const splitColRow = clean.match(/^(?:(?:with\s+)?(?:columns?|headers?)\s+)?([^]+?)\s+\brows?\b\s*[:,-]?\s*([^]+)$/i);
  if (splitColRow) {
    const cols = splitColRow[1].split(/\s*[,|]\s*|\s+and\s+/i).map((c) => c.trim()).filter(Boolean);
    const rowChunks = splitColRow[2].split(/\s*[;\n]\s*/).map((r) => r.trim()).filter(Boolean);
    if (cols.length >= 1) {
      const rows = rowChunks.map((rc) => {
        const cells = rc.split(/\s*[,|]\s*/).map((c) => c.trim());
        return cols.map((_, idx) => cells[idx] ?? '');
      });
      return { columns: cols, rows: rows.length ? rows : [Array(cols.length).fill('')] };
    }
  }

  // Support semicolon-separated rows: "item, status; platen, ready; ribbon, red"
  if (clean.includes(';') || clean.includes('\n')) {
    const rowChunks = clean.split(/[;\n]+/).map((r) => r.trim()).filter(Boolean);
    const matrix = rowChunks.map((r) => r.split(/\s*[,|]\s*/).map((c) => c.trim()).filter(Boolean));
    const width = Math.max(2, ...matrix.map((r) => r.length));
    const pad = (r: string[]) => Array.from({ length: width }, (_, i) => r[i] ?? '');
    if (matrix.length >= 1) {
      return {
        columns: pad(matrix[0]).map((c, i) => c || `Column ${i + 1}`),
        rows: matrix.length > 1 ? matrix.slice(1).map(pad) : [Array(width).fill('')],
      };
    }
  }

  // Support single list of headers: "item, owner, status" or "name and email and status"
  const headers = clean
    .replace(/^(?:with\s+)?(?:columns?|headers?)\s+/i, '')
    .split(/\s*[,|]\s*|\s+and\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);
  if (headers.length >= 2 && headers.length <= 6 && headers.every((h) => h.split(/\s+/).length <= 3)) {
    return {
      columns: headers,
      rows: [Array(headers.length).fill('')],
    };
  }

  // Topic-only table ("make a table for launch week")
  return {
    columns: ['Item', 'Notes', 'Status'],
    rows: [[clean, '', '']],
  };
}

function buildChecklistFromBody(body: string): ChecklistItem[] {
  const clean = body.trim().replace(/[.!?]+$/, '');
  if (!clean) return [{ id: uid(), text: '', checked: false }];
  const parts = clean
    .split(/\s*(?:;|,|\n|\bthen\b|\bnext\b|\band\b)\s*/i)
    .map((p) => p.replace(/^(?:to\s+)/i, '').trim())
    .filter(Boolean);
  if (!parts.length) return [{ id: uid(), text: clean, checked: false }];
  return parts.map((text) => ({ id: uid(), text, checked: false }));
}

function buildDiagramFromBody(body: string): { nodes: DiagramNode[]; edges: DiagramEdge[]; title: string } {
  const clean = body.trim().replace(/[.!?]+$/, '');
  if (!clean) {
    return {
      title: '',
      nodes: [
        { id: 'n0', label: 'Start', shape: 'ellipse' },
        { id: 'n1', label: 'Next step', shape: 'box' },
      ],
      edges: [{ from: 'n0', to: 'n1' }],
    };
  }

  const parts = clean
    .split(/\s*(?:->|→|\bleads to\b|\bgoes to\b|\bflows to\b|\bthen\b|\bto\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length < 2) {
    return {
      title: clean,
      nodes: [
        { id: 'n0', label: clean.slice(0, 26), shape: 'ellipse' },
        { id: 'n1', label: 'Next step', shape: 'box' },
      ],
      edges: [{ from: 'n0', to: 'n1' }],
    };
  }

  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  const getOrAdd = (label: string, idx: number, total: number) => {
    const existing = [...nodeMap.values()].find((n) => n.label.toLowerCase() === label.toLowerCase());
    if (existing) return existing.id;
    const id = `n${nodeMap.size}`;
    const shape: DiagramNode['shape'] = label.endsWith('?')
      ? 'diamond'
      : idx === 0 || idx === total - 1
        ? 'ellipse'
        : 'box';
    nodeMap.set(id, { id, label: label.slice(0, 32), shape });
    return id;
  };

  for (let i = 0; i < parts.length && nodeMap.size < 12; i++) {
    const curId = getOrAdd(parts[i], i, parts.length);
    if (i > 0) {
      const prevId = getOrAdd(parts[i - 1], i - 1, parts.length);
      if (prevId !== curId) edges.push({ from: prevId, to: curId });
    }
  }
  return { title: '', nodes: [...nodeMap.values()], edges };
}

/**
 * Builds a live preview or finalized editable LetterBlock directly from a spoken intent —
 * works instantaneously with zero API keys or network latency.
 */
export function buildBlockFromVoiceIntent(intent: LiveVoiceIntent, rawTranscript: string): LetterBlock {
  switch (intent.kind) {
    case 'table': {
      const { columns, rows } = buildTableFromBody(intent.body, intent.tableDims);
      return { id: uid(), kind: 'table', text: '', columns, rows, rawTranscript };
    }
    case 'code': {
      const code = intent.body ? spokenCodeSyntax(intent.body) : '';
      return {
        id: uid(),
        kind: 'code',
        language: intent.language || 'text',
        text: code,
        rawTranscript,
      };
    }
    case 'checklist':
      return {
        id: uid(),
        kind: 'checklist',
        text: '',
        items: buildChecklistFromBody(intent.body),
        rawTranscript,
      };
    case 'diagram': {
      const { title, nodes, edges } = buildDiagramFromBody(intent.body);
      return {
        id: uid(),
        kind: 'diagram',
        text: title,
        nodes,
        edges,
        rawTranscript,
      };
    }
    case 'quote':
      return {
        id: uid(),
        kind: 'quote',
        text: intent.body,
        rawTranscript,
      };
    case 'title':
      return {
        id: uid(),
        kind: 'title',
        text: intent.body || 'Untitled',
        rawTranscript,
      };
  }
}

export function parseSpokenStructuredBlock(raw: string): LetterBlock | null {
  const intent = detectLiveVoiceIntent(raw);
  if (!intent) return null;
  return buildBlockFromVoiceIntent(intent, raw.trim());
}

export type VoiceMutation =
  | { type: 'addRow'; cells: string[] }
  | { type: 'checkItem'; target: string; checked: boolean }
  | { type: 'addChecklistItem'; text: string }
  | { type: 'connectNodes'; from: string; to: string; label?: string }
  | { type: 'addDiagramNode'; label: string }
  | { type: 'convertLast'; to: 'checklist' | 'table' | 'quote' | 'title' | 'code' };

/**
 * Detects conversational hands-free mutations targeting existing blocks on the sheet
 * (e.g., "add a row apple, 2, 5", "check off buy paper", "connect review to ship", "turn that into a checklist").
 */
export function parseVoiceMutation(raw: string): VoiceMutation | null {
  const clean = raw.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  if (clean.length < 6) return null;

  // 1. Add table row
  const rowMatch = clean.match(/^(?:please\s+|now\s+)?add\s+(?:a\s+|another\s+|new\s+)?row\b\s*[:,-]?\s+(.+)$/i);
  if (rowMatch) {
    const cells = rowMatch[1].split(/\s*[,|;]\s*/).map((c) => c.trim()).filter(Boolean);
    if (cells.length) return { type: 'addRow', cells };
  }

  // 2. Check / uncheck checklist item
  const checkMatch = clean.match(/^(?:please\s+)?(?:check\s+off|tick\s+off|complete|mark\s+done)\s+(.+)$/i);
  if (checkMatch && checkMatch[1].trim()) {
    return { type: 'checkItem', target: checkMatch[1].trim(), checked: true };
  }
  const markDoneMatch = clean.match(/^(?:please\s+)?mark\s+(.+?)\s+(?:as\s+)?(?:done|complete|completed|checked)$/i);
  if (markDoneMatch && markDoneMatch[1].trim()) {
    return { type: 'checkItem', target: markDoneMatch[1].trim(), checked: true };
  }
  const uncheckMatch = clean.match(/^(?:please\s+)?(?:uncheck|untick|reopen)\s+(.+)$/i);
  if (uncheckMatch && uncheckMatch[1].trim()) {
    return { type: 'checkItem', target: uncheckMatch[1].trim(), checked: false };
  }

  // 3. Add checklist task
  const taskMatch = clean.match(/^(?:please\s+)?add\s+(?:a\s+|new\s+)?(?:task|item|to[- ]?do)\b\s*[:,-]?\s+(.+)$/i);
  if (taskMatch && taskMatch[1].trim()) {
    return { type: 'addChecklistItem', text: taskMatch[1].trim() };
  }

  // 4. Connect diagram nodes
  const connMatch = clean.match(/^(?:please\s+)?(?:connect|link)\s+(.+?)\s+(?:to|with|->|→)\s+(.+)$/i);
  if (connMatch && connMatch[1].trim() && connMatch[2].trim()) {
    return { type: 'connectNodes', from: connMatch[1].trim(), to: connMatch[2].trim() };
  }

  // 5. Add diagram step/node
  const nodeMatch = clean.match(/^(?:please\s+)?add\s+(?:a\s+|new\s+)?(?:step|node|box)\b\s*[:,-]?\s+(.+)$/i);
  if (nodeMatch && nodeMatch[1].trim()) {
    return { type: 'addDiagramNode', label: nodeMatch[1].trim() };
  }

  // 6. Convert last block
  const convMatch = clean.match(
    /^(?:please\s+)?(?:turn|convert|change|make)\s+(?:that|this|the\s+last(?:\s+line|\s+block)?)\s+(?:into|to)\s+(?:a\s+|an\s+)?(checklist|to[- ]?do(?:\s+list)?|table|quote|title|heading|code(?:\s+block)?)$/i,
  );
  if (convMatch) {
    const rawKind = convMatch[1].toLowerCase();
    const to: VoiceMutation['type'] extends never ? never : 'checklist' | 'table' | 'quote' | 'title' | 'code' =
      rawKind.startsWith('to') || rawKind === 'checklist'
        ? 'checklist'
        : rawKind === 'table'
          ? 'table'
          : rawKind === 'quote'
            ? 'quote'
            : rawKind === 'title' || rawKind === 'heading'
              ? 'title'
              : 'code';
    return { type: 'convertLast', to };
  }

  return null;
}

export function applyVoiceMutation(
  blocks: LetterBlock[],
  mutation: VoiceMutation,
): { blocks: LetterBlock[]; message: string; sound: 'feed' | 'clip' | 'return' } | null {
  if (!blocks.length) return null;
  const next = [...blocks];

  if (mutation.type === 'addRow') {
    const idx = findLastIndex(next, (b) => b.kind === 'table');
    if (idx === -1) return null;
    const tbl = next[idx];
    const width = Math.max(tbl.columns?.length ?? 0, mutation.cells.length, 2);
    const cols = tbl.columns?.length ? [...tbl.columns] : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
    while (cols.length < width) cols.push(`Column ${cols.length + 1}`);
    const paddedRow = cols.map((_, i) => mutation.cells[i] ?? '');
    next[idx] = { ...tbl, columns: cols, rows: [...(tbl.rows ?? []), paddedRow] };
    return { blocks: next, message: `Added row (${mutation.cells[0]})`, sound: 'feed' };
  }

  if (mutation.type === 'checkItem') {
    const q = mutation.target.toLowerCase();
    for (let i = next.length - 1; i >= 0; i--) {
      const b = next[i];
      if (b.kind !== 'checklist' || !b.items?.length) continue;
      const itemIdx = b.items.findIndex((it) => it.text.toLowerCase().includes(q));
      if (itemIdx !== -1) {
        const items = b.items.map((it, k) => (k === itemIdx ? { ...it, checked: mutation.checked } : it));
        next[i] = { ...b, items };
        return {
          blocks: next,
          message: `${mutation.checked ? 'Checked off' : 'Unchecked'} “${b.items[itemIdx].text}”`,
          sound: 'clip',
        };
      }
    }
    return null;
  }

  if (mutation.type === 'addChecklistItem') {
    const idx = findLastIndex(next, (b) => b.kind === 'checklist');
    if (idx === -1) return null;
    const list = next[idx];
    next[idx] = { ...list, items: [...(list.items ?? []), { id: uid(), text: mutation.text, checked: false }] };
    return { blocks: next, message: `Added task “${mutation.text}”`, sound: 'clip' };
  }

  if (mutation.type === 'connectNodes') {
    const idx = findLastIndex(next, (b) => b.kind === 'diagram');
    if (idx === -1) return null;
    const diag = next[idx];
    const nodes = [...(diag.nodes ?? [])];
    const edges = [...(diag.edges ?? [])];
    const findOrCreate = (label: string): string => {
      const found = nodes.find((n) => n.label.toLowerCase().includes(label.toLowerCase()));
      if (found) return found.id;
      const id = `n${nodes.length}`;
      nodes.push({ id, label: label.slice(0, 32), shape: label.endsWith('?') ? 'diamond' : 'box' });
      return id;
    };
    const fromId = findOrCreate(mutation.from);
    const toId = findOrCreate(mutation.to);
    if (fromId !== toId && !edges.some((e) => e.from === fromId && e.to === toId)) {
      edges.push({ from: fromId, to: toId, label: mutation.label });
    }
    next[idx] = { ...diag, nodes, edges };
    return { blocks: next, message: `Connected ${mutation.from} → ${mutation.to}`, sound: 'feed' };
  }

  if (mutation.type === 'addDiagramNode') {
    const idx = findLastIndex(next, (b) => b.kind === 'diagram');
    if (idx === -1) return null;
    const diag = next[idx];
    const nodes = [...(diag.nodes ?? [])];
    const edges = [...(diag.edges ?? [])];
    const newId = `n${nodes.length}`;
    const prev = nodes[nodes.length - 1];
    nodes.push({ id: newId, label: mutation.label.slice(0, 32), shape: mutation.label.endsWith('?') ? 'diamond' : 'box' });
    if (prev) edges.push({ from: prev.id, to: newId });
    next[idx] = { ...diag, nodes, edges };
    return { blocks: next, message: `Added step “${mutation.label}”`, sound: 'feed' };
  }

  if (mutation.type === 'convertLast') {
    const idx = next.length - 1;
    const target = next[idx];
    if (!target || target.kind === mutation.to) return null;
    const plain = (target.text || target.items?.map((i) => i.text).join(', ') || '').trim();
    const converted = buildBlockFromVoiceIntent({ kind: mutation.to, body: plain }, target.rawTranscript ?? plain);
    next[idx] = { ...converted, id: target.id, accent: target.accent };
    return { blocks: next, message: `Converted block to ${mutation.to}`, sound: mutation.to === 'table' ? 'feed' : 'return' };
  }

  return null;
}

function findLastIndex<T>(arr: T[], pred: (item: T) => boolean): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (pred(arr[i])) return i;
  }
  return -1;
}
