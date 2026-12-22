import { PaperTone, getPaper } from './types';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<PaperTone, string>();

/** Deterministic pseudo-random in [0, 1) so each glyph's ink opacity stays stable across renders. */
export function stableNoise(index: number, lineSeed = 0): number {
  const x = Math.sin((lineSeed * 131 + index) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Deterministic vertical jitter in [-1, 0, 1] px for subtle typebar variation. */
export function stableJitter(index: number, lineSeed = 0): number {
  const n = stableNoise(index * 7 + 3, lineSeed);
  return n < 0.25 ? -0.6 : n > 0.75 ? 0.6 : 0;
}

/**
 * Generates a seamless tileable paper grain texture (mottled patches, fine noise,
 * curved cotton fibres, and specks) matching notype's PaperGrain aesthetic.
 */
export function getPaperTextureUrl(tone: PaperTone): string {
  if (typeof document === 'undefined') return '';
  const cached = cache.get(tone);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const paper = getPaper(tone);
  const [r0, g0, b0] = paper.baseRgb;
  const dark = Boolean(paper.dark);
  const seedBase = tone.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
  const rand = mulberry32(seedBase);

  ctx.fillStyle = `rgb(${r0}, ${g0}, ${b0})`;
  ctx.fillRect(0, 0, size, size);

  // Soft mottled patches (scaled up tiny wrapped grids for seamless edges).
  const drawPatches = (grid: number, alpha: number, warmth: boolean) => {
    const padded = grid + 2;
    const tiny = document.createElement('canvas');
    tiny.width = padded;
    tiny.height = padded;
    const tctx = tiny.getContext('2d');
    if (!tctx) return;
    const img = tctx.createImageData(padded, padded);
    const cells: [number, number, number, number][] = [];
    for (let i = 0; i < grid * grid; i++) {
      const light = rand();
      if (warmth) {
        cells.push(
          light > 0.5
            ? [200, 150, 80, Math.round(light * 255)]
            : [90, 110, 140, Math.round((1 - light) * 255)],
        );
      } else {
        cells.push(
          light > 0.5
            ? [255, 255, 250, Math.round((light - 0.5) * 2 * 255)]
            : [dark ? 5 : 60, dark ? 4 : 45, dark ? 8 : 30, Math.round((0.5 - light) * 2 * 255)],
        );
      }
    }
    for (let y = 0; y < padded; y++) {
      for (let x = 0; x < padded; x++) {
        const c = cells[((y + grid - 1) % grid) * grid + ((x + grid - 1) % grid)];
        const i = (y * padded + x) * 4;
        img.data[i] = c[0];
        img.data[i + 1] = c[1];
        img.data[i + 2] = c[2];
        img.data[i + 3] = c[3];
      }
    }
    tctx.putImageData(img, 0, 0);
    const cell = size / grid;
    ctx.save();
    ctx.globalAlpha = dark ? alpha * 0.8 : alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tiny, -cell, -cell, cell * padded, cell * padded);
    ctx.restore();
  };

  drawPatches(3, 0.055, true);
  drawPatches(4, 0.07, false);
  drawPatches(9, 0.05, false);
  drawPatches(20, 0.035, false);

  // Fine pixel grain.
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const grainDelta = dark ? 9 : 11;
  let state = 2463534242;
  for (let i = 0; i < d.length; i += 4) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const v = ((state >>> 0) / 4294967296 - 0.5) * grainDelta;
    d[i] = Math.max(0, Math.min(255, d[i] + v));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + v));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + v));
  }
  ctx.putImageData(img, 0, 0);

  // Seamless wrapping draw helper.
  const wrapped = (x: number, y: number, reach: number, draw: (ox: number, oy: number) => void) => {
    for (const dx of [-size, 0, size]) {
      if (x + dx <= -reach || x + dx >= size + reach) continue;
      for (const dy of [-size, 0, size]) {
        if (y + dy <= -reach || y + dy >= size + reach) continue;
        draw(x + dx, y + dy);
      }
    }
  };

  // Cotton fibres.
  const fibres = dark
    ? [
        [255, 245, 225, 0.025, 0.06],
        [150, 140, 165, 0.03, 0.07],
        [100, 160, 145, 0.02, 0.05],
      ]
    : [
        [89, 69, 46, 0.05, 0.14],
        [255, 255, 255, 0.16, 0.3],
        [76, 97, 153, 0.05, 0.11],
        [153, 76, 71, 0.04, 0.09],
      ];

  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const length = 5 + rand() * 18;
    const angle = rand() * Math.PI * 2;
    const bend = (rand() - 0.5) * 1.6;
    const f = fibres[Math.floor(rand() * fibres.length)];
    const alpha = f[3] + rand() * (f[4] - f[3]);
    const lw = 0.45 + rand() * 0.9;
    wrapped(x, y, length, (ox, oy) => {
      ctx.strokeStyle = `rgba(${f[0]}, ${f[1]}, ${f[2]}, ${alpha})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(
        ox + Math.cos(angle + bend) * (length * 0.5),
        oy + Math.sin(angle + bend) * (length * 0.5),
        ox + Math.cos(angle) * length,
        oy + Math.sin(angle) * length,
      );
      ctx.stroke();
    });
  }

  // Dark specks and pale cotton inclusions.
  for (let i = 0; i < 150; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const isDark = rand() < 0.78;
    const r = isDark ? 0.6 + rand() * 1.3 : 1 + rand() * 2;
    const alpha = dark ? 0.08 + rand() * 0.15 : isDark ? 0.18 + rand() * 0.38 : 0.2 + rand() * 0.32;
    const squash = 0.55 + rand() * 0.45;
    wrapped(x, y, r * 2, (ox, oy) => {
      ctx.fillStyle = isDark
        ? `rgba(${dark ? '0,0,0' : '51,41,31'}, ${alpha})`
        : `rgba(255, 252, 244, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(ox, oy, r, r * squash, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const url = canvas.toDataURL('image/png');
  cache.set(tone, url);
  return url;
}
