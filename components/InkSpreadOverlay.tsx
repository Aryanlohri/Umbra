'use client';

import React, { useEffect, useRef } from 'react';

export interface InkSpreadEvent {
  id: number;
  x: number;
  y: number;
  targetDark: boolean;
}

/**
 * Full-viewport organic ink-bleed transition overlay.
 * Expands a multi-lobed liquid ink blot with capillary bleed halo, satellite droplets,
 * and subtle wet rim sheen from the exact click coordinates of the Eclipse button,
 * swaps the real theme at full coverage, then softly absorbs into the paper grain.
 */
export function InkSpreadOverlay({
  event,
  onSwapTheme,
  onComplete,
}: {
  event: InkSpreadEvent | null;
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
      onSwapRef.current(event.targetDark);
      onCompleteRef.current();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      onSwapRef.current(event.targetDark);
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
      onSwapRef.current(event.targetDark);
      onCompleteRef.current();
      return;
    }

    const ox = event.x;
    const oy = event.y;
    const maxDist = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) * 1.24;

    // Seeded harmonic lobes & satellite ink droplets so the edge looks genuinely organic.
    const seed = (event.id * 2654435761) >>> 0;
    const phase1 = (seed % 628) / 100;
    const phase2 = ((seed >>> 5) % 628) / 100;
    const droplets = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + Math.sin(i * 3.1 + phase1) * 0.25;
      const distMult = 1.03 + ((i * 37) % 10) * 0.014;
      const size = 10 + ((i * 19) % 24);
      return { angle: a, distMult, size };
    });

    const coreColor = event.targetDark ? '#141217' : '#f1ebe0';
    const bleedRgb = event.targetDark ? '34, 28, 48' : '214, 198, 170';
    const rimRgb = event.targetDark ? '138, 114, 78' : '255, 248, 232';

    const spreadDuration = 620;
    const absorbDuration = 420;
    const totalDuration = spreadDuration + absorbDuration;
    const startTime = performance.now();
    let swapped = false;
    let rafId = 0;

    const traceBlot = (radius: number, wobbleScale: number, timeFactor: number) => {
      const steps = 96;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const harmonic =
          Math.sin(theta * 3 + phase1 + timeFactor) * 0.08 +
          Math.cos(theta * 5 - phase2 - timeFactor * 0.7) * 0.055 +
          Math.sin(theta * 9 + phase1 * 1.7) * 0.035 +
          Math.cos(theta * 14 - phase2 * 1.3) * 0.022;
        const r = Math.max(1, radius * (1 + harmonic * wobbleScale));
        const px = ox + Math.cos(theta) * r;
        const py = oy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 3.2);
    const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (elapsed <= spreadDuration) {
        const p = Math.min(1, elapsed / spreadDuration);
        const eased = easeOutQuart(p);
        const radius = Math.max(6, eased * maxDist);
        const timeFactor = p * 2.2;

        // 1. Soft capillary bleed soaking outward into cotton fibres
        ctx.save();
        traceBlot(radius * 1.07 + 16, 1.28, timeFactor);
        ctx.fillStyle = `rgba(${bleedRgb}, ${0.34 * (1 - p * 0.2)})`;
        ctx.filter = 'blur(12px)';
        ctx.fill();
        ctx.restore();

        // 2. Main dense ink body
        ctx.save();
        traceBlot(radius, 1.0, timeFactor);
        ctx.fillStyle = coreColor;
        ctx.fill();
        ctx.restore();

        // 3. Satellite tendrils / droplets leaping slightly ahead of the front
        ctx.save();
        ctx.fillStyle = coreColor;
        for (const d of droplets) {
          const dr = radius * d.distMult;
          const dx = ox + Math.cos(d.angle) * dr;
          const dy = oy + Math.sin(d.angle) * dr;
          ctx.beginPath();
          ctx.ellipse(
            dx,
            dy,
            d.size * (0.45 + p * 0.9),
            d.size * (0.38 + p * 0.7),
            d.angle,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();

        // 4. Wet meniscus glint along the advancing rim
        ctx.save();
        traceBlot(radius * 0.985, 0.98, timeFactor);
        ctx.strokeStyle = `rgba(${rimRgb}, ${(1 - p) * 0.38})`;
        ctx.lineWidth = 3 + (1 - p) * 4.5;
        ctx.stroke();
        ctx.restore();

        // 5. Delicate concentric drop-impact meniscus ring at the origin point
        if (p < 0.44) {
          const rp = p / 0.44;
          const easeRing = 1 - Math.pow(1 - rp, 2.4);
          ctx.save();
          ctx.beginPath();
          ctx.arc(ox, oy, 10 + easeRing * 74, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${rimRgb}, ${(1 - rp) * 0.32})`;
          ctx.lineWidth = 2.2 - rp * 1.4;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        if (!swapped) {
          swapped = true;
          onSwapRef.current(event.targetDark);
        }
        const a = Math.min(1, (elapsed - spreadDuration) / absorbDuration);
        const fade = 1 - easeInOutSine(a);
        ctx.fillStyle = coreColor;
        ctx.globalAlpha = fade;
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
  }, [event]);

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
