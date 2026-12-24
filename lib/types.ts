export type PaperTone = 'cream' | 'ivory' | 'grey' | 'kraft' | 'airmail' | 'obsidian';
export type InkColor = 'black' | 'blueBlack' | 'brown' | 'red' | 'ivory';
export type Ribbon = 'fresh' | 'seasoned' | 'worn' | 'clean';
export type TypeScale = 100 | 125 | 150;
export type PageMargin = 'narrow' | 'normal' | 'wide';
export type PaperFormat = 'a4' | 'letter' | 'a5';
export type CapsuleFinish = 'walnut' | 'cherry' | 'ebony' | 'cream' | 'seaGlass' | 'brass';
export type RailFinish = 'chrome' | 'gunmetal' | 'brass';
export type LetterStamp = 'none' | 'postmark' | 'airMail' | 'waxSeal' | 'received' | 'firstClass';
export type Flower = 'none' | 'orange' | 'red' | 'yellow' | 'blue' | 'purple' | 'pink';
export type DeskMat = 'walnut' | 'oliveFelt' | 'slate' | 'leather';
export type PaperRuling = 'blank' | 'dot' | 'ruled' | 'graph';
export type Fastener = 'paperclip' | 'binderClip' | 'tape' | 'holes' | 'waxEclipse' | 'none';
export type RibbonInkMode = 'black' | 'red';
export type SoundProfile = 'desktop' | 'portable' | 'felt';
export type WritingViewMode = 'full' | 'desk';
export type CorrectionMode = 'erase' | 'strike';
export type SpeechProviderKind = 'browser' | 'groq' | 'openai-compatible' | 'deepgram' | 'local-whisper';

export interface MarginNote {
  id: string;
  text: string;
  createdAt: string;
  color: 'red' | 'pencil';
}

export interface LetterStyle {
  paper: PaperTone;
  ink: InkColor;
  ribbon: Ribbon;
  scale: TypeScale;
  margin: PageMargin;
  printedMargin: boolean;
}

