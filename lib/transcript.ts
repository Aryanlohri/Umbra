import { LetterBlock, uid } from './types';

// Whisper stock phrases emitted during silence or background noise.
const HALLUCINATION_PHRASES = new Set([
  'thank you',
  'thank you for watching',
  'thank you very much',
  'thank you so much',
  'thanks for watching',
  'please subscribe',
  'like and subscribe',
  'subtitles by',
  'subtitles by the amara.org community',
  'you',
]);

const KNOWN_SUBTITLE_CREDITS = [
  'Subtitles by the Amara.org community',
  'Subtitles made by the community of Amara.org',
  'Subtitles created by the Amara.org community',
  'Untertitel im Auftrag des ZDF',
  'Untertitel im Auftrag des ZDF für funk',
  'Untertitelung im Auftrag des ZDF',
  'Untertitelung im Auftrag des ZDF für funk',
  'Untertitelung des ZDF',
  'Untertitelung des ZDF für funk',
  'Untertitel der Amara.org-Community',
  "Sous-titres réalisés par la communauté d'Amara.org",
  'Sous-titrage Société Radio-Canada',
  'Subtítulos realizados por la comunidad de Amara.org',
  'Subtítulos por la comunidad de Amara.org',
  'Sottotitoli creati dalla comunità Amara.org',
  'Legendas pela comunidade Amara.org',
  'Ondertitels ingediend door de Amara.org gemeenschap',
  'Napisy stworzone przez społeczność Amara.org',
  'Undertekster av Ai-Media',
  'Altyazı M.K.',
  'Субтитры сделал DimaTorzok',
  'Субтитры создавал DimaTorzok',
  '字幕by索兰娅',
  '字幕由Amara.org社区提供',
  'ترجمة نانسي قنقر',
];

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const NORMALIZED_CREDITS = new Set(KNOWN_SUBTITLE_CREDITS.map(normalizeForMatch));

export function isSubtitleCredit(text: string): boolean {
  const normalized = normalizeForMatch(text);
  if (!normalized) return false;
  if (NORMALIZED_CREDITS.has(normalized)) return true;
  const lastSpace = normalized.lastIndexOf(' ');
  if (lastSpace === -1) return false;
  const tail = normalized.slice(lastSpace + 1);
  if (/^(19|20)\d{2}$/.test(tail)) {
    return NORMALIZED_CREDITS.has(normalized.slice(0, lastSpace));
  }
  return false;
}

export interface WhisperSegment {
  no_speech_prob?: number;
}

export function isWhisperHallucination(text: string, segments?: WhisperSegment[]): boolean {
  const normalized = normalizeForMatch(text);
  if (!HALLUCINATION_PHRASES.has(normalized) && !isSubtitleCredit(text)) return false;
  if (!segments?.length) return false;
  return segments.every((s) => typeof s.no_speech_prob === 'number' && s.no_speech_prob >= 0.1 && s.no_speech_prob <= 1.0);
}

/** Strips <think>...</think> reasoning blocks so internal chain-of-thought never leaks into letters. */
export function stripThinkTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/** Guards against models echoing system/context instructions verbatim. */
export function echoesPrompt(output: string, rawTranscript: string, promptParts: string[]): boolean {
  const width = 12;
  const shingles = (val: string) => {
    const words = val.toLowerCase().split(/\s+/).filter(Boolean);
    const set = new Set<string>();
    for (let i = 0; i + width <= words.length; i++) {
      set.add(words.slice(i, i + width).join(' '));
    }
    return set;
  };
  const rawSet = shingles(rawTranscript);
  const outSet = shingles(output);
  const unspoken = new Set([...outSet].filter((s) => !rawSet.has(s)));
  if (unspoken.size === 0) return false;
  return promptParts.some((part) => {
    const pSet = shingles(part);
    for (const s of unspoken) if (pSet.has(s)) return true;
    return false;
  });
}

export function shouldDistrustEmptyCleanup(rawTranscript: string): boolean {
  return (rawTranscript.match(/[\p{L}\p{N}]/gu) ?? []).length >= 60;
}

export function sanitizeCleanup(value: string): string {
  let result = value.trim();
  if (!result) return '';
  if (result.startsWith('"') && result.endsWith('"') && result.length > 1) {
    result = result.slice(1, -1).trim();
  }
  if (result === 'EMPTY') return '';
  return result;
}

