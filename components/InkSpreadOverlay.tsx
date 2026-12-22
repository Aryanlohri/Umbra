'use client';

import React, { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

export interface InkSpreadEvent {
  id: number;
  x: number;
  y: number;
  targetDark: boolean;
}

type DocumentWithVT = Document & {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

/**
 * Generates an organic multi-lobed SVG blob polygon string centered at (ox, oy)
 * with harmonic wobbles and radius R so the ink edge looks genuinely liquid.
 */
function buildOrganicClipPolygon(ox: number, oy: number, radius: number, phase1: number, phase2: number): string {
  const steps = 64;
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const harmonic =
      Math.sin(theta * 3 + phase1) * 0.085 +
      Math.cos(theta * 5 - phase2) * 0.055 +
      Math.sin(theta * 9 + phase1 * 1.4) * 0.032 +
      Math.cos(theta * 13 - phase2 * 1.2) * 0.02;
    const r = Math.max(0, radius * (1 + harmonic));
    pts.push(`${(ox + Math.cos(theta) * r).toFixed(1)}px ${(oy + Math.sin(theta) * r).toFixed(1)}px`);
  }
  return `polygon(${pts.join(', ')})`;
}

/**
 * Triggers a true DOM-inside-the-ink-blot transition using View Transitions API
 * when available: every letter, diagram, and brass screw transforms right at the
 * advancing organic wet ink edge! Falls back seamlessly to the Canvas wash.
 */
export function runNativeInkViewTransition(
  event: InkSpreadEvent,
  applyTheme: (targetDark: boolean) => void,
): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    applyTheme(event.targetDark);
    return true;
  }

  const doc = document as DocumentWithVT;
  if (typeof doc.startViewTransition !== 'function') return false;

  try {
    const ox = event.x;
    const oy = event.y;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const maxR = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)) * 1.28;
    const seed = (event.id * 2654435761) >>> 0;
    const phase1 = (seed % 628) / 100;
    const phase2 = ((seed >>> 5) % 628) / 100;

    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        applyTheme(event.targetDark);
      });
    });

    void transition.ready
      .then(() => {
        const frames: Keyframe[] = [];
        const samples = 14;
        for (let i = 0; i <= samples; i++) {
          const t = i / samples;
          const eased = 1 - Math.pow(1 - t, 2.8);
          const r = i === 0 ? 4 : eased * maxR;
          frames.push({
            clipPath: buildOrganicClipPolygon(ox, oy, r, phase1 + t * 1.8, phase2 - t * 1.2),
            offset: t,
          });
        }
        document.documentElement.animate(frames, {
          duration: 780,
          easing: 'linear',
          pseudoElement: '::view-transition-new(root)',
          fill: 'forwards',
        });
      })
      .catch(() => {
        // Ignore cancelled transitions safely.
      });

    return true;
  } catch {
    return false;
  }
}

/**
 * Companion Canvas wet-rim & satellite droplet sheen overlay.
 * When `rimOnly` is true (native View Transition active), it paints ONLY the
 * feathered capillary bleed rim and trailing droplets right along the live DOM
 * cut edge — no opaque fill hiding the real page transformation!
 */