export interface DiagramNode {
  id: string;
  label: string;
  shape: 'box' | 'ellipse' | 'diamond';
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export type BlockKind = 'text' | 'title' | 'code' | 'table' | 'checklist' | 'quote' | 'diagram';

export interface LetterBlock {
  id: string;
  kind: BlockKind;
  text: string;
  /** Optional language tag for code blocks (e.g. ts, py, bash). */
  language?: string;
  /** Two-tone ribbon color ('red' strikes in terracotta ink). */
  accent?: RibbonInkMode;
  /** Table column headers. */
  columns?: string[];
  /** Table body rows. */
  rows?: string[][];
  /** Checklist items. */
  items?: ChecklistItem[];
  /** Diagram nodes. */
  nodes?: DiagramNode[];
  /** Diagram edges. */
  edges?: DiagramEdge[];
  /** Struck-through characters for text blocks in purist strike mode (indices or inline markers). */
  struckIndices?: number[];
  /** Preserved raw speech transcript so users can always inspect or revert AI cleanup. */
  rawTranscript?: string;
  /** True when produced or rewritten by AI composition. */
  aiComposed?: boolean;
  /** True while this block was just finalized and is playing its ink strike reveal. */
  createdAt?: number;
}

export interface LetterSnapshot {
  id: string;
  savedAt: string;
  reason: string;
  blocks: LetterBlock[];
}

export interface UmbraLetter {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  pinned?: boolean;
  tags?: string[];
  format: PaperFormat;
  style: LetterStyle;
  flower: Flower;
  stamp: LetterStamp;
  soundOn: boolean;
  blocks: LetterBlock[];
  marginNotes?: MarginNote[];
  snapshots?: LetterSnapshot[];
}

export interface SpeechSettings {
  provider: SpeechProviderKind;
  language: string;
  apiKey: string;
  baseUrl: string;
  transcriptionModel: string;
  llmModel: string;
  fallbackModel: string;
  vocabulary: string;
  aiComposeEnabled: boolean;
  devSyntax: boolean;
  customPrompt: string;
}

export interface UmbraSettings {
  correctionMode: CorrectionMode;
  puristMode: boolean;
  soundEnabled: boolean;
  bellEnabled: boolean;
  soundVolume: number;
  soundProfile: SoundProfile;
  darkMode: boolean;
  deskMat: DeskMat;
  paperRuling: PaperRuling;
  fastener: Fastener;
  windowShadow: boolean;
  ribbonInkMode: RibbonInkMode;
  writingView: WritingViewMode;
  curvedPaper: boolean;
  showMachine: boolean;
  softPageBreaks: boolean;
  lampOn: boolean;
  lampWarmth: number;
  lampIntensity: number;
  lampBeam: number;
  capsuleFinish: CapsuleFinish;
  railFinish: RailFinish;
  defaultStyle: LetterStyle;
  showWidget: boolean;
  skipSplash: boolean;
  speech: SpeechSettings;
}

export const PURIST_CHAR_LIMIT = 3000;

export const PAPER_TONES: { id: PaperTone; label: string; bg: string; baseRgb: [number, number, number]; dark?: boolean }[] = [
  { id: 'cream', label: 'Cream', bg: '#ece7dc', baseRgb: [234, 228, 216] },
  { id: 'ivory', label: 'Ivory', bg: '#f5f2e8', baseRgb: [244, 240, 231] },
  { id: 'grey', label: 'Grey', bg: '#dddbd5', baseRgb: [220, 218, 213] },
  { id: 'kraft', label: 'Kraft', bg: '#c7a87f', baseRgb: [199, 168, 127] },
  { id: 'airmail', label: 'Airmail', bg: '#e0e8ef', baseRgb: [224, 232, 239] },
  { id: 'obsidian', label: 'Obsidian', bg: '#18161a', baseRgb: [24, 22, 26], dark: true },
];

export const INK_COLORS: { id: InkColor; label: string; hex: string }[] = [
  { id: 'black', label: 'Black', hex: '#1e1c1a' },
  { id: 'blueBlack', label: 'Blue-black', hex: '#1c2642' },
  { id: 'brown', label: 'Brown', hex: '#4a2e20' },
  { id: 'red', label: 'Red', hex: '#9c241e' },
  { id: 'ivory', label: 'Ivory', hex: '#ede4d3' },
];

export const RIBBONS: { id: Ribbon; label: string; base: number; variation: number }[] = [
  { id: 'fresh', label: 'Fresh ribbon', base: 0.94, variation: 0.06 },
  { id: 'seasoned', label: 'Seasoned ribbon', base: 0.85, variation: 0.14 },
  { id: 'worn', label: 'Worn ribbon', base: 0.68, variation: 0.22 },
  { id: 'clean', label: 'Clean ribbon', base: 0.97, variation: 0 },
];

export const TYPE_SCALES: { id: TypeScale; label: string; factor: number }[] = [
  { id: 100, label: '100%', factor: 1.0 },
  { id: 125, label: '125%', factor: 1.2 },
  { id: 150, label: '150%', factor: 1.4 },
];

export const PAGE_MARGINS: { id: PageMargin; label: string; share: number; px: number }[] = [
  { id: 'narrow', label: 'Narrow', share: 0.08, px: 48 },
  { id: 'normal', label: 'Normal', share: 0.14, px: 88 },
  { id: 'wide', label: 'Wide', share: 0.21, px: 132 },
];

export const PAPER_FORMATS: { id: PaperFormat; label: string; width: number; height: number }[] = [
  { id: 'a4', label: 'A4', width: 595, height: 842 },
  { id: 'letter', label: 'US Letter', width: 612, height: 792 },
  { id: 'a5', label: 'A5', width: 420, height: 595 },
];

export const CAPSULE_FINISHES: { id: CapsuleFinish; label: string; isWood?: boolean; isDarkText?: boolean; colors: [string, string]; grain?: string }[] = [
  { id: 'walnut', label: 'Walnut', isWood: true, colors: ['#99663d', '#5c381f'], grain: '#331c0d' },
  { id: 'cherry', label: 'Cherry', isWood: true, colors: ['#b85c38', '#752e1a'], grain: '#521a0d' },
  { id: 'ebony', label: 'Ebony', isWood: true, colors: ['#40332b', '#1a1412'], grain: '#0a0808' },
  { id: 'cream', label: 'Cream enamel', isDarkText: true, colors: ['#f7f2e8', '#d1c9ba'] },
  { id: 'seaGlass', label: 'Sea glass', isDarkText: true, colors: ['#b3d1c7', '#73998f'] },
  { id: 'brass', label: 'Brass', colors: ['#f2d180', '#9e7329'] },
];

export const RAIL_FINISHES: { id: RailFinish; label: string; gradient: string }[] = [
  {
    id: 'chrome',
    label: 'Chrome',
    gradient: 'linear-gradient(180deg, #474747 0%, #f7f7f7 22%, #b8b8b8 42%, #595959 60%, #c7c7c7 84%, #4d4d4d 100%)',
  },
  {
    id: 'gunmetal',
    label: 'Gunmetal',
    gradient: 'linear-gradient(180deg, #292b30 0%, #8c919e 25%, #40454d 60%, #666b75 85%, #1f2126 100%)',
  },
  {
    id: 'brass',
    label: 'Brass',
    gradient: 'linear-gradient(180deg, #6b4d1a 0%, #ffedad 22%, #cc9e47 45%, #805c1f 65%, #dbb361 86%, #5c4014 100%)',
  },
];

export const LETTER_STAMPS: { id: LetterStamp; label: string }[] = [
  { id: 'none', label: 'No stamp' },
  { id: 'postmark', label: 'Postmark' },
  { id: 'airMail', label: 'Air mail' },
  { id: 'waxSeal', label: 'Wax seal' },
  { id: 'received', label: 'Received' },
  { id: 'firstClass', label: 'First class' },
];

export const FLOWERS: { id: Flower; label: string; hex: string }[] = [
  { id: 'none', label: 'No flower', hex: 'transparent' },
  { id: 'orange', label: 'Orange', hex: '#ed7a29' },
  { id: 'red', label: 'Red', hex: '#cc2129' },
  { id: 'yellow', label: 'Yellow', hex: '#edb821' },
  { id: 'blue', label: 'Blue', hex: '#4d80e0' },
  { id: 'purple', label: 'Purple', hex: '#9466d1' },
  { id: 'pink', label: 'Pink', hex: '#e67899' },
];

export const SPEECH_LANGUAGES: { code: string; label: string }[] = [
  { code: '', label: 'Auto / Browser default' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi', label: 'Hindi / Hinglish' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ja', label: 'Japanese' },
  { code: 'pt', label: 'Portuguese' },
];

export const FIRST_LINES = [
  'Dear future me,',
  'It started with a sound.',
  'Here is what I know so far:',
  'If you are reading this,',
  'Things I want to remember about today:',
  'It was raining when',
  'I keep thinking about',
  'A short list of small wins:',
  'Hello from my desk.',
  'Note to self:',
  'Before I forget,',
  'The idea is simple.',
  'This morning the light was',
  'What I would tell my younger self:',
];

export const DEFAULT_STYLE: LetterStyle = {
  paper: 'cream',
  ink: 'black',
  ribbon: 'seasoned',
  scale: 125,
  margin: 'normal',
  printedMargin: true,
};

export const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  provider: 'browser',
  language: 'en-IN',
  apiKey: '',
  baseUrl: 'https://api.groq.com/openai/v1',
  transcriptionModel: 'whisper-large-v3',
  llmModel: 'openai/gpt-oss-20b',
  fallbackModel: 'qwen/qwen3.8-27b',
  vocabulary: '',
  aiComposeEnabled: true,
  devSyntax: true,
  customPrompt: '',
};

