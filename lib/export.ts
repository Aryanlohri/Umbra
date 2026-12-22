import {
  CapsuleFinish,
  DiagramNode,
  LetterBlock,
  RailFinish,
  UmbraLetter,
  createLetter,
  getEffectiveInkHex,
  getFormat,
  getMargin,
  getPaper,
  getRibbon,
  getScale,
  letterPlainText,
  letterTitle,
  letterToMarkdown,
  uid,
} from './types';
import { getPaperTextureUrl } from './paper';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(raw: string): string {
  return raw.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim().slice(0, 60) || 'umbra-letter';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadMarkdown(letter: UmbraLetter) {
  const md = letterToMarkdown(letter);
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${safeName(letterTitle(letter))}.md`);
}

export function downloadBackupJSON(letters: UmbraLetter[]) {
  const payload = JSON.stringify({ app: 'umbra', version: 1, exportedAt: new Date().toISOString(), letters }, null, 2);
  downloadBlob(new Blob([payload], { type: 'application/json;charset=utf-8' }), `umbra-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function printLetter() {
  if (typeof window !== 'undefined') window.print();
}

/**
 * Parses either an Umbra JSON backup OR a macOS/Windows `notype` `pages.json` backup.
 */
export function parseImportedLetters(raw: string): UmbraLetter[] {
  const parsed = JSON.parse(raw) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { letters?: unknown }).letters)
      ? (parsed as { letters: unknown[] }).letters
      : [];

  const result: UmbraLetter[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    // Umbra native format
    if (Array.isArray(obj.blocks) && !Array.isArray(obj.glyphs)) {
      const base = createLetter();
      result.push({
        ...base,
        ...(obj as Partial<UmbraLetter>),
        id: typeof obj.id === 'string' ? obj.id : uid(),
        createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : base.createdAt,
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
        deletedAt: typeof obj.deletedAt === 'string' ? obj.deletedAt : null,
        blocks: (obj.blocks as LetterBlock[]).map((b) => ({ ...b, id: b.id || uid() })),
      });
      continue;
    }

    // Notype pages.json format (glyphs + blocks)
    if (Array.isArray(obj.glyphs)) {
      const base = createLetter();
      const blocksById = new Map<string, Record<string, unknown>>();
      if (Array.isArray(obj.blocks)) {
        for (const b of obj.blocks) {
          if (b && typeof b === 'object' && typeof (b as { id?: unknown }).id === 'string') {
            blocksById.set((b as { id: string }).id, b as Record<string, unknown>);
          }
        }
      }

      const outBlocks: LetterBlock[] = [];
      let buffer = '';
      const flushText = () => {
        if (buffer.trim()) {
          outBlocks.push({ id: uid(), kind: 'text', text: buffer.replace(/\n{3,}/g, '\n\n').trim() });
        }
        buffer = '';
      };

      for (const g of obj.glyphs as { text?: string; struck?: boolean; block?: string }[]) {
        if (!g || g.struck) continue;
        if (g.block && blocksById.has(g.block)) {
          flushText();
          const nb = blocksById.get(g.block)!;
          if (nb.kind === 'title') {
            outBlocks.push({ id: uid(), kind: 'title', text: String(nb.text ?? '') });
          } else if (nb.kind === 'table') {
            outBlocks.push({
              id: uid(),
              kind: 'table',
              text: '',
              columns: Array.isArray(nb.columns) ? nb.columns.map(String) : [],
              rows: Array.isArray(nb.rows) ? (nb.rows as unknown[][]).map((r) => r.map(String)) : [],
            });
          } else if (nb.kind === 'diagram') {
            outBlocks.push({
              id: uid(),
              kind: 'diagram',
              text: String(nb.text ?? ''),
              nodes: Array.isArray(nb.nodes) ? (nb.nodes as DiagramNode[]) : [],
              edges: Array.isArray(nb.edges) ? (nb.edges as { from: string; to: string; label?: string }[]) : [],
            });
          }
        } else if (typeof g.text === 'string') {
          buffer += g.text;
        }
      }
      flushText();

      const parseDate = (v: unknown) => {
        if (typeof v === 'string') return v;
        if (typeof v === 'number' && Number.isFinite(v)) {
          // Mac Swift epoch offset (2001-01-01)
          return new Date((v + 978307200) * 1000).toISOString();
        }
        return base.createdAt;
      };

      const styleObj = (obj.style && typeof obj.style === 'object' ? obj.style : {}) as Partial<UmbraLetter['style']>;
      result.push({
        ...base,
        id: uid(),
        createdAt: parseDate(obj.createdAt),
        updatedAt: parseDate(obj.updatedAt),
        deletedAt: obj.deletedAt ? parseDate(obj.deletedAt) : null,
        style: { ...base.style, ...styleObj },
        flower: typeof obj.flower === 'string' ? (obj.flower as UmbraLetter['flower']) : 'none',
        stamp: typeof obj.stamp === 'string' ? (obj.stamp as UmbraLetter['stamp']) : 'none',
        blocks: outBlocks,
      });
    }
  }

  return result;
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Renders the letter as a textured PNG (standard sheet or 1080×1920 Stories card)
 * using Canvas 2D with zero external dependencies.
 */
export async function exportLetterPNG(
  letter: UmbraLetter,
  options: { stories?: boolean; capsuleFinish?: CapsuleFinish; railFinish?: RailFinish } = {},
) {
  const stories = Boolean(options.stories);
  const fmt = getFormat(letter.format);
  const paper = getPaper(letter.style.paper);
  const inkHex = getEffectiveInkHex(letter.style);
  const ribbon = getRibbon(letter.style.ribbon);
  const scaleFactor = getScale(letter.style.scale).factor;
  const marginCfg = getMargin(letter.style.margin);

  const sheetScale = stories ? 1.52 : 2.5;
  const sheetW = fmt.width * sheetScale;
  const minSheetH = fmt.height * sheetScale;
  const padX = Math.max(40, fmt.width * marginCfg.share) * sheetScale;
  const contentW = sheetW - padX * 2;
  const fontSize = Math.round(13 * scaleFactor * sheetScale);
  const lineH = Math.round(fontSize * 1.58);

  const typeFont = `'Courier Prime', Courier, monospace`;
  const uiFont = `'IBM Plex Mono', 'Courier Prime', monospace`;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = `${fontSize}px ${typeFont}`;

  // First pass: measure needed height
  let y = Math.round(78 * sheetScale);
  for (const b of letter.blocks) {
    if (b.kind === 'title') {
      y += fontSize * 3.4;
    } else if (b.kind === 'table') {
      y += ((b.rows?.length ?? 0) + 1) * fontSize * 2.0 + fontSize * 1.2;
    } else if (b.kind === 'checklist') {
      y += Math.max(1, (b.items ?? []).length) * lineH + fontSize * 0.7;
    } else if (b.kind === 'code') {
      const codeLines = b.text.split('\n').length;
      y += codeLines * fontSize * 1.45 + fontSize * 2.0;
    } else if (b.kind === 'diagram') {
      y += fontSize * 8.2;
    } else {
      const lines = wrapCanvasText(mctx, b.text, b.kind === 'quote' ? contentW - fontSize * 2 : contentW);
      y += lines.length * lineH + fontSize * 0.9;
    }
  }
  const sheetH = stories ? minSheetH : Math.max(minSheetH, y + 84 * sheetScale);

  const canvas = document.createElement('canvas');
  if (stories) {
    canvas.width = 1080;
    canvas.height = 1920;
  } else {
    canvas.width = Math.round(sheetW);
    canvas.height = Math.round(sheetH);
  }
  const ctx = canvas.getContext('2d')!;

  if (stories) {
    const grad = ctx.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, '#22201e');
    grad.addColorStop(1, '#121110');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
    const ox = (1080 - sheetW) / 2;
    const oy = (1920 - sheetH) / 2 - 20;
    ctx.fillStyle = paper.bg;
    ctx.fillRect(ox, oy, sheetW, sheetH);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect((1080 - sheetW) / 2, (1920 - sheetH) / 2 - 20, sheetW, sheetH);
    ctx.clip();
    ctx.translate((1080 - sheetW) / 2, (1920 - sheetH) / 2 - 20);
  }

  // Background paper + grain texture
  ctx.fillStyle = paper.bg;
  ctx.fillRect(0, 0, sheetW, sheetH);
  const grainImg = await loadImage(getPaperTextureUrl(letter.style.paper));
  if (grainImg) {
    const pattern = ctx.createPattern(grainImg, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, sheetW, sheetH);
    }
  }

  // Subtle side shading
  const edge = ctx.createLinearGradient(0, 0, sheetW, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.06)');
  edge.addColorStop(0.1, 'rgba(0,0,0,0)');
  edge.addColorStop(0.9, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, sheetW, sheetH);

  // Airmail border
  if (letter.style.paper === 'airmail') {
    const band = 9 * sheetScale * 0.7;
    const step = 24 * sheetScale * 0.7;
    const cols = ['#c73333', '#2e4d9e'];
    for (let x = 0, i = 0; x < sheetW; x += step, i++) {
      ctx.fillStyle = hexToRgba(cols[i % 2], 0.72);
      ctx.fillRect(x, 0, step * 0.45, band);
      ctx.fillRect(x, sheetH - band, step * 0.45, band);
    }
    for (let yy = 0, i = 0; yy < sheetH; yy += step, i++) {
      ctx.fillStyle = hexToRgba(cols[i % 2], 0.72);
      ctx.fillRect(0, yy, band, step * 0.45);
      ctx.fillRect(sheetW - band, yy, band, step * 0.45);
    }
  }

  // Red printed left margin rule
  if (letter.style.printedMargin) {
    const rx = Math.max(18 * sheetScale, padX - 18 * sheetScale);
    ctx.fillStyle = 'rgba(191, 76, 76, 0.36)';
    ctx.fillRect(rx, 0, 1.2 * sheetScale * 0.6, sheetH);
    ctx.fillStyle = 'rgba(191, 76, 76, 0.2)';
    ctx.fillRect(rx + 2.5 * sheetScale * 0.7, 0, 0.8 * sheetScale * 0.6, sheetH);
  }

  // Stamp mark in upper right
  if (letter.stamp !== 'none') {
    ctx.save();
    ctx.translate(sheetW - 95 * sheetScale, 68 * sheetScale);
    ctx.rotate(-0.11);
    const stampColor = letter.stamp === 'waxSeal' ? '#9e141a' : letter.stamp === 'received' ? '#b32424' : '#263361';
    ctx.strokeStyle = hexToRgba(stampColor, 0.65);
    ctx.fillStyle = hexToRgba(stampColor, 0.65);
    if (letter.stamp === 'waxSeal') {
      ctx.beginPath();
      ctx.arc(0, 0, 26 * sheetScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2 * sheetScale;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * sheetScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6b0a0f';
      ctx.font = `italic ${22 * sheetScale}px 'EB Garamond', Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('U', 0, 1);
    } else if (letter.stamp === 'postmark') {
      ctx.lineWidth = 1.5 * sheetScale;
      ctx.beginPath();
      ctx.arc(0, 0, 27 * sheetScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 21 * sheetScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `bold ${6.5 * sheetScale}px ${uiFont}`;
      ctx.textAlign = 'center';
      ctx.fillText('UMBRA', 0, -5 * sheetScale);
      ctx.fillText(new Date(letter.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase(), 0, 5 * sheetScale);
    } else {
      ctx.lineWidth = 1.6 * sheetScale;
      const label = letter.stamp === 'airMail' ? 'PAR AVION' : letter.stamp === 'firstClass' ? 'FIRST CLASS' : 'RECEIVED';
      ctx.strokeRect(-42 * sheetScale, -16 * sheetScale, 84 * sheetScale, 32 * sheetScale);
      ctx.font = `bold ${9 * sheetScale}px ${uiFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
    }
    ctx.restore();
  }

  // Blocks
  let cursorY = Math.round(78 * sheetScale);

  for (const b of letter.blocks) {
    const blockInkHex = b.accent === 'red' ? (paper.dark ? '#e0765a' : '#b84a32') : inkHex;
    const blockInkBase = hexToRgba(blockInkHex, ribbon.base);
    if (b.kind === 'title') {
      ctx.save();
      ctx.fillStyle = blockInkBase;
      ctx.font = `${Math.round(fontSize * 1.4)}px ${typeFont}`;
      ctx.textAlign = 'center';
      const titleText = b.text.toUpperCase();
      ctx.fillText(titleText, sheetW / 2, cursorY + fontSize * 1.2);
      ctx.fillStyle = hexToRgba(blockInkHex, 0.52);
      ctx.font = `${Math.round(fontSize * 0.9)}px ${typeFont}`;
      const dashes = '–'.repeat(Math.max(4, Math.min(titleText.length + 2, 34)));
      ctx.fillText(dashes, sheetW / 2, cursorY + fontSize * 2.15);
      ctx.restore();
      cursorY += fontSize * 3.4;
    } else if (b.kind === 'code') {
      const codeLines = b.text.split('\n');
      const boxH = codeLines.length * fontSize * 1.45 + fontSize * 1.3;
      ctx.fillStyle = paper.dark ? 'rgba(255,255,255,0.04)' : 'rgba(30,28,26,0.045)';
      ctx.fillRect(padX, cursorY, contentW, boxH);
      ctx.fillStyle = paper.dark ? '#d4b473' : '#8a6b32';
      ctx.fillRect(padX, cursorY, 3 * sheetScale, boxH);
      ctx.fillStyle = blockInkBase;
      ctx.font = `${Math.round(fontSize * 0.88)}px ${uiFont}`;
      codeLines.forEach((line, i) => {
        ctx.fillText(line, padX + fontSize * 0.9, cursorY + fontSize * 1.05 + i * fontSize * 1.45);
      });
      cursorY += boxH + fontSize * 0.7;
    } else if (b.kind === 'table') {
      const cols = b.columns ?? [];
      const rows = [cols, ...(b.rows ?? [])];
      const colW = contentW / Math.max(1, cols.length);
      const rowH = fontSize * 2.0;
      ctx.strokeStyle = hexToRgba(inkHex, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, cursorY);
      ctx.lineTo(padX + contentW, cursorY);
      ctx.stroke();
      rows.forEach((row, rIdx) => {
        const ry = cursorY + rIdx * rowH;
        cols.forEach((_, cIdx) => {
          const cx = padX + cIdx * colW;
          if (cIdx > 0) {
            ctx.strokeStyle = hexToRgba(inkHex, 0.28);
            ctx.beginPath();
            ctx.moveTo(cx, ry);
            ctx.lineTo(cx, ry + rowH);
            ctx.stroke();
          }
          ctx.fillStyle = rIdx === 0 ? blockInkBase : hexToRgba(inkHex, Math.max(0.65, ribbon.base - 0.04));
          ctx.font = `${rIdx === 0 ? 'bold ' : ''}${Math.round(fontSize * (rIdx === 0 ? 0.78 : 0.88))}px ${rIdx === 0 ? uiFont : typeFont}`;
          const cell = rIdx === 0 ? (row[cIdx] ?? '').toUpperCase() : row[cIdx] ?? '';
          ctx.fillText(cell.slice(0, 36), cx + fontSize * 0.4, ry + rowH * 0.63);
        });
        ctx.strokeStyle = hexToRgba(inkHex, rIdx === 0 ? 0.65 : 0.25);
        ctx.beginPath();
        ctx.moveTo(padX, ry + rowH);
        ctx.lineTo(padX + contentW, ry + rowH);
        ctx.stroke();
      });
      cursorY += rows.length * rowH + fontSize * 1.1;
    } else if (b.kind === 'checklist') {
      ctx.font = `${fontSize}px ${typeFont}`;
      for (const item of b.items ?? []) {
        ctx.fillStyle = item.checked ? '#1f338c' : hexToRgba(inkHex, 0.55);
        ctx.fillText(item.checked ? '[x]' : '[ ]', padX, cursorY + fontSize);
        ctx.fillStyle = item.checked ? hexToRgba(inkHex, 0.55) : blockInkBase;
        ctx.fillText(item.text, padX + fontSize * 2.4, cursorY + fontSize);
        cursorY += lineH;
      }
      cursorY += fontSize * 0.6;
    } else if (b.kind === 'diagram') {
      const nodes = b.nodes ?? [];
      const boxW = Math.min(contentW * 0.28, 120 * sheetScale);
      const boxH = 42 * sheetScale;
      const gap = Math.max(18 * sheetScale, (contentW - nodes.length * boxW) / Math.max(1, nodes.length - 1));
      const rowY = cursorY + fontSize * 2.4;
      const centres: { x: number; y: number }[] = [];
      nodes.slice(0, 4).forEach((n, i) => {
        const bx = padX + i * Math.min(boxW + gap, contentW / Math.max(1, nodes.slice(0, 4).length));
        ctx.strokeStyle = hexToRgba(inkHex, 0.78);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, rowY, boxW, boxH);
        ctx.fillStyle = blockInkBase;
        ctx.font = `${Math.round(fontSize * 0.72)}px ${typeFont}`;
        ctx.textAlign = 'center';
        ctx.fillText(n.label.slice(0, 18), bx + boxW / 2, rowY + boxH * 0.58);
        ctx.textAlign = 'left';
        centres.push({ x: bx + boxW, y: rowY + boxH / 2 });
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(centres[i - 1].x, centres[i - 1].y);
          ctx.lineTo(bx, rowY + boxH / 2);
          ctx.stroke();
        }
      });
      cursorY += fontSize * 7.8;
    } else if (b.kind === 'quote') {
      ctx.font = `italic ${fontSize}px 'Fraunces', Georgia, serif`;
      const lines = wrapCanvasText(ctx, b.text, contentW - fontSize * 2);
      ctx.fillStyle = hexToRgba(inkHex, 0.35);
      ctx.fillRect(padX, cursorY + 4, 2.5 * sheetScale, lines.length * lineH - 4);
      ctx.fillStyle = blockInkBase;
      lines.forEach((line, i) => ctx.fillText(line, padX + fontSize * 1.1, cursorY + fontSize + i * lineH));
      cursorY += lines.length * lineH + fontSize * 0.9;
    } else {
      ctx.font = `${fontSize}px ${typeFont}`;
      ctx.fillStyle = blockInkBase;
      const lines = wrapCanvasText(ctx, b.text, contentW);
      lines.forEach((line, i) => ctx.fillText(line, padX, cursorY + fontSize + i * lineH));
      cursorY += lines.length * lineH + fontSize * 0.9;
    }
  }

  // Embossed maker's mark at foot of sheet
  ctx.fillStyle = paper.dark ? 'rgba(255,255,255,0.16)' : 'rgba(42,40,37,0.14)';
  ctx.font = `500 ${Math.round(14 * sheetScale)}px 'EB Garamond', Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('umbra', sheetW / 2, sheetH - 26 * sheetScale);

  if (stories) {
    ctx.restore();
    ctx.fillStyle = 'rgba(236,231,220,0.42)';
    ctx.font = `500 32px 'EB Garamond', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('umbra', 540, 1855);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not export PNG.');
  downloadBlob(blob, `${safeName(letterTitle(letter))}${stories ? '-story' : ''}.png`);
}

export { letterPlainText };
