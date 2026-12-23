'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  DeskMat,
  Fastener,
  PaperRuling,
  PaperTone,
  getPaper,
} from '@/lib/types';
import { getPaperTextureUrl } from '@/lib/paper';
import { IconEclipse } from './Icons';

/* ───────── Desk Mat Backdrop ───────── */

export function DeskBackdrop({
  mat,
  darkMode,
  windowShadow,
  settling = false,
  children,
}: {
  mat: DeskMat;
  darkMode: boolean;
  windowShadow: boolean;
  settling?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || rafRef.current !== null) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const x = e.clientX;
    const y = e.clientY;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`desk-surface desk-${mat} ${settling ? 'ink-settle' : ''}`}
    >
      {windowShadow && <div className={`window-shadow ${darkMode ? 'night' : ''}`} aria-hidden="true" />}
      {children}
    </div>
  );
}

/* ───────── Cotton Paper Sheet Surface ───────── */

export function PaperSurface({
  tone,
  darkMode = false,
  ruling = 'blank',
  children,
  className = '',
  style,
}: {
  tone: PaperTone;
  darkMode?: boolean;
  ruling?: PaperRuling;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const effectiveTone: PaperTone = darkMode ? 'obsidian' : tone;
  const [textureUrl, setTextureUrl] = useState('');
  const paper = getPaper(effectiveTone);

  useEffect(() => {
    setTextureUrl(getPaperTextureUrl(effectiveTone));
  }, [effectiveTone]);

  const rulingClass =
    ruling === 'blank' ? '' : `ruling-${ruling} ${paper.dark ? 'dark' : ''}`;

  return (
    <div
      className={`${rulingClass} ${className}`}
      style={{
        backgroundColor: paper.bg,
        backgroundImage: textureUrl ? `url(${textureUrl})` : undefined,
        backgroundRepeat: 'repeat',
        backgroundSize: '256px 256px',
        ...style,
      }}
    >
      <div className="paper-vignette" />
      {effectiveTone === 'airmail' && <div className="airmail-border" />}
      {children}
    </div>
  );
}

/* ───────── Corner Fastener (Umbra's signature prop, replacing flowers/postmark) ───────── */

export function FastenerMark({ fastener, dark = false }: { fastener: Fastener; dark?: boolean }) {
  if (fastener === 'none') return null;

  if (fastener === 'holes') {
    return (
      <div className="punched-holes no-print" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    );
  }

  if (fastener === 'paperclip') {
    return (
      <svg
        className="no-print"
        width="28"
        height="62"
        viewBox="0 0 28 62"
        style={{
          position: 'absolute',
          top: -16,
          left: 34,
          zIndex: 12,
          filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.34))',
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      >
        <path
          d="M9 12 v36 a6 6 0 0 0 12 0 V14 a9 9 0 0 0 -18 0 v32"
          fill="none"
          stroke={dark ? '#d4b473' : '#b59352'}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M9.6 12 v36 a5.4 5.4 0 0 0 10.8 0"
          fill="none"
          stroke="rgba(255,244,214,0.55)"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (fastener === 'binderClip') {
    return (
      <div
        className="no-print"
        style={{
          position: 'absolute',
          top: -14,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      >
        <div
          style={{
            width: 30,
            height: 16,
            border: '2px solid #9ea4ac',
            borderBottom: 'none',
            borderRadius: '14px 14px 0 0',
            marginBottom: -3,
          }}
        />
        <div
          style={{
            width: 48,
            height: 22,
            borderRadius: '2px 2px 3px 3px',
            background: 'linear-gradient(180deg, #32343a 0%, #191a1d 100%)',
            boxShadow: '0 4px 10px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.18)',
          }}
        />
      </div>
    );
  }

  if (fastener === 'tape') {
    return (
      <div
        className="no-print"
        style={{
          position: 'absolute',
          top: -11,
          right: 42,
          width: 78,
          height: 24,
          transform: 'rotate(7deg)',
          background: dark ? 'rgba(212,180,115,0.28)' : 'rgba(229,212,175,0.68)',
          borderLeft: '1px dashed rgba(0,0,0,0.14)',
          borderRight: '1px dashed rgba(0,0,0,0.14)',
          boxShadow: '0 2px 5px rgba(0,0,0,0.15)',
          zIndex: 12,
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      />
    );
  }

  // Wax eclipse seal (crescent embossed mark)
  return (
    <svg
      className="no-print"
      width="56"
      height="56"
      viewBox="0 0 64 64"
      style={{
        position: 'absolute',
        top: 22,
        right: 26,
        zIndex: 9,
        filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.34))',
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="eclipse-wax" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor={dark ? '#d96f54' : '#b84a32'} />
          <stop offset="100%" stopColor={dark ? '#692116' : '#732516'} />
        </radialGradient>
      </defs>
      <path
        d="M32 3 C40 2, 47 7, 53 12 C59 18, 62 26, 61 35 C61 44, 55 52, 47 57 C39 62, 29 63, 21 59 C12 56, 6 48, 4 39 C2 30, 5 20, 11 13 C17 6, 24 4, 32 3 Z"
        fill="url(#eclipse-wax)"
      />
      <circle cx="32" cy="32" r="19" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />
      <path d="M34 19a13 13 0 1 0 9 22 10 10 0 1 1-9-22z" fill="rgba(40,12,8,0.52)" />
    </svg>
  );
}

/* ───────── Left Vertical Brass Margin Ruler (replaces notype's horizontal chrome rail) ───────── */

export function VerticalMarginRuler({
  progress,
  dark = false,
  pageNum = 1,
}: {
  progress: number;
  dark?: boolean;
  pageNum?: number;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const ticks = Array.from({ length: 21 }, (_, i) => i);
  const stroke = dark ? 'rgba(212,180,115,0.42)' : 'rgba(138,108,52,0.55)';

  return (
    <div
      className="no-print"
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 14,
        top: 64,
        bottom: 52,
        width: 22,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        pointerEvents: 'none',
        zIndex: 6,
      }}
    >
      {ticks.map((i) => (
        <div
          key={i}
          style={{
            width: i % 5 === 0 ? 11 : i % 2 === 0 ? 6 : 4,
            height: 1,
            background: stroke,
            opacity: i % 5 === 0 ? 0.9 : 0.45,
          }}
        />
      ))}

      {/* Live terracotta position marker sliding down the brass scale */}
      <div
        style={{
          position: 'absolute',
          left: -4,
          top: `${clamped * 100}%`,
          transform: 'translateY(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          transition: 'top 0.16s ease-out',
        }}
      >
        <div
          key={pageNum}
          className="folio-pulse"
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: dark ? '#e0765a' : '#b84a32',
            boxShadow: dark ? '0 0 8px rgba(224,118,90,0.75)' : '0 0 4px rgba(184,74,50,0.45)',
          }}
        />
        <span
          className="font-ui"
          style={{
            fontSize: 8.5,
            color: dark ? '#d4b473' : '#7b5f2c',
            opacity: 0.72,
          }}
        >
          {pageNum}
        </span>
      </div>
    </div>
  );
}

/* ───────── Folio Stamp Header ───────── */

export function FolioStamp({
  date,
  folioNo,
  dark = false,
}: {
  date: string;
  folioNo: number;
  dark?: boolean;
}) {
  const d = new Date(date);
  const formatted = d
    .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })
    .replace(/\//g, '.');
  return (
    <div
      className="font-ui"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 10,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        color: dark ? 'rgba(212,180,115,0.68)' : 'rgba(92,74,44,0.68)',
        userSelect: 'none',
      }}
    >
      <span>NO. {String(folioNo).padStart(2, '0')}</span>
      <span style={{ opacity: 0.45 }}>·</span>
      <span>{formatted}</span>
    </div>
  );
}

/* ───────── Spinning Twin Ribbon Spools (analog listening indicator) ───────── */

export function RibbonSpools({ active, audioLevel = 0 }: { active: boolean; audioLevel?: number }) {
  const scale = active ? 1 + Math.min(0.18, audioLevel * 0.25) : 1;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        transform: `scale(${scale})`,
        transition: 'transform 0.1s ease-out',
      }}
      aria-hidden="true"
    >
      {[0, 1].map((idx) => (
        <svg
          key={idx}
          width="15"
          height="15"
          viewBox="0 0 20 20"
          className={active ? 'spool-spinning' : undefined}
          style={{ animationDuration: active ? `${Math.max(0.7, 1.8 - audioLevel * 1.1)}s` : undefined }}
        >
          <circle cx="10" cy="10" r="8" fill="none" stroke={active ? '#e0765a' : '#b59352'} strokeWidth="1.8" />
          <circle cx="10" cy="10" r="2.2" fill={active ? '#e0765a' : '#b59352'} />
          <path d="M10 3v3M10 14v3M3 10h3M14 10h3" stroke={active ? '#e0765a' : '#b59352'} strokeWidth="1.4" />
        </svg>
      ))}
    </div>
  );
}