export const DESK_MATS: { id: DeskMat; label: string; bg: string; accent: string }[] = [
  { id: 'walnut', label: 'Smoked walnut', bg: '#211b17', accent: '#b59352' },
  { id: 'oliveFelt', label: 'Olive felt', bg: '#282d26', accent: '#c2a669' },
  { id: 'slate', label: 'Charcoal slate', bg: '#1d2024', accent: '#9fb0bd' },
  { id: 'leather', label: 'Cognac leather', bg: '#2d2019', accent: '#cfa467' },
];

export const PAPER_RULINGS: { id: PaperRuling; label: string }[] = [
  { id: 'blank', label: 'Blank cotton' },
  { id: 'dot', label: 'Dot grid' },
  { id: 'ruled', label: 'Ledger ruled' },
  { id: 'graph', label: 'Graph' },
];

export const FASTENERS: { id: Fastener; label: string }[] = [
  { id: 'paperclip', label: 'Brass clip' },
  { id: 'binderClip', label: 'Binder clip' },
  { id: 'tape', label: 'Cloth tape' },
  { id: 'waxEclipse', label: 'Eclipse seal' },
  { id: 'holes', label: 'Punched edge' },
  { id: 'none', label: 'None' },
];

export const SOUND_PROFILES: { id: SoundProfile; label: string; desc: string }[] = [
  { id: 'desktop', label: 'Heavy Desktop', desc: 'Deep iron thud + crisp clack' },
  { id: 'portable', label: 'Travel Portable', desc: 'Light, snappy carriage click' },
  { id: 'felt', label: 'Soft Felt Desk', desc: 'Muted late-night whisper tap' },
];

