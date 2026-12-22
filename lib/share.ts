import {
  DEFAULT_STYLE,
  LetterBlock,
  LetterStyle,
  MarginNote,
  PaperFormat,
  UmbraLetter,
  uid,
} from './types';

export interface SharePayloadV1 {
  v: 1;
  format: PaperFormat;
  style: LetterStyle;
  blocks: LetterBlock[];
  marginNotes?: MarginNote[];
  createdAt: string;
  updatedAt: string;
}

const MAX_DECOMPRESSED_BYTES = 512 * 1024;
const VALID_FORMATS = new Set<PaperFormat>(['a4', 'letter', 'a5']);
const VALID_KINDS = new Set<LetterBlock['kind']>([
  'text',
  'title',
  'code',
  'table',
  'checklist',
  'quote',
  'diagram',
]);

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function sanitizeBlock(raw: unknown): LetterBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.kind !== 'string' || !VALID_KINDS.has(b.kind as LetterBlock['kind'])) return null;
  if (typeof b.text !== 'string') return null;
  const clean: LetterBlock = {
    id: typeof b.id === 'string' && b.id ? b.id : uid(),
    kind: b.kind as LetterBlock['kind'],
    text: b.text,
  };
  if (typeof b.language === 'string') clean.language = b.language;
  if (b.accent === 'red' || b.accent === 'black') clean.accent = b.accent;
  if (Array.isArray(b.columns)) clean.columns = b.columns.filter((c): c is string => typeof c === 'string');
  if (Array.isArray(b.rows)) {
    clean.rows = b.rows
      .filter((r): r is unknown[] => Array.isArray(r))
      .map((r) => r.map((c) => (typeof c === 'string' ? c : String(c ?? ''))));
  }
  if (Array.isArray(b.items)) {
    clean.items = b.items
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
      .map((it) => ({
        id: typeof it.id === 'string' && it.id ? it.id : uid(),
        text: typeof it.text === 'string' ? it.text : '',
        checked: Boolean(it.checked),
      }));
  }
  if (Array.isArray(b.nodes)) {
    clean.nodes = b.nodes
      .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
      .filter((n) => typeof n.id === 'string' && typeof n.label === 'string')
      .map((n) => ({
        id: n.id as string,
        label: n.label as string,
        shape: n.shape === 'ellipse' || n.shape === 'diamond' ? n.shape : 'box',
      }));
  }
  if (Array.isArray(b.edges)) {
    clean.edges = b.edges
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .filter((e) => typeof e.from === 'string' && typeof e.to === 'string')
      .map((e) => ({
        from: e.from as string,
        to: e.to as string,
        ...(typeof e.label === 'string' ? { label: e.label } : {}),
      }));
  }
  if (Array.isArray(b.struckIndices)) {
    clean.struckIndices = b.struckIndices.filter((i): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0);
  }
  if (typeof b.rawTranscript === 'string') clean.rawTranscript = b.rawTranscript;
  if (typeof b.aiComposed === 'boolean') clean.aiComposed = b.aiComposed;
  return clean;
}

/**
 * Encodes an Umbra letter into a compact, zero-backend URL fragment token.
 * Uses deflate-raw (`z.`) when CompressionStream is available, otherwise plain base64url JSON (`j.`).
 */
export async function encodeShareLetter(letter: UmbraLetter): Promise<string> {
  const payload: SharePayloadV1 = {
    v: 1,
    format: letter.format,
    style: { ...letter.style },
    blocks: letter.blocks.map((b) => ({
      ...b,
      createdAt: undefined,
    })),
    ...(letter.marginNotes?.length ? { marginNotes: letter.marginNotes } : {}),
    createdAt: letter.createdAt,
    updatedAt: letter.updatedAt,
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  try {
    const compressed = await deflateBytes(jsonBytes);
    if (compressed && compressed.length < jsonBytes.length) {
      return `z.${bytesToBase64Url(compressed)}`;
    }
  } catch {
    // Fall through to plain base64url JSON encoding.
  }
  return `j.${bytesToBase64Url(jsonBytes)}`;
}

/**
 * Decodes a `#s=...` hash or bare share token into a fresh read-only copy of an UmbraLetter.
 * Returns null if the token is malformed, unsupported, or exceeds safety limits.
 */
export async function decodeShareLetter(hashOrToken: string): Promise<UmbraLetter | null> {
  try {
    const raw = hashOrToken.trim().replace(/^#/, '').replace(/^s=/, '');
    if (!raw || raw.length < 4) return null;
    let jsonBytes: Uint8Array | null = null;
    if (raw.startsWith('z.')) {
      const compressed = base64UrlToBytes(raw.slice(2));
      jsonBytes = await inflateBytes(compressed);
    } else if (raw.startsWith('j.')) {
      jsonBytes = base64UrlToBytes(raw.slice(2));
      if (jsonBytes.byteLength > MAX_DECOMPRESSED_BYTES) return null;
    } else {
      return null;
    }
    if (!jsonBytes) return null;

    const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1 || !Array.isArray(parsed.blocks)) {
      return null;
    }

    const blocks = parsed.blocks.map(sanitizeBlock).filter((b): b is LetterBlock => b !== null);
    const format: PaperFormat =
      typeof parsed.format === 'string' && VALID_FORMATS.has(parsed.format as PaperFormat)
        ? (parsed.format as PaperFormat)
        : 'a4';

    const styleObj = parsed.style && typeof parsed.style === 'object' ? (parsed.style as Partial<LetterStyle>) : {};
    const style: LetterStyle = {
      ...DEFAULT_STYLE,
      ...styleObj,
    };

    const marginNotes: MarginNote[] | undefined = Array.isArray(parsed.marginNotes)
      ? parsed.marginNotes
          .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object' && typeof n.text === 'string'))
          .map((n) => ({
            id: typeof n.id === 'string' && n.id ? n.id : uid(),
            text: n.text as string,
            createdAt: typeof n.createdAt === 'string' ? n.createdAt : new Date().toISOString(),
            color: n.color === 'pencil' ? 'pencil' : 'red',
          }))
      : undefined;

    const now = new Date().toISOString();
    return {
      id: uid(),
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : now,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : now,
      deletedAt: null,
      format,
      style,
      flower: 'none',
      stamp: 'none',
      soundOn: true,
      blocks,
      ...(marginNotes?.length ? { marginNotes } : {}),
      snapshots: [],
    };
  } catch {
    return null;
  }
}

/**
 * Builds a shareable URL containing the encoded letter purely inside the `#s=...` hash fragment
 * so nothing is ever uploaded to a server.
 */
export async function buildShareUrl(letter: UmbraLetter): Promise<{ url: string; length: number; tooLong: boolean }> {
  const token = await encodeShareLetter(letter);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const url = `${origin}${pathname}#s=${token}`;
  return { url, length: url.length, tooLong: url.length > 8192 };
}