export function InkSpreadOverlay({
  event,
  rimOnly = false,
  onSwapTheme,
  onComplete,
}: {
  event: InkSpreadEvent | null;
  rimOnly?: boolean;
  onSwapTheme: (targetDark: boolean) => void;
  onComplete: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onSwapRef = useRef(onSwapTheme);
  const onCompleteRef = useRef(onComplete);
  onSwapRef.current = onSwapTheme;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!event) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      if (!rimOnly) onSwapRef.current(event.targetDark);
      onCompleteRef.current();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      if (!rimOnly) onSwapRef.current(event.targetDark);
      onCompleteRef.current();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (!rimOnly) onSwapRef.current(event.targetDark);
      onCompleteRef.current();
      return;
    }

    const ox = event.x;
    const oy = event.y;
    const maxDist = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) * 1.28;
    const seed = (event.id * 2654435761) >>> 0;
    const phase1 = (seed % 628) / 100;
    const phase2 = ((seed >>> 5) % 628) / 100;

    const droplets = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + Math.sin(i * 3.1 + phase1) * 0.24;
      return { angle: a, distMult: 1.02 + ((i * 37) % 10) * 0.014, size: 7 + ((i * 19) % 18) };
    });

    const coreColor = event.targetDark ? '#141217' : '#f1ebe0';
    const bleedRgb = event.targetDark ? '26, 22, 34' : '220, 206, 180';
    const rimRgb = event.targetDark ? '212, 180, 115' : '255, 248, 232';

    const spreadDuration = rimOnly ? 780 : 620;
    const absorbDuration = rimOnly ? 160 : 400;
    const totalDuration = spreadDuration + absorbDuration;
    const startTime = performance.now();
    let swapped = rimOnly;
    let rafId = 0;

    const traceBlot = (radius: number, wobbleScale: number, timeFactor: number) => {
      const steps = 96;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const harmonic =
          Math.sin(theta * 3 + phase1 + timeFactor) * 0.085 +
          Math.cos(theta * 5 - phase2 - timeFactor * 0.7) * 0.055 +
          Math.sin(theta * 9 + phase1 * 1.4) * 0.032 +
          Math.cos(theta * 13 - phase2 * 1.2) * 0.02;
        const r = Math.max(1, radius * (1 + harmonic * wobbleScale));
        const px = ox + Math.cos(theta) * r;
        const py = oy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const frame = (now: number) => {
      const elapsed = now - startTime;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (elapsed <= spreadDuration) {
        const p = Math.min(1, elapsed / spreadDuration);
        const eased = 1 - Math.pow(1 - p, 2.8);
        const radius = Math.max(5, eased * maxDist);
        const timeFactor = p * 1.8;

        if (rimOnly) {
          // Only stroke the feathered capillary ink rim & wet metallic meniscus over the live View Transition!
          ctx.save();
          traceBlot(radius, 1.0, timeFactor);
          ctx.strokeStyle = `rgba(${bleedRgb}, ${(1 - p * 0.5) * 0.55})`;
          ctx.lineWidth = 24 * (1 - p * 0.45);
          ctx.filter = 'blur(8px)';
          ctx.stroke();
          ctx.restore();

          ctx.save();
          traceBlot(radius * 0.996, 1.0, timeFactor);
          ctx.strokeStyle = `rgba(${rimRgb}, ${(1 - p) * 0.55})`;
          ctx.lineWidth = 3 + (1 - p) * 3;
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.fillStyle = event.targetDark ? 'rgba(20,18,23,0.72)' : 'rgba(241,235,224,0.72)';
          for (const d of droplets) {
            const dr = radius * d.distMult;
            const dx = ox + Math.cos(d.angle) * dr;
            const dy = oy + Math.sin(d.angle) * dr;
            ctx.beginPath();
            ctx.ellipse(dx, dy, d.size * (0.4 + p * 0.5), d.size * (0.3 + p * 0.4), d.angle, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else {
          // Full fallback wash for browsers without startViewTransition
          ctx.save();
          traceBlot(radius * 1.07 + 16, 1.24, timeFactor);
          ctx.fillStyle = `rgba(${bleedRgb}, ${0.35 * (1 - p * 0.2)})`;
          ctx.filter = 'blur(12px)';
          ctx.fill();
          ctx.restore();

          ctx.save();
          traceBlot(radius, 1.0, timeFactor);
          ctx.fillStyle = coreColor;
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.fillStyle = coreColor;
          for (const d of droplets) {
            const dr = radius * d.distMult;
            ctx.beginPath();
            ctx.ellipse(
              ox + Math.cos(d.angle) * dr,
              oy + Math.sin(d.angle) * dr,
              d.size * (0.5 + p * 0.9),
              d.size * (0.4 + p * 0.7),
              d.angle,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
          ctx.restore();

          ctx.save();
          traceBlot(radius * 0.985, 0.98, timeFactor);
          ctx.strokeStyle = `rgba(${rimRgb}, ${(1 - p) * 0.35})`;
          ctx.lineWidth = 3 + (1 - p) * 4;
          ctx.stroke();
          ctx.restore();
        }
      } else if (!rimOnly) {
        if (!swapped) {
          swapped = true;
          onSwapRef.current(event.targetDark);
        }
        const a = Math.min(1, (elapsed - spreadDuration) / absorbDuration);
        ctx.fillStyle = coreColor;
        ctx.globalAlpha = 1 - (-(Math.cos(Math.PI * a) - 1) / 2);
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
      }

      if (elapsed < totalDuration) {
        rafId = requestAnimationFrame(frame);
      } else {
        if (!swapped) onSwapRef.current(event.targetDark);
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [event, rimOnly]);

  if (!event) return null;

  return (
    <canvas
      ref={canvasRef}
      className="no-print"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        pointerEvents: 'none',
      }}
    />
  );
}