export const DEFAULT_SETTINGS: UmbraSettings = {
  correctionMode: 'erase',
  puristMode: false,
  soundEnabled: true,
  bellEnabled: true,
  soundVolume: 0.75,
  soundProfile: 'desktop',
  darkMode: false,
  deskMat: 'walnut',
  paperRuling: 'blank',
  fastener: 'paperclip',
  windowShadow: true,
  ribbonInkMode: 'black',
  writingView: 'full',
  curvedPaper: true,
  showMachine: true,
  softPageBreaks: true,
  lampOn: false,
  lampWarmth: 0.6,
  lampIntensity: 0.72,
  lampBeam: 0.58,
  capsuleFinish: 'walnut',
  railFinish: 'brass',
  defaultStyle: DEFAULT_STYLE,
  showWidget: false,
  skipSplash: false,
  speech: DEFAULT_SPEECH_SETTINGS,
};

export function uid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getPaper(tone: PaperTone) {
  return PAPER_TONES.find((p) => p.id === tone) ?? PAPER_TONES[0];
}

export function getInk(color: InkColor) {
  return INK_COLORS.find((i) => i.id === color) ?? INK_COLORS[0];
}

export function getEffectiveInkHex(style: LetterStyle): string {
  const paper = getPaper(style.paper);
  const ink = getInk(style.ink);
  // Keep readable contrast automatically if someone switches to dark obsidian paper with black ink.
  if (paper.dark && (style.ink === 'black' || style.ink === 'blueBlack' || style.ink === 'brown')) {
    return '#ede4d3';
  }
  if (!paper.dark && style.ink === 'ivory') {
    return '#1e1c1a';
  }
  return ink.hex;
}

export function getRibbon(ribbon: Ribbon) {
  return RIBBONS.find((r) => r.id === ribbon) ?? RIBBONS[1];
}

export function getFlower(flower: Flower) {
  return FLOWERS.find((f) => f.id === flower) ?? FLOWERS[0];
}

export function getCapsule(finish: CapsuleFinish) {
  return CAPSULE_FINISHES.find((c) => c.id === finish) ?? CAPSULE_FINISHES[0];
}

export function getRail(finish: RailFinish) {
  return RAIL_FINISHES.find((r) => r.id === finish) ?? RAIL_FINISHES[0];
}

export function getFormat(format: PaperFormat) {
  return PAPER_FORMATS.find((f) => f.id === format) ?? PAPER_FORMATS[0];
}

export function getMargin(margin: PageMargin) {
  return PAGE_MARGINS.find((m) => m.id === margin) ?? PAGE_MARGINS[1];
}

export function getScale(scale: TypeScale) {
  return TYPE_SCALES.find((s) => s.id === scale) ?? TYPE_SCALES[1];
}