/** Lightweight offline cleanup for spoken developer syntax & punctuation. */
export function applyDeveloperSyntax(raw: string): string {
  return raw
    .replace(/\bdash dash ([a-z0-9-]+)\b/gi, '--$1')
    .replace(/\b([a-z0-9]+)\s+underscore\s+([a-z0-9]+)\b/gi, '$1_$2')
    .replace(/\s+\bcomma\b/gi, ',')
    .replace(/\s+\bperiod\b|\s+\bfull stop\b/gi, '.')
    .replace(/\s+\bquestion mark\b/gi, '?')
    .replace(/\s+\bexclamation mark\b/gi, '!')
    .replace(/\s+\bnew line\b/gi, '\n')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

/** Parses manual slash commands (/title, /code, /table, /todo, /quote, /diagram) or returns a text block. */
export function parseSlashBlock(raw: string, rawTranscript?: string): LetterBlock {
  const trimmed = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = trimmed.split('\n');
  const head = lines[0].trim().toLowerCase();
  const rest = lines.slice(1);
  const restText = rest.join('\n').trim();

  if (head === '/title' || head.startsWith('/title ')) {
    const titleText = head.length > 6 ? lines[0].trim().slice(6).trim() : restText;
    return { id: uid(), kind: 'title', text: titleText || 'Untitled', rawTranscript };
  }

  if (head === '/code' || head.startsWith('/code ')) {
    const language = head.length > 5 ? lines[0].trim().slice(5).trim() : 'text';
    return { id: uid(), kind: 'code', text: rest.join('\n'), language: language || 'text', rawTranscript };
  }

  if (head === '/quote' || head.startsWith('/quote ')) {
    const text = head.length > 6 ? lines[0].trim().slice(6).trim() : restText;
    return { id: uid(), kind: 'quote', text: text || 'A thought worth keeping.', rawTranscript };
  }

  if (head === '/todo' || head === '/checklist') {
    const items = rest
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const checked = /^\[x\]/i.test(l) || /^-\s*\[x\]/i.test(l);
        const text = l.replace(/^-\s*\[[ x]\]\s*/i, '').replace(/^\[[ x]\]\s*/i, '').replace(/^[-*]\s*/, '');
        return { id: uid(), text, checked };
      });
    return {
      id: uid(),
      kind: 'checklist',
      text: '',
      items: items.length ? items : [{ id: uid(), text: '', checked: false }],
      rawTranscript,
    };
  }

  if (head === '/table') {
    const nonEmpty = rest.filter((l) => l.trim().length > 0);
    if (nonEmpty.length === 0) {
      return {
        id: uid(),
        kind: 'table',
        text: '',
        columns: ['Column 1', 'Column 2', 'Column 3'],
        rows: [['', '', '']],
        rawTranscript,
      };
    }
    const parsed = nonEmpty.map((l) => l.split(l.includes('|') ? '|' : ',').map((c) => c.trim()));
    const colsCount = Math.max(1, ...parsed.map((r) => r.length));
    const pad = (r: string[]) => Array.from({ length: colsCount }, (_, i) => r[i] ?? '');
    return {
      id: uid(),
      kind: 'table',
      text: '',
      columns: pad(parsed[0]),
      rows: parsed.length > 1 ? parsed.slice(1).map(pad) : [Array(colsCount).fill('')],
      rawTranscript,
    };
  }

  if (head === '/diagram') {
    // Simple arrow syntax: "Start -> Draft -> Polish"
    const body = restText || 'Idea -> Draft -> Polish';
    const chains = body.split('\n').map((l) => l.trim()).filter(Boolean);
    const nodeMap = new Map<string, { id: string; label: string; shape: 'box' | 'ellipse' | 'diamond' }>();
    const edges: { from: string; to: string; label?: string }[] = [];
    const getOrAdd = (label: string, idxHint: number, total: number) => {
      const clean = label.trim();
      const existing = [...nodeMap.values()].find((n) => n.label.toLowerCase() === clean.toLowerCase());
      if (existing) return existing.id;
      const id = `n${nodeMap.size}`;
      const shape = clean.endsWith('?') ? 'diamond' : idxHint === 0 || idxHint === total - 1 ? 'ellipse' : 'box';
      nodeMap.set(id, { id, label: clean, shape });
      return id;
    };
    for (const line of chains) {
      const parts = line.split(/\s*(?:->|→)\s*/).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        const id = getOrAdd(parts[i], i, parts.length);
        if (i > 0) {
          const prev = getOrAdd(parts[i - 1], i - 1, parts.length);
          edges.push({ from: prev, to: id });
        }
      }
    }
    return {
      id: uid(),
      kind: 'diagram',
      text: '',
      nodes: [...nodeMap.values()].slice(0, 12),
      edges,
      rawTranscript,
    };
  }

  return {
    id: uid(),
    kind: 'text',
    text: trimmed.trim(),
    rawTranscript,
  };
}
