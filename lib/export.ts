import {
  DiagramNode,
  LetterBlock,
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

export type ExportPreset = 'sheet' | 'story' | 'card-4x5' | 'card-16x9';

export async function renderLetterBlob(
  letter: UmbraLetter,
  options: { stories?: boolean; preset?: ExportPreset; includePlaten?: boolean; darkMode?: boolean } = {},
): Promise<Blob> {
  const preset: ExportPreset = options.preset ?? (options.stories ? 'story' : 'sheet');
  const isCard = preset !== 'sheet';
  const includePlaten = options.includePlaten ?? isCard;
  const effectiveLetter: UmbraLetter = options.darkMode
    ? { ...letter, style: { ...letter.style, paper: 'obsidian' } }
    : letter;

  const fmt = getFormat(effectiveLetter.format);
  const paper = getPaper(effectiveLetter.style.paper);
  const inkHex = getEffectiveInkHex(effectiveLetter.style);
  const ribbon = getRibbon(effectiveLetter.style.ribbon);
  const scaleFactor = getScale(effectiveLetter.style.scale).factor;
  const marginCfg = getMargin(effectiveLetter.style.margin);

  const dims: Record<ExportPreset, { w: number; h: number }> = {
    sheet: { w: fmt.width * 2.4, h: fmt.height * 2.4 },
    story: { w: 1080, h: 1920 },
    'card-4x5': { w: 1080, h: 1350 },
    'card-16x9': { w: 1600, h: 900 },
  };
  const out = dims[preset];
  const sheetScale =
    preset === 'sheet' ? 2.4 : preset === 'story' ? 1.48 : preset === 'card-4x5' ? 1.38 : 1.7;
  const sheetW = isCard ? Math.min(out.w * 0.84, fmt.width * sheetScale) : fmt.width * sheetScale;
  const minSheetH = isCard ? Math.min(out.h * 0.72, fmt.height * sheetScale * 0.88) : fmt.height * sheetScale;
  const padX = Math.max(38, fmt.width * marginCfg.share * 0.78) * (sheetW / (fmt.width * sheetScale)) * sheetScale;
  const contentW = sheetW - padX * 2;
  const fontSize = Math.round(13 * scaleFactor * (sheetW / fmt.width) * 0.82);
  const lineH = Math.round(fontSize * 1.56);

  const typeFont = `'Courier Prime', Courier, monospace`;
  const uiFont = `'IBM Plex Mono', 'Courier Prime', monospace`;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = `${fontSize}px ${typeFont}`;

  let measuredY = Math.round(68 * sheetScale);
  for (const b of effectiveLetter.blocks) {
    if (b.kind === 'title') measuredY += fontSize * 3.2;
    else if (b.kind === 'table') measuredY += ((b.rows?.length ?? 0) + 1) * fontSize * 2.0 + fontSize * 1.2;
    else if (b.kind === 'checklist') measuredY += Math.max(1, (b.items ?? []).length) * lineH + fontSize * 0.7;
    else if (b.kind === 'code') measuredY += b.text.split('\n').length * fontSize * 1.45 + fontSize * 1.8;
    else if (b.kind === 'diagram') measuredY += fontSize * 7.8;
    else {
      const lines = wrapCanvasText(mctx, b.text, b.kind === 'quote' ? contentW - fontSize * 2 : contentW);
      measuredY += lines.length * lineH + fontSize * 0.9;
    }
  }
  const sheetH = isCard ? minSheetH : Math.max(minSheetH, measuredY + 84 * sheetScale);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(isCard ? out.w : sheetW);
  canvas.height = Math.round(isCard ? out.h : sheetH);
  const ctx = canvas.getContext('2d')!;

  const ox = isCard ? (out.w - sheetW) / 2 : 0;
  const oy = isCard ? (out.h - sheetH) / 2 - (includePlaten ? 26 : 10) : 0;

  if (isCard) {
    const grad = ctx.createLinearGradient(0, 0, out.w, out.h);
    grad.addColorStop(0, '#2a221c');
    grad.addColorStop(1, '#14110f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.w, out.h);

    // Backing sheet slightly askew underneath
    ctx.save();
    ctx.translate(ox + sheetW / 2, oy + sheetH / 2);
    ctx.rotate(-0.018);
    ctx.fillStyle = paper.dark ? '#1c1820' : '#d2c8b6';
    ctx.shadowColor = 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 16;
    ctx.fillRect(-sheetW / 2 - 8, -sheetH / 2 + 8, sheetW, sheetH);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, sheetW, sheetH);
    ctx.clip();
    ctx.translate(ox, oy);
  }

  // Paper fill + grain texture
  ctx.fillStyle = paper.bg;
  ctx.fillRect(0, 0, sheetW, sheetH);
  const grainImg = await loadImage(getPaperTextureUrl(effectiveLetter.style.paper));
  if (grainImg) {
    const pattern = ctx.createPattern(grainImg, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, sheetW, sheetH);
    }
  }

  const edge = ctx.createLinearGradient(0, 0, sheetW, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.06)');
  edge.addColorStop(0.1, 'rgba(0,0,0,0)');
  edge.addColorStop(0.9, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, sheetW, sheetH);

  let cursorY = Math.round(64 * sheetScale);
  for (const b of effectiveLetter.blocks) {
    const blockInkHex = b.accent === 'red' ? (paper.dark ? '#e0765a' : '#b84a32') : inkHex;
    const blockInkBase = hexToRgba(blockInkHex, ribbon.base);
    if (b.kind === 'title') {
      ctx.save();
      ctx.fillStyle = blockInkBase;
      ctx.font = `${Math.round(fontSize * 1.4)}px ${typeFont}`;
      ctx.textAlign = 'center';
      const titleText = b.text.toUpperCase();
      ctx.fillText(titleText, sheetW / 2, cursorY + fontSize * 1.2);
      ctx.fillStyle = hexToRgba(blockInkHex, 0.5);
      ctx.font = `${Math.round(fontSize * 0.9)}px ${typeFont}`;
      ctx.fillText('–'.repeat(Math.max(4, Math.min(titleText.length + 2, 34))), sheetW / 2, cursorY + fontSize * 2.1);
      ctx.restore();
      cursorY += fontSize * 3.2;
    } else if (b.kind === 'code') {
      const codeLines = b.text.split('\n');
      const boxH = codeLines.length * fontSize * 1.45 + fontSize * 1.25;
      ctx.fillStyle = paper.dark ? 'rgba(255,255,255,0.045)' : 'rgba(35,32,28,0.045)';
      ctx.fillRect(padX, cursorY, contentW, boxH);
      ctx.fillStyle = paper.dark ? '#d4b473' : '#8a6b32';
      ctx.fillRect(padX, cursorY, 3 * sheetScale, boxH);
      ctx.fillStyle = blockInkBase;
      ctx.font = `${Math.round(fontSize * 0.85)}px ${uiFont}`;
      codeLines.forEach((line, i) => {
        ctx.fillText(line.slice(0, 72), padX + fontSize * 0.9, cursorY + fontSize * 1.05 + i * fontSize * 1.45);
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
            ctx.strokeStyle = hexToRgba(inkHex, 0.25);
            ctx.beginPath();
            ctx.moveTo(cx, ry);
            ctx.lineTo(cx, ry + rowH);
            ctx.stroke();
          }
          ctx.fillStyle = rIdx === 0 ? blockInkBase : hexToRgba(inkHex, Math.max(0.65, ribbon.base - 0.04));
          ctx.font = `${rIdx === 0 ? 'bold ' : ''}${Math.round(fontSize * (rIdx === 0 ? 0.78 : 0.88))}px ${rIdx === 0 ? uiFont : typeFont}`;
          const cell = rIdx === 0 ? (row[cIdx] ?? '').toUpperCase() : row[cIdx] ?? '';
          ctx.fillText(cell.slice(0, 28), cx + fontSize * 0.4, ry + rowH * 0.63);
        });
        ctx.strokeStyle = hexToRgba(inkHex, rIdx === 0 ? 0.65 : 0.24);
        ctx.beginPath();
        ctx.moveTo(padX, ry + rowH);
        ctx.lineTo(padX + contentW, ry + rowH);
        ctx.stroke();
      });
      cursorY += rows.length * rowH + fontSize * 1.1;
    } else if (b.kind === 'checklist') {
      ctx.font = `${fontSize}px ${typeFont}`;
      for (const item of b.items ?? []) {
        ctx.fillStyle = item.checked ? '#b84a32' : hexToRgba(inkHex, 0.55);
        ctx.fillText(item.checked ? '[x]' : '[ ]', padX, cursorY + fontSize);
        ctx.fillStyle = item.checked ? hexToRgba(inkHex, 0.55) : blockInkBase;
        ctx.fillText(item.text.slice(0, 62), padX + fontSize * 2.4, cursorY + fontSize);
        cursorY += lineH;
      }
      cursorY += fontSize * 0.6;
    } else if (b.kind === 'diagram') {
      const nodes = (b.nodes ?? []).slice(0, 4);
      const boxW = Math.min(contentW * 0.28, 120 * sheetScale);
      const boxH = 40 * sheetScale;
      const step = contentW / Math.max(1, nodes.length);
      const rowY = cursorY + fontSize * 2.0;
      nodes.forEach((n, i) => {
        const bx = padX + i * step + (step - boxW) / 2;
        ctx.strokeStyle = hexToRgba(inkHex, 0.78);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, rowY, boxW, boxH);
        ctx.fillStyle = blockInkBase;
        ctx.font = `${Math.round(fontSize * 0.72)}px ${typeFont}`;
        ctx.textAlign = 'center';
        ctx.fillText(n.label.slice(0, 16), bx + boxW / 2, rowY + boxH * 0.58);
        ctx.textAlign = 'left';
        if (i < nodes.length - 1) {
          const nextBx = padX + (i + 1) * step + (step - boxW) / 2;
          ctx.beginPath();
          ctx.moveTo(bx + boxW, rowY + boxH / 2);
          ctx.lineTo(nextBx, rowY + boxH / 2);
          ctx.stroke();
        }
      });
      cursorY += fontSize * 7.4;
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

  ctx.fillStyle = paper.dark ? 'rgba(212,180,115,0.28)' : 'rgba(35,32,28,0.18)';
  ctx.font = `italic ${Math.round(13 * sheetScale)}px 'Fraunces', Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('umbra', sheetW / 2, sheetH - 22 * sheetScale);

  if (isCard) {
    ctx.restore();

    // Paint the iconic Brass Platen Roller + Twin Spools + Two-Tone Ribbon directly beneath the card!
    if (includePlaten) {
      const py = oy + sheetH;
      const ph = 42;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      const pGrad = ctx.createLinearGradient(0, py, 0, py + ph);
      pGrad.addColorStop(0, '#191716');
      pGrad.addColorStop(0.28, '#2d2926');
      pGrad.addColorStop(1, '#0e0d0c');
      ctx.fillStyle = pGrad;
      ctx.fillRect(ox, py, sheetW, ph);
      ctx.restore();

      // Protruding brass knobs
      ctx.fillStyle = '#c5a668';
      ctx.fillRect(ox - 18, py + 7, 18, ph - 14);
      ctx.fillRect(ox + sheetW, py + 7, 18, ph - 14);

      // Visible two-tone woven ribbon band
      ctx.fillStyle = '#1b1918';
      ctx.fillRect(ox + 48, py + 15, sheetW - 96, 6);
      ctx.fillStyle = '#b84a32';
      ctx.fillRect(ox + 48, py + 21, sheetW - 96, 6);

      // Twin brass spools
      for (const sx of [ox + 28, ox + sheetW - 28]) {
        ctx.beginPath();
        ctx.arc(sx, py + ph / 2, 13, 0, Math.PI * 2);
        ctx.fillStyle = '#141211';
        ctx.fill();
        ctx.strokeStyle = '#d4b473';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, py + ph / 2, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#e6cc93';
        ctx.fill();
      }
    }

    ctx.fillStyle = 'rgba(212,180,115,0.48)';
    ctx.font = `italic 24px 'Fraunces', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('umbra', out.w / 2, out.h - 28);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not export PNG.');
  return blob;
}

export async function exportLetterPNG(
  letter: UmbraLetter,
  options: { stories?: boolean; preset?: ExportPreset; includePlaten?: boolean; darkMode?: boolean } = {},
) {
  const blob = await renderLetterBlob(letter, options);
  const preset = options.preset ?? (options.stories ? 'story' : 'sheet');
  downloadBlob(blob, `${safeName(letterTitle(letter))}-${preset}.png`);
}

export async function copyLetterPNG(
  letter: UmbraLetter,
  options: { preset?: ExportPreset; darkMode?: boolean } = {},
): Promise<boolean> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
  try {
    const blob = await renderLetterBlob(letter, { preset: options.preset ?? 'card-4x5', includePlaten: true, darkMode: options.darkMode });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export { letterPlainText };