export function blockPlainText(block: LetterBlock): string {
  switch (block.kind) {
    case 'title':
      return block.text.toUpperCase();
    case 'code':
      return block.text;
    case 'quote':
      return `“${block.text}”`;
    case 'checklist':
      return (block.items ?? []).map((it) => `${it.checked ? '[x]' : '[ ]'} ${it.text}`).join('\n');
    case 'table': {
      const cols = block.columns ?? [];
      const rows = block.rows ?? [];
      return [cols, ...rows].map((r) => r.join(' | ')).join('\n');
    }
    case 'diagram': {
      const nodes = block.nodes ?? [];
      const edges = block.edges ?? [];
      const names = new Map(nodes.map((n) => [n.id, n.label]));
      const lines: string[] = [];
      if (block.text) lines.push(block.text);
      for (const e of edges) {
        const suffix = e.label ? ` (${e.label})` : '';
        lines.push(`${names.get(e.from) ?? e.from} → ${names.get(e.to) ?? e.to}${suffix}`);
      }
      const connected = new Set(edges.flatMap((e) => [e.from, e.to]));
      for (const n of nodes) {
        if (!connected.has(n.id)) lines.push(n.label);
      }
      return lines.join('\n');
    }
    default: {
      if (!block.struckIndices?.length) return block.text;
      const struck = new Set(block.struckIndices);
      return [...block.text].filter((_, idx) => !struck.has(idx)).join('');
    }
  }
}

export function letterPlainText(letter: UmbraLetter): string {
  return letter.blocks
    .map(blockPlainText)
    .filter((s) => s.trim().length > 0)
    .join('\n\n');
}

export function letterTitle(letter: UmbraLetter): string {
  const firstTitle = letter.blocks.find((b) => b.kind === 'title' && b.text.trim());
  if (firstTitle) return firstTitle.text.trim().slice(0, 48);
  for (const block of letter.blocks) {
    const line = blockPlainText(block)
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0);
    if (line) return line.slice(0, 48);
  }
  return 'Blank letter';
}

export function letterCharCount(letter: UmbraLetter): number {
  let count = 0;
  for (const b of letter.blocks) {
    if (b.kind === 'table') {
      count += (b.columns ?? []).join('').length;
      for (const r of b.rows ?? []) count += r.join('').length;
    } else if (b.kind === 'checklist') {
      for (const it of b.items ?? []) count += it.text.length;
    } else if (b.kind === 'diagram') {
      count += b.text.length + (b.nodes ?? []).reduce((a, n) => a + n.label.length, 0);
    } else {
      count += b.text.replace(/\n/g, '').length;
    }
  }
  return count;
}

export function letterWordCount(letter: UmbraLetter): number {
  const plain = letterPlainText(letter).trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function formatReadTime(words: number): string {
  if (words <= 0) return '0 min read';
  const mins = Math.max(1, Math.ceil(words / 220));
  return `${mins} min read`;
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 24);
}