/* ───────── Eclipse Ink-Spread Dark Mode Toggle Button ───────── */

export function EclipseButton({
  darkMode,
  onTrigger,
  compact = false,
  onLightPaper = false,
}: {
  darkMode: boolean;
  onTrigger: (x: number, y: number) => void;
  compact?: boolean;
  onLightPaper?: boolean;
}) {
  const lightSurface = onLightPaper && !darkMode;
  return (
    <button
      type="button"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onTrigger(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }}
      title={darkMode ? 'Clear eclipse (Light paper)' : 'Drop ink (Dark eclipse mode)'}
      aria-label={darkMode ? 'Switch to light paper mode' : 'Switch to ink dark mode'}
      className="font-ui eclipse-btn"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: compact ? '5px 8px' : '5px 12px',
        borderRadius: 999,
        fontSize: 11,
        letterSpacing: '0.06em',
        background: darkMode
          ? 'rgba(212,180,115,0.16)'
          : lightSurface
            ? 'rgba(35,32,28,0.06)'
            : 'rgba(241,235,224,0.1)',
        color: darkMode ? '#ecd49c' : lightSurface ? '#23201c' : '#e6dfd1',
        border: `1px solid ${
          darkMode
            ? 'rgba(212,180,115,0.45)'
            : lightSurface
              ? 'rgba(35,32,28,0.22)'
              : 'rgba(241,235,224,0.22)'
        }`,
        transition: 'background 0.2s ease, border-color 0.2s ease, color 0.2s ease',
      }}
    >
      <IconEclipse size={14} dark={darkMode} />
      {!compact && <span>{darkMode ? 'Dawn' : 'Ink'}</span>}
    </button>
  );
}

/* ───────── Optional Focused Lamp Cone ───────── */

export function LampOverlay({
  apexX,
  apexY,
  warmth,
  intensity,
  beam,
}: {
  apexX: number;
  apexY: number;
  warmth: number;
  intensity: number;
  beam: number;
}) {
  const reach = 240 + beam * 320;
  const r = Math.round(235 + warmth * 20);
  const g = Math.round(215 - warmth * 12);
  const b = Math.round(165 - warmth * 45);
  const darkness = Math.min(0.76, 0.34 + intensity * 0.36);

  return (
    <div
      className="no-print"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 18,
        background: `radial-gradient(circle ${reach}px at ${apexX}px ${apexY}px, rgba(${r},${g},${b},0.16) 0%, rgba(12,10,12,0.1) 42%, rgba(8,7,9,${darkness}) 100%)`,
      }}
    />
  );
}
