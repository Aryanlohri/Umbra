'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RibbonInkMode } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { EclipseButton, FastenerMark, PaperSurface } from './PaperChrome';
import { InkSpreadEvent, InkSpreadOverlay } from './InkSpreadOverlay';
import { PlatenMechanism } from './PlatenMechanism';
import { IconArrowLeft, IconSparkle } from './Icons';

const EPITAPHS: string[] = [
  'This sheet slipped past the platen into the shadows.',
  'Even the finest drafts wander off the desk.',
  'No ink has struck this folio yet.',
  'The bell rang, the carriage returned — nothing was here.',
];

const STAMP_LABELS = ['UNFILED', 'MISPLACED', 'OFF PLATEN', 'NOT FOUND'] as const;

export function NotFoundDesk() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(true);
  const [ribbonMode, setRibbonMode] = useState<RibbonInkMode>('red');
  const [inkEvent, setInkEvent] = useState<InkSpreadEvent | null>(null);
  const [missingPath, setMissingPath] = useState('');
  const [lineIdx, setLineIdx] = useState(0);
  const [charPos, setCharPos] = useState(0);
  const [strikeTick, setStrikeTick] = useState(0);
  const [bellTick, setBellTick] = useState(0);
  const [feedBump, setFeedBump] = useState(false);
  const [stampIdx, setStampIdx] = useState(0);
  const [stampTick, setStampTick] = useState(0);

  const inkSeqRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const currentLine = EPITAPHS[lineIdx];
  const shownText = currentLine.slice(0, charPos);
  const cursorRatio = Math.max(0.1, Math.min(0.88, 0.12 + (charPos / Math.max(1, currentLine.length)) * 0.74));

  useEffect(() => {
    setMissingPath(window.location.pathname || '/');
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Gentle typewriter cadence for the active epitaph line (respects reduced motion)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setCharPos(currentLine.length);
      return;
    }
    if (charPos >= currentLine.length) {
      setBellTick((b) => b + 1);
      return;
    }
    const ch = currentLine[charPos];
    const delay = ch === '—' || ch === ',' ? 170 : ch === '.' ? 220 : 34 + (charPos % 3) * 14;
    const t = setTimeout(() => {
      setCharPos((c) => c + 1);
      if (ch !== ' ') setStrikeTick((s) => s + 1);
    }, delay);
    return () => clearTimeout(t);
  }, [charPos, currentLine]);

  const triggerInk = useCallback(
    (x: number, y: number) => {
      if (inkEvent) return;
      soundEngine.wake();
      soundEngine.play('ink');
      inkSeqRef.current += 1;
      setInkEvent({ id: inkSeqRef.current, x, y, targetDark: !darkMode });
    },
    [darkMode, inkEvent],
  );

  const toggleRibbon = useCallback(() => {
    soundEngine.wake();
    soundEngine.play('ribbon');
    setRibbonMode((m) => (m === 'red' ? 'black' : 'red'));
  }, []);

  const cycleLine = useCallback(() => {
    soundEngine.wake();
    soundEngine.play('feed');
    setFeedBump(true);
    setTimeout(() => setFeedBump(false), 180);
    setBellTick((b) => b + 1);
    setLineIdx((i) => (i + 1) % EPITAPHS.length);
    setCharPos(0);
  }, []);

  const hitStamp = useCallback(() => {
    soundEngine.wake();
    soundEngine.play('clip');
    setStampIdx((i) => (i + 1) % STAMP_LABELS.length);
    setStampTick((t) => t + 1);
    setStrikeTick((s) => s + 1);
  }, []);

  // Keyboard shortcuts matching Umbra's desk ergonomics
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        triggerInk(window.innerWidth * 0.5, window.innerHeight * 0.4);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        toggleRibbon();
        return;
      }
      if (e.key === 'Escape' || (e.key === 'Enter' && !(e.target instanceof HTMLAnchorElement) && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        router.push('/');
        return;
      }
      if (e.key === ' ' && !(e.target instanceof HTMLAnchorElement) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        cycleLine();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cycleLine, router, toggleRibbon, triggerInk]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rootRef.current;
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

  // True Dusk (smoked walnut & obsidian) ↔ Dawn (cotton linen & iron-gall) harmony
  const inkHex = darkMode ? '#ede4d3' : '#23201c';
  const textMain = darkMode ? '#f5efe3' : '#1f1c18';
  const textMuted = darkMode ? 'rgba(237,228,211,0.72)' : 'rgba(35,32,28,0.7)';
  const textFaint = darkMode ? 'rgba(237,228,211,0.48)' : 'rgba(35,32,28,0.5)';
  const accentBrass = darkMode ? '#d4b473' : '#8a6b32';
  const accentRed = darkMode ? '#e0765a' : '#b84a32';
  const activeInk = ribbonMode === 'red' ? accentRed : inkHex;
  const headerBg = darkMode ? 'rgba(20,16,14,0.78)' : 'rgba(241,235,224,0.84)';
  const truncatedPath = missingPath.length > 34 ? `${missingPath.slice(0, 32)}…` : missingPath;

  return (
    <div
      ref={rootRef}
      onPointerMove={handlePointerMove}
      className={`desk-surface ${darkMode ? 'desk-walnut' : ''}`}
      style={{
        backgroundColor: darkMode ? '#201a16' : '#f1ebe0',
        backgroundImage: darkMode
          ? undefined
          : 'radial-gradient(ellipse at 50% 10%, rgba(255,251,242,0.85) 0%, rgba(235,227,212,0.56) 58%, rgba(217,206,186,0.52) 100%)',
        color: textMain,
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      {/* Diagonal breathing window-blind shadow */}
      <div
        aria-hidden="true"
        className={`window-shadow window-shadow-breathe ${darkMode ? 'night' : ''}`}
        style={{ opacity: darkMode ? 0.92 : 0.34 }}
      />

      {/* Whisper-quiet astrolabe / compass drafting watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="nf-orbit"
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          width: 'min(920px, 130vw)',
          height: 'min(920px, 130vw)',
          marginLeft: 'calc(min(920px, 130vw) / -2)',
          marginTop: 'calc(min(920px, 130vw) / -2)',
          pointerEvents: 'none',
          zIndex: 1,
          opacity: darkMode ? 0.065 : 0.08,
        }}
      >
        <circle cx="300" cy="300" r="276" fill="none" stroke={accentBrass} strokeWidth="0.9" strokeDasharray="3 9" />
        <circle cx="300" cy="300" r="214" fill="none" stroke={accentBrass} strokeWidth="0.7" />
        <line x1="300" y1="8" x2="300" y2="592" stroke={accentBrass} strokeWidth="0.6" strokeDasharray="2 12" />
        <line x1="8" y1="300" x2="592" y2="300" stroke={accentBrass} strokeWidth="0.6" strokeDasharray="2 12" />
        <circle cx="300" cy="24" r="3" fill={accentBrass} />
        <circle cx="576" cy="300" r="2.2" fill={accentBrass} />
      </svg>

      {/* Razor-clean frosted top bar */}
      <header
        className="no-print studio-header"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 58,
          zIndex: 25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 clamp(14px, 3vw, 28px)',
          background: headerBg,
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderBottom: `1px solid ${darkMode ? 'rgba(212,180,115,0.14)' : 'rgba(35,32,28,0.1)'}`,
        }}
      >
        <Link
          href="/"
          className="tactile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            color: textMain,
            textDecoration: 'none',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ color: accentBrass }}>
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
            <path d="M14.5 5.2a7 7 0 1 0 4.3 10.6 6 6 0 0 1-4.3-10.6z" fill="currentColor" />
          </svg>
          <span className="font-brand" style={{ fontSize: 22, fontStyle: 'italic', letterSpacing: '-0.02em' }}>
            umbra
          </span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link
            href="/"
            className="font-ui tactile hide-xs"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              color: textMuted,
              textDecoration: 'none',
              padding: '5px 8px',
            }}
          >
            <IconArrowLeft size={13} /> Tray
          </Link>
          <EclipseButton darkMode={darkMode} onTrigger={triggerInk} onLightPaper={!darkMode} />
        </div>
      </header>

      {/* Scrollable centered stage */}
      <div
        className="paper-scroll"
        style={{
          position: 'relative',
          zIndex: 6,
          height: '100dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
          paddingTop: 'clamp(78px, 10vh, 104px)',
          paddingBottom: 'calc(40px + env(safe-area-inset-bottom, 0px))',
          paddingLeft: 16,
          paddingRight: 16,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <main
          className="nf-sheet-enter"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 660,
            margin: 'auto 0',
          }}
        >
          {/* Main Cotton Paper Folio + Brass Platen */}
          <div style={{ position: 'relative' }}>
            {/* Tilted backing sheet peeking strictly behind the cotton sheet (never behind CTAs) */}
            <div
              aria-hidden="true"
              className="nf-backing-sheet"
              style={{
                position: 'absolute',
                inset: '6px -6px 38px 6px',
                borderRadius: 3,
                background: darkMode ? '#18141a' : '#e6dfd0',
                border: `1px solid ${darkMode ? 'rgba(212,180,115,0.14)' : 'rgba(35,32,28,0.1)'}`,
                transform: 'rotate(-2.4deg)',
                boxShadow: darkMode
                  ? '0 26px 60px rgba(0,0,0,0.62)'
                  : '0 20px 44px rgba(35,32,28,0.16)',
                pointerEvents: 'none',
                zIndex: 0,
              }}
            >
              {/* Subtle corner wax seal peeking cleanly off the right edge of the backing sheet */}
              <div
                style={{
                  position: 'absolute',
                  right: -13,
                  top: 34,
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle at 35% 32%, #d46247 0%, #9c3822 72%, #6d2314 100%)',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.4), inset 0 1px 2px rgba(255,210,190,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14.5 5.2a7 7 0 1 0 4.3 10.6 6 6 0 0 1-4.3-10.6z" fill="rgba(255,232,216,0.88)" />
                </svg>
              </div>
            </div>

            <div style={{ position: 'relative', zIndex: 1 }}>
            <PaperSurface
              tone="cream"
              darkMode={darkMode}
              ruling="ruled"
              className={`drafting-sheet ${darkMode ? 'dark-sheet' : ''} ${feedBump ? 'typing-lift' : ''}`}
              style={{
                borderRadius: '4px 4px 0 0',
                overflow: 'visible',
              }}
            >
              <FastenerMark fastener="paperclip" dark={darkMode} />

              <div className="nf-sheet-pad" style={{ position: 'relative', zIndex: 2, padding: '38px 46px 46px' }}>
                {/* Folio meta header row */}
                <div
                  className="nf-meta-row"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    paddingLeft: 42,
                    marginBottom: 24,
                    borderBottom: `1px solid ${darkMode ? 'rgba(212,180,115,0.16)' : 'rgba(35,32,28,0.1)'}`,
                    paddingBottom: 12,
                  }}
                >
                  <div
                    className="font-ui"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 10,
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: darkMode ? 'rgba(212,180,115,0.78)' : 'rgba(92,74,44,0.78)',
                    }}
                  >
                    <span>NO. 404</span>
                    <span style={{ opacity: 0.45 }}>·</span>
                    <span>FOLIO MISSING</span>
                  </div>

                  <button
                    type="button"
                    onClick={toggleRibbon}
                    className="font-ui tactile"
                    title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: 9.5,
                      letterSpacing: '0.16em',
                      textTransform: 'uppercase',
                      color: ribbonMode === 'red' ? accentRed : inkHex,
                      opacity: 0.82,
                    }}
                  >
                    {ribbonMode === 'red' ? '● Red ribbon' : '● Black ribbon'}
                  </button>
                </div>

                {/* Stamped route slip */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 6,
                    minHeight: 28,
                  }}
                >
                  <span
                    className="font-ui"
                    style={{
                      fontSize: 10.5,
                      letterSpacing: '0.1em',
                      color: textFaint,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={missingPath || undefined}
                  >
                    {truncatedPath ? `PATH  ${truncatedPath}` : 'PATH  —'}
                  </span>

                  {/* Interactive terracotta rubber stamp */}
                  <button
                    key={stampTick}
                    type="button"
                    onClick={hitStamp}
                    className={`font-ui tactile ${stampTick > 0 ? 'nf-stamp-hit' : ''}`}
                    title="Click to re-stamp this sheet"
                    style={{
                      transform: 'rotate(-8deg)',
                      background: 'transparent',
                      border: `1.5px solid ${accentRed}`,
                      boxShadow: `inset 0 0 0 2px transparent, 0 0 0 2px ${darkMode ? '#161419' : '#f1ebe0'}, 0 0 0 3px ${accentRed}55`,
                      color: accentRed,
                      fontSize: 9.5,
                      fontWeight: 600,
                      letterSpacing: '0.2em',
                      padding: '4px 9px',
                      borderRadius: 3,
                      opacity: 0.88,
                      flexShrink: 0,
                    }}
                  >
                    {STAMP_LABELS[stampIdx]}
                  </button>
                </div>

                {/* Centerpiece: Oversized editorial 4 [Eclipse 0] 4 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 'clamp(6px, 2vw, 18px)',
                    margin: '14px 0 18px',
                    userSelect: 'none',
                  }}
                >
                  <h1
                    className="font-brand"
                    aria-label="404 — Sheet Not Found"
                    style={{
                      margin: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 'clamp(6px, 1.8vw, 16px)',
                      fontSize: 'clamp(76px, 15vw, 134px)',
                      fontWeight: 400,
                      fontStyle: 'italic',
                      lineHeight: 0.92,
                      letterSpacing: '-0.04em',
                      color: inkHex,
                      textShadow: darkMode
                        ? '0 6px 26px rgba(0,0,0,0.48)'
                        : '0 1px 0 rgba(255,255,255,0.65)',
                    }}
                  >
                    <span>4</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        triggerInk(rect.left + rect.width / 2, rect.top + rect.height / 2);
                      }}
                      aria-label={darkMode ? 'Drop daylight wash across page' : 'Drop obsidian ink across page'}
                      title={darkMode ? 'Click the eclipse to clear into Dawn' : 'Click the eclipse to drop obsidian Ink'}
                      className="tactile"
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 'clamp(68px, 13vw, 118px)',
                        height: 'clamp(68px, 13vw, 118px)',
                        borderRadius: '50%',
                        position: 'relative',
                      }}
                    >
                      <svg
                        viewBox="0 0 120 120"
                        width="100%"
                        height="100%"
                        style={{ overflow: 'visible' }}
                        aria-hidden="true"
                      >
                        <defs>
                          <radialGradient id="nfCorona" cx="50%" cy="50%" r="50%">
                            <stop offset="52%" stopColor="#d4b473" stopOpacity={darkMode ? 0.58 : 0.42} />
                            <stop offset="76%" stopColor="#b84a32" stopOpacity={darkMode ? 0.16 : 0.12} />
                            <stop offset="100%" stopColor="#d4b473" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        {/* Warm atmospheric corona */}
                        <circle cx="60" cy="60" r="58" fill="url(#nfCorona)" />
                        {/* Hairline brass orbit tick ring */}
                        <circle
                          cx="60"
                          cy="60"
                          r="48"
                          fill="none"
                          stroke={accentBrass}
                          strokeOpacity="0.45"
                          strokeWidth="0.9"
                          strokeDasharray="2 5"
                          className="nf-orbit"
                        />
                        {/* Pen-drawn golden ring */}
                        <circle
                          cx="60"
                          cy="60"
                          r="38"
                          fill="none"
                          stroke={darkMode ? '#f0d598' : '#b59352'}
                          strokeWidth="2.2"
                          pathLength={1}
                          strokeDasharray="1"
                          style={{ animation: 'pen-draw 0.9s cubic-bezier(0.19, 1, 0.22, 1) backwards' }}
                        />
                        {/* Occluding umbra shadow disc creating crisp crescent */}
                        <circle cx="60" cy="60" r="35.5" fill={darkMode ? '#141117' : '#23201c'} />
                        <circle cx="66" cy="57" r="30.5" fill={darkMode ? '#161419' : '#f1ebe0'} />
                        {/* Diamond ring flare on upper-left rim */}
                        <circle cx="31" cy="36" r="2.2" fill={darkMode ? '#fff1cc' : '#8a6b32'} />
                        <path
                          d="M31 28v16M23 36h16"
                          stroke={darkMode ? '#fff1cc' : '#b59352'}
                          strokeOpacity="0.7"
                          strokeWidth="0.9"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                    <span>4</span>
                  </h1>
                </div>

                {/* Editorial subtitle */}
                <p
                  className="font-brand"
                  style={{
                    margin: '0 auto 18px',
                    textAlign: 'center',
                    fontSize: 'clamp(19px, 3vw, 24px)',
                    fontWeight: 400,
                    fontStyle: 'italic',
                    color: textMain,
                    letterSpacing: '-0.01em',
                  }}
                >
                  A misplaced folio in the shadows.
                </p>

                {/* Live self-typing Courier Prime epitaph */}
                <button
                  type="button"
                  onClick={cycleLine}
                  title="Click to roll in another line"
                  className="font-type tactile"
                  style={{
                    display: 'block',
                    width: '100%',
                    maxWidth: 460,
                    minHeight: 52,
                    margin: '0 auto',
                    background: 'none',
                    border: 'none',
                    borderTop: `1px dashed ${darkMode ? 'rgba(212,180,115,0.22)' : 'rgba(35,32,28,0.16)'}`,
                    borderBottom: `1px dashed ${darkMode ? 'rgba(212,180,115,0.22)' : 'rgba(35,32,28,0.16)'}`,
                    padding: '14px 12px',
                    textAlign: 'center',
                    fontSize: 'clamp(13.5px, 2vw, 15.5px)',
                    lineHeight: 1.55,
                    color: activeInk,
                    transition: 'color 0.25s ease',
                  }}
                >
                  <span>{shownText}</span>
                  <span
                    className="cursor-nib"
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: 2,
                      height: '1em',
                      marginLeft: 3,
                      verticalAlign: '-2px',
                      background: accentRed,
                    }}
                  />
                </button>

                {/* Subtle embossed Umbra watermark */}
                <div
                  style={{
                    marginTop: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                >
                  <span className={`font-brand embossed-mark ${darkMode ? 'dark' : ''}`} style={{ fontSize: 13, fontStyle: 'italic' }}>
                    umbra · archive
                  </span>
                </div>
              </div>

              {/* Margin note scribbled on the right edge (inline on narrow screens) */}
              <div className="nf-margin-note" aria-hidden="true">
                <div
                  className="font-brand"
                  style={{
                    fontSize: 13.5,
                    fontStyle: 'italic',
                    lineHeight: 1.32,
                    color: accentRed,
                    opacity: 0.82,
                  }}
                >
                  Perhaps a fresh sheet?
                </div>
                <svg
                  className="nf-margin-arrow"
                  width="54"
                  height="38"
                  viewBox="0 0 54 38"
                  fill="none"
                  style={{ marginTop: 4, marginLeft: -6 }}
                >
                  <path
                    d="M36 4 C 34 18, 22 26, 8 30"
                    stroke={accentRed}
                    strokeOpacity="0.65"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  <path
                    d="M14 25 L 7 30 L 14 34"
                    stroke={accentRed}
                    strokeOpacity="0.65"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </PaperSurface>

            {/* Real tactile Umbra Brass Platen emerging beneath the sheet */}
            <PlatenMechanism
              cursorXPercent={cursorRatio}
              ribbonMode={ribbonMode}
              strikeTick={strikeTick}
              bellTick={bellTick}
              listening={false}
              audioLevel={0}
              darkMode={darkMode}
              fullWidth={false}
              onToggleRibbon={toggleRibbon}
              onFeedLine={cycleLine}
            />
            </div>
          </div>

          {/* Calm luxury CTAs */}
          <div
            className="nf-actions"
            style={{
              position: 'relative',
              zIndex: 3,
              margin: '28px auto 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <Link
              href="/"
              className="font-ui tactile cta-luxury"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 24px',
                borderRadius: 999,
                border: '1px solid rgba(224,118,90,0.68)',
                background: 'linear-gradient(180deg, #c65339 0%, #a53d27 100%)',
                color: '#fff6ee',
                fontSize: 12.5,
                fontWeight: 500,
                textDecoration: 'none',
                boxShadow: '0 12px 30px rgba(184,74,50,0.34), inset 0 1px 0 rgba(255,244,230,0.22)',
              }}
            >
              <IconSparkle size={13} /> Return to desk →
            </Link>

            <Link
              href="/download/"
              className="font-ui tactile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 20px',
                borderRadius: 999,
                border: `1px solid ${darkMode ? 'rgba(212,180,115,0.42)' : 'rgba(35,32,28,0.24)'}`,
                background: darkMode ? 'rgba(212,180,115,0.1)' : 'rgba(255,255,255,0.64)',
                color: darkMode ? '#f2dfb0' : '#23201c',
                fontSize: 12,
                textDecoration: 'none',
              }}
            >
              Windows app
            </Link>
          </div>

          <p
            className="font-ui"
            style={{
              position: 'relative',
              zIndex: 3,
              margin: '16px 0 0',
              textAlign: 'center',
              fontSize: 10.5,
              letterSpacing: '0.06em',
              color: textFaint,
            }}
          >
            <kbd
              className="keycap-pill"
              style={{
                fontSize: 9.5,
                padding: '1px 6px',
                background: darkMode ? undefined : 'rgba(35,32,28,0.08)',
                color: darkMode ? undefined : '#23201c',
                borderColor: darkMode ? undefined : 'rgba(35,32,28,0.22)',
                boxShadow: darkMode ? undefined : '0 1px 0 rgba(35,32,28,0.16)',
              }}
            >
              Enter
            </kbd>{' '}
            or{' '}
            <kbd
              className="keycap-pill"
              style={{
                fontSize: 9.5,
                padding: '1px 6px',
                background: darkMode ? undefined : 'rgba(35,32,28,0.08)',
                color: darkMode ? undefined : '#23201c',
                borderColor: darkMode ? undefined : 'rgba(35,32,28,0.22)',
                boxShadow: darkMode ? undefined : '0 1px 0 rgba(35,32,28,0.16)',
              }}
            >
              Esc
            </kbd>{' '}
            to return · click the eclipse to wash ink · click the platen knobs to feed
          </p>
        </main>
      </div>

      {/* Real full-canvas liquid ink-spread transition */}
      <InkSpreadOverlay
        event={inkEvent}
        onSwapTheme={(targetDark) => setDarkMode(targetDark)}
        onComplete={() => setInkEvent(null)}
      />
    </div>
  );
}