export function collectAllTags(letters: UmbraLetter[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of letters) {
    if (l.deletedAt || !l.tags?.length) continue;
    for (const raw of l.tags) {
      const t = normalizeTag(raw);
      if (!t) continue;
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterLetters(letters: UmbraLetter[], query: string, activeTag: string | null): UmbraLetter[] {
  const q = query.trim().toLowerCase();
  const tagFilter = activeTag ? normalizeTag(activeTag) : null;
  return letters.filter((l) => {
    if (l.deletedAt) return false;
    if (tagFilter && !(l.tags ?? []).some((t) => normalizeTag(t) === tagFilter)) return false;
    if (!q) return true;
    const tagText = (l.tags ?? []).join(' ');
    return `${letterTitle(l)} ${letterPlainText(l)} ${tagText}`.toLowerCase().includes(q);
  });
}

export function letterToMarkdown(letter: UmbraLetter): string {
  const body = letter.blocks
    .map((b) => {
      switch (b.kind) {
        case 'title':
          return `# ${b.text.trim()}`;
        case 'quote':
          return b.text
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n');
        case 'code':
          return `\`\`\`${b.language ?? ''}\n${b.text}\n\`\`\``;
        case 'checklist':
          return (b.items ?? []).map((it) => `- [${it.checked ? 'x' : ' '}] ${it.text}`).join('\n');
        case 'table': {
          const cols = b.columns ?? [];
          if (!cols.length) return '';
          const esc = (c: string) => c.replace(/\|/g, '\\|').replace(/\n/g, ' ');
          const header = `| ${cols.map(esc).join(' | ')} |`;
          const sep = `| ${cols.map(() => '---').join(' | ')} |`;
          const rows = (b.rows ?? []).map((r) => `| ${cols.map((_, i) => esc(r[i] ?? '')).join(' | ')} |`);
          return [header, sep, ...rows].join('\n');
        }
        case 'diagram': {
          const lines = ['```mermaid', 'flowchart LR'];
          for (const n of b.nodes ?? []) {
            const safe = n.label.replace(/"/g, "'");
            if (n.shape === 'diamond') lines.push(`  ${n.id}{"${safe}"}`);
            else if (n.shape === 'ellipse') lines.push(`  ${n.id}(("${safe}"))`);
            else lines.push(`  ${n.id}["${safe}"]`);
          }
          for (const e of b.edges ?? []) {
            if (e.label) lines.push(`  ${e.from} -->|"${e.label.replace(/"/g, "'")}"| ${e.to}`);
            else lines.push(`  ${e.from} --> ${e.to}`);
          }
          lines.push('```');
          return b.text ? `### ${b.text}\n\n${lines.join('\n')}` : lines.join('\n');
        }
        default:
          return blockPlainText(b);
      }
    })
    .filter(Boolean)
    .join('\n\n');

  const notes = (letter.marginNotes ?? [])
    .filter((n) => n.text.trim())
    .map((n) => `> *Margin note:* ${n.text.trim()}`);
  return notes.length ? `${body}\n\n---\n\n${notes.join('\n')}` : body;
}

export function createLetter(style: LetterStyle = DEFAULT_STYLE, format: PaperFormat = 'a4'): UmbraLetter {
  const now = new Date().toISOString();
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    format,
    style: { ...style },
    flower: 'none',
    stamp: 'none',
    soundOn: true,
    blocks: [],
    snapshots: [],
  };
}

export function createWelcomeLetter(style: LetterStyle = DEFAULT_STYLE): UmbraLetter {
  const now = new Date().toISOString();
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    pinned: true,
    tags: ['guide'],
    format: 'a4',
    style: { ...style, paper: 'ivory', ink: 'black', ribbon: 'seasoned', printedMargin: false },
    flower: 'none',
    stamp: 'none',
    soundOn: true,
    blocks: [
      { id: uid(), kind: 'title', text: 'Specimen Folio — after dusk' },
      {
        id: uid(),
        kind: 'text',
        text: 'Press Ink / Dawn (or Ctrl+Shift+D) to watch obsidian ink soak across the entire desk. Hold Space to speak — words land in live graphite pencil, then strike wet into iron-gall ink and dry into cotton grain.',
      },
      {
        id: uid(),
        kind: 'quote',
        text: 'The umbra is not the absence of light; it is where the contrast sharpens.',
      },
      {
        id: uid(),
        kind: 'text',
        accent: 'red',
        text: 'Ribbon note: flip BLK ↔ RED on the brass platen below to strike key lines in terracotta ink.',
      },
      {
        id: uid(),
        kind: 'table',
        text: '',
        columns: ['Say aloud', 'What appears live'],
        rows: [
          ['"make a table item, owner"', 'Ruled editable grid'],
          ['"write python code …"', 'Syntax-ready code block'],
          ['"draw a diagram A to B"', 'Hand-drawn SVG flowchart'],
          ['"15% of 4,200"', 'Graphite margin calculation'],
        ],
      },
      {
        id: uid(),
        kind: 'checklist',
        text: '',
        items: [
          { id: uid(), text: 'Try the Replay button in Share → Watch time-lapse', checked: false },
          { id: uid(), text: 'Type "240 * 1.18 =" to whisper math in the margin', checked: false },
          { id: uid(), text: 'Flip the ribbon or press Ctrl+Shift+D for ink wash', checked: true },
        ],
      },
      {
        id: uid(),
        kind: 'code',
        language: 'python',
        text: `# Spoken: "write code in python def greet open paren name close paren colon"\ndef greet(name):\n    return f"Fresh sheet ready, {name}."`,
      },
      {
        id: uid(),
        kind: 'diagram',
        text: 'Voice to ink',
        nodes: [
          { id: 'a', label: 'Pencil draft', shape: 'ellipse' },
          { id: 'b', label: 'Iron-gall ink', shape: 'box' },
          { id: 'c', label: 'Replay & share', shape: 'ellipse' },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'c' },
        ],
      },
    ],
    marginNotes: [
      {
        id: uid(),
        text: 'Try saying "check off Replay" or "add a row …" hands-free.',
        createdAt: now,
        color: 'red',
      },
    ],
    snapshots: [],
  };
}
