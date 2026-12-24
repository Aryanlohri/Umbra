'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RibbonInkMode } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { EclipseButton, FastenerMark, FolioStamp, PaperSurface } from './PaperChrome';
import { InkSpreadEvent, InkSpreadOverlay } from './InkSpreadOverlay';
import { PlatenMechanism } from './PlatenMechanism';
import { IconArrowLeft, IconCheck, IconSparkle } from './Icons';

const REPO_RELEASES_URL = 'https://github.com/Aryanlohri/Umbra/releases/latest';
const REPO_API_LATEST = 'https://api.github.com/repos/Aryanlohri/Umbra/releases/latest';

interface ReleaseInfo {
  tag: string;
  exeUrl: string;
  msiUrl: string;
  exeName?: string;
  msiName?: string;
  exeSizeLabel: string;
  msiSizeLabel: string;
  hasLiveAssets: boolean;
}

const DEFAULT_RELEASE: ReleaseInfo = {
  tag: 'v0.1.2',
  exeUrl: REPO_RELEASES_URL,
  msiUrl: REPO_RELEASES_URL,
  exeSizeLabel: '3.5 MB',
  msiSizeLabel: '4.6 MB',
  hasLiveAssets: false,
};

const DEMO_LINES: { text: string; ribbon: RibbonInkMode }[] = [
  { text: 'Speak into live graphite pencil.', ribbon: 'black' },
  { text: 'Strike cleanly into iron-gall ink.', ribbon: 'black' },
  { text: 'Flip the lever for terracotta notes.', ribbon: 'red' },
  { text: 'Summon with Ctrl+Shift+Space anywhere.', ribbon: 'black' },
];

function formatMB(bytes?: number, fallback = ''): string {
  if (!bytes || bytes <= 0) return fallback;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function RevealBlock({
  children,
  delayMs = 0,
  style,
}: {
  children: React.ReactNode;
  delayMs?: number;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`dl-reveal ${visible ? 'is-visible' : ''}`}
      style={{ transitionDelay: `${delayMs}ms`, ...style }}
    >
      {children}
    </div>
  );
}

function InteractivePlatenDemo({
  darkMode,
  ribbonMode,
  onToggleRibbon,
}: {
  darkMode: boolean;
  ribbonMode: RibbonInkMode;
  onToggleRibbon: () => void;
}) {
  const [lineIdx, setLineIdx] = useState(0);
  const [charPos, setCharPos] = useState(0);
  const [strikeTick, setStrikeTick] = useState(0);
  const [bellTick, setBellTick] = useState(0);
  const [feedBump, setFeedBump] = useState(false);
  const [manualLines, setManualLines] = useState<string[]>([]);
  const [mountedDate, setMountedDate] = useState('2026-12-23T00:00:00.000Z');

  useEffect(() => {
    setMountedDate(new Date().toISOString());
  }, []);

  const currentLine = DEMO_LINES[lineIdx];
  const shownText = currentLine.text.slice(0, charPos);
  const cursorRatio = Math.max(0.08, Math.min(0.88, 0.1 + (charPos / Math.max(1, currentLine.text.length)) * 0.72));
  const inkHex = darkMode ? '#ede4d3' : '#23201c';
  const redHex = darkMode ? '#e0765a' : '#b84a32';
  const activeColor = ribbonMode === 'red' ? redHex : inkHex;

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setCharPos(currentLine.text.length);
      return;
    }

    const doneLine = charPos >= currentLine.text.length;
    const delay = doneLine ? 1950 : charPos === 0 ? 450 : 48 + Math.random() * 28;
    const timer = setTimeout(() => {
      if (!doneLine) {
        setCharPos((p) => p + 1);
        setStrikeTick((t) => t + 1);
        if (charPos === currentLine.text.length - 5) {
          setBellTick((b) => b + 1);
        }
      } else {
        setManualLines((prev) => [...prev.slice(-2), currentLine.text]);
        setLineIdx((i) => (i + 1) % DEMO_LINES.length);
        setCharPos(0);
        setFeedBump(true);
        setTimeout(() => setFeedBump(false), 180);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [charPos, currentLine.text, lineIdx]);

  const handleKnobFeed = () => {
    soundEngine.wake();
    soundEngine.play('feed');
    setFeedBump(true);
    setStrikeTick((t) => t + 1);
    setManualLines((prev) => [...prev.slice(-2), shownText || ' ']);
    setLineIdx((i) => (i + 1) % DEMO_LINES.length);
    setCharPos(0);
    setTimeout(() => setFeedBump(false), 180);
  };

  return (
    <div style={{ position: 'relative', maxWidth: 680, margin: '0 auto' }}>
      {/* Soft ambient halo under the instrument */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '14% 8% -10%',
          background: darkMode
            ? 'radial-gradient(ellipse at 50% 60%, rgba(212,180,115,0.16) 0%, transparent 72%)'
            : 'radial-gradient(ellipse at 50% 60%, rgba(184,74,50,0.14) 0%, transparent 72%)',
          filter: 'blur(28px)',
          pointerEvents: 'none',
        }}
      />

      {/* Askew backing sheet */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '8px -6px 38px 10px',
          borderRadius: 4,
          background: darkMode ? '#211d26' : '#d8ceba',
          transform: 'rotate(1.1deg)',
          boxShadow: darkMode ? '0 22px 46px rgba(0,0,0,0.44)' : '0 16px 34px rgba(35,32,28,0.18)',
          pointerEvents: 'none',
        }}
      />

      {/* Framed Cotton Paper Sheet */}
      <div className={`drafting-sheet ${darkMode ? 'dark-sheet' : ''}`} style={{ position: 'relative', borderRadius: '4px 4px 0 0', overflow: 'visible' }}>
        <FastenerMark fastener="paperclip" dark={darkMode} />
        <PaperSurface
          tone={darkMode ? 'obsidian' : 'ivory'}
          darkMode={darkMode}
          ruling="dot"
          style={{
            position: 'relative',
            borderRadius: '4px 4px 0 0',
            padding: '28px 36px 26px',
            minHeight: 214,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
          }}
        >
          {/* Left-padded so the brass paperclip sits gracefully beside NO. 01 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: 42 }}>
            <FolioStamp date={mountedDate} folioNo={1} dark={darkMode} />
            <button
              type="button"
              onClick={onToggleRibbon}
              className="font-ui tactile"
              title="Click to flip the woven ribbon"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: ribbonMode === 'red' ? 'rgba(184,74,50,0.16)' : darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(35,32,28,0.06)',
                border: `1px solid ${ribbonMode === 'red' ? 'rgba(224,118,90,0.55)' : darkMode ? 'rgba(212,180,115,0.28)' : 'rgba(35,32,28,0.2)'}`,
                borderRadius: 999,
                padding: '3px 10px',
                fontSize: 9.5,
                letterSpacing: '0.14em',
                color: ribbonMode === 'red' ? redHex : inkHex,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: ribbonMode === 'red' ? '#e0765a' : '#23201c', border: '1px solid rgba(255,255,255,0.4)' }} />
              {ribbonMode === 'red' ? 'RED RIBBON' : 'BLK RIBBON'}
            </button>
          </div>

          <div
            style={{
              marginTop: 22,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              gap: 6,
              minHeight: 112,
              transform: feedBump ? 'translateY(-4px)' : 'translateY(0)',
              transition: 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {manualLines.map((line, i) => (
              <div
                key={`${line}-${i}`}
                className="font-type"
                style={{
                  fontSize: 14.5,
                  color: inkHex,
                  opacity: darkMode ? 0.42 + i * 0.18 : 0.52 + i * 0.18,
                  lineHeight: 1.45,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {line}
              </div>
            ))}
            <div className="font-type" style={{ fontSize: 'clamp(16px, 2.7vw, 20px)', color: activeColor, lineHeight: 1.48, minHeight: 28 }}>
              {shownText.split('').map((ch, idx) => (
                <span key={`${lineIdx}-${idx}`} className={idx === shownText.length - 1 ? 'glyph-hit' : undefined}>
                  {ch}
                </span>
              ))}
              <span
                className="cursor-nib"
                style={{
                  display: 'inline-block',
                  width: 2,
                  height: '1.05em',
                  marginLeft: 2,
                  verticalAlign: 'text-bottom',
                  background: activeColor,
                }}
              />
            </div>
          </div>

          <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.12em', color: inkHex, opacity: darkMode ? 0.48 : 0.56, marginTop: 10, textAlign: 'right' }}>
            TRY CLICKING A SPOOL OR KNOB BELOW
          </div>
        </PaperSurface>
      </div>

      {/* Real Umbra Brass Platen Mechanism */}
      <PlatenMechanism
        cursorXPercent={cursorRatio}
        ribbonMode={ribbonMode}
        strikeTick={strikeTick}
        bellTick={bellTick}
        listening={false}
        audioLevel={0}
        darkMode={darkMode}
        fullWidth={false}
        onToggleRibbon={onToggleRibbon}
        onFeedLine={handleKnobFeed}
      />
    </div>
  );
}

export function DownloadLanding() {
  const [release, setRelease] = useState<ReleaseInfo>(DEFAULT_RELEASE);
  const [darkMode, setDarkMode] = useState(true);
  const [ribbonMode, setRibbonMode] = useState<RibbonInkMode>('black');
  const [inkEvent, setInkEvent] = useState<InkSpreadEvent | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const inkSeqRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadRelease = async () => {
      try {
        // Prefer same-origin Vercel proxy so downloads stay on this domain and avoid GitHub API rate limits.
        const proxyRes = await fetch('/api/download?info=1');
        if (proxyRes.ok) {
          const data = (await proxyRes.json()) as {
            tag?: string;
            exeUrl?: string | null;
            msiUrl?: string | null;
            exeName?: string | null;
            msiName?: string | null;
            exeSize?: number;
            msiSize?: number;
          };
          if (active && (data.exeUrl || data.msiUrl)) {
            setRelease({
              tag: data.tag || 'latest',
              exeUrl: data.exeUrl || REPO_RELEASES_URL,
              msiUrl: data.msiUrl || REPO_RELEASES_URL,
              exeName: data.exeName || undefined,
              msiName: data.msiName || undefined,
              exeSizeLabel: formatMB(data.exeSize, '3.5 MB'),
              msiSizeLabel: formatMB(data.msiSize, '4.6 MB'),
              hasLiveAssets: true,
            });
            return;
          }
        }
      } catch {
        // Pure static host (e.g. local preview) — fall back to GitHub Releases API below.
      }

      try {
        const res = await fetch(REPO_API_LATEST, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) return;
        const data = (await res.json()) as {
          tag_name?: string;
          assets?: { name?: string; browser_download_url?: string; size?: number }[];
        };
        if (!active || !data?.assets?.length) return;
        const exe = data.assets.find((a) => a.name?.endsWith('-setup.exe') || a.name?.endsWith('.exe'));
        const msi = data.assets.find((a) => a.name?.endsWith('.msi'));
        if (!exe && !msi) return;
        setRelease({
          tag: data.tag_name || 'latest',
          exeUrl: exe?.browser_download_url || REPO_RELEASES_URL,
          msiUrl: msi?.browser_download_url || REPO_RELEASES_URL,
          exeName: exe?.name,
          msiName: msi?.name,
          exeSizeLabel: formatMB(exe?.size, '3.5 MB'),
          msiSizeLabel: formatMB(msi?.size, '4.6 MB'),
          hasLiveAssets: true,
        });
      } catch {
        // Offline or no published release tag yet — keep link to /releases/latest.
      }
    };
    void loadRelease();
    return () => {
      active = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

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

  const tapKeycap = (label: string) => {
    soundEngine.wake();
    soundEngine.play('key');
    setPressedKey(label);
    setTimeout(() => setPressedKey((cur) => (cur === label ? null : cur)), 180);
  };

  // True full-page dusk (walnut/obsidian) ↔ dawn (warm cotton linen/iron-gall) palette!
  const textMain = darkMode ? '#f5efe3' : '#1f1c18';
  const textMuted = darkMode ? 'rgba(237,228,211,0.78)' : 'rgba(35,32,28,0.74)';
  const textFaint = darkMode ? 'rgba(237,228,211,0.52)' : 'rgba(35,32,28,0.54)';
  const accentBrass = darkMode ? '#d4b473' : '#8a6b32';
  const accentRed = darkMode ? '#e0765a' : '#b84a32';
  const cardBg = darkMode ? '#19161b' : '#f8f3e9';
  const cardBorder = darkMode ? 'rgba(212,180,115,0.24)' : 'rgba(35,32,28,0.14)';
  const cardShadow = darkMode ? '0 18px 38px rgba(0,0,0,0.44)' : '0 14px 32px rgba(35,32,28,0.12)';
  const divider = darkMode ? 'rgba(212,180,115,0.14)' : 'rgba(35,32,28,0.1)';
  const headerBg = darkMode
    ? 'rgba(20,16,14,0.88)'
    : 'rgba(241,235,224,0.9)';

  const pillars = [
    {
      no: '01',
      title: '3.5 MB Native',
      body: 'Compiled with Tauri v2 and Windows WebView2. No bundled Chromium runtime, no heavy installer, instant cold launch.',
      tilt: -1.1,
    },
    {
      no: '02',
      title: 'Global Reach',
      body: 'Lives quietly in your Windows system tray. Press Ctrl + Shift + Space from any app to pull Umbra straight to the front.',
      tilt: 0.7,
    },
    {
      no: '03',
      title: 'Local & Open',
      body: 'MIT licensed with zero Umbra servers. Export JSON backups or share zero-backend #s=… links whenever you choose.',
      tilt: -0.6,
    },
  ];

  const whatsNew = [
    {
      no: '01',
      title: 'Wet Ink & Specimen Folio',
      body: 'Every struck glyph lands wet and settles into matte cotton fiber. Fresh desks open with a pinned Specimen Folio and folded dog-ear corner.',
      tilt: -0.9,
    },
    {
      no: '02',
      title: '9:16 Time-Lapse Replay',
      body: 'Replay any sheet typing itself back to life above the live brass platen with spinning spools and golden bells — then export straight to .webm video.',
      tilt: 0.6,
    },
    {
      no: '03',
      title: 'Voice Architect & Margin Calc',
      body: 'Speak live tables, Python snippets, checklists, and SVG diagrams — mutate them hands-free ("add a row…", "check off…") or type "240 * 1.18 =".',
      tilt: -0.5,
    },
  ];

  const rows: [string, string, string][] = [
    ['Installer footprint', 'Instant in browser (68.5 kB route)', `${release.exeSizeLabel} NSIS · ${release.msiSizeLabel} MSI`],
    ['Direct downloads', 'Always up to date on load', 'Same-origin /downloads/*.exe & .msi'],
    ['Time-lapse replay', '9:16 .webm video reel export', '9:16 .webm video reel export'],
    ['Voice & margin math', 'Live blocks, mutations & = calc', 'Live blocks, mutations & = calc'],
    ['Craft & Folio 404', 'Wet ink, dog-ear pins & OG cards', 'Built-in offline desktop bundle'],
    ['System tray menu', '—', 'Show, New sheet, Ink / Dawn'],
    ['Global shortcut', 'Inside browser tab only', 'Ctrl + Shift + Space anywhere'],
    ['Storage & privacy', 'IndexedDB / localStorage', 'Local WebView2 storage (no server)'],
    ['Voice & AI engines', 'Browser, Deepgram, Groq, Whisper', 'Browser, Deepgram, Groq, Whisper'],
    ['Ink-spread dark mode', 'Full-canvas liquid wash', 'Full-canvas liquid wash'],
  ];

  return (
    <div
      ref={rootRef}
      onPointerMove={handlePointerMove}
      className={`desk-surface ${darkMode ? 'desk-walnut' : ''}`}
      style={{
        backgroundColor: darkMode ? '#201a16' : '#f1ebe0',
        backgroundImage: darkMode
          ? undefined
          : 'radial-gradient(ellipse at 50% 0%, rgba(255,250,240,0.8) 0%, rgba(235,227,212,0.5) 60%, rgba(220,210,192,0.45) 100%)',
        color: textMain,
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      {/* Ambient breathing window-blind shadow */}
      <div
        aria-hidden="true"
        className={`window-shadow window-shadow-breathe ${darkMode ? 'night' : ''}`}
        style={{ opacity: darkMode ? 0.9 : 0.35 }}
      />

      {/* Opaque-frosted sticky top rail (zero ghost bleed on scroll) */}
      <header
        className="no-print studio-header"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 60,
          zIndex: 25,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 26px',
          background: headerBg,
          borderBottom: `1px solid ${darkMode ? 'rgba(212,180,115,0.12)' : 'rgba(35,32,28,0.08)'}`,
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          color: textMain,
          transition: 'background 0.25s ease, color 0.25s ease, border-color 0.25s ease',
        }}
      >
        <a
          href="/"
          className="tactile"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: textMain, textDecoration: 'none' }}
        >
          <span className="font-brand" style={{ fontSize: 25, fontWeight: 500, letterSpacing: '-0.02em', fontStyle: 'italic' }}>
            umbra
          </span>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: accentRed, marginTop: 3 }} />
        </a>

        <span style={{ flex: 1 }} />

        <EclipseButton darkMode={darkMode} onTrigger={triggerInk} onLightPaper={!darkMode} />

        <a
          href="/"
          className="font-ui tactile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 999,
            border: `1px solid ${darkMode ? 'rgba(212,180,115,0.34)' : 'rgba(35,32,28,0.22)'}`,
            background: darkMode ? 'rgba(212,180,115,0.1)' : 'rgba(35,32,28,0.06)',
            color: darkMode ? '#f0daa6' : '#23201c',
            fontSize: 11.5,
            textDecoration: 'none',
          }}
        >
          <IconArrowLeft size={13} /> Open web desk
        </a>
      </header>

      {/* Scrollable showcase */}
      <div
        className={`paper-scroll ${darkMode ? 'dark' : ''} studio-scroll`}
        style={{
          position: 'relative',
          zIndex: 5,
          height: '100%',
          overflowY: 'auto',
          padding: '100px 24px 80px',
        }}
      >
        <main style={{ maxWidth: 960, margin: '0 auto' }}>
          {/* Hero */}
          <section className="view-enter" style={{ textAlign: 'center', marginBottom: 56 }}>
            <button
              type="button"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                triggerInk(r.left + r.width / 2, r.top + r.height / 2);
              }}
              title="Click the eclipse to drop ink"
              aria-label="Toggle ink-spread theme"
              className="tactile"
              style={{ background: 'none', border: 'none', padding: 0, marginBottom: 20 }}
            >
              <svg
                width="74"
                height="74"
                viewBox="0 0 74 74"
                style={{ filter: darkMode ? 'drop-shadow(0 14px 32px rgba(0,0,0,0.55))' : 'drop-shadow(0 10px 22px rgba(35,32,28,0.2))' }}
                aria-hidden="true"
              >
                <circle
                  cx="37"
                  cy="37"
                  r="31"
                  fill="none"
                  stroke={darkMode ? 'rgba(212,180,115,0.48)' : 'rgba(138,107,50,0.48)'}
                  strokeWidth="1.2"
                  pathLength={1}
                  strokeDasharray="1"
                  className="splash-ring"
                />
                <circle cx="37" cy="37" r="25" fill="none" stroke={darkMode ? 'rgba(224,118,90,0.28)' : 'rgba(184,74,50,0.28)'} strokeWidth="0.9" />
                <path
                  className="splash-crescent"
                  d="M38 15a22 22 0 1 0 0 44 16.5 16.5 0 1 1 0-44z"
                  fill={darkMode ? '#d4b473' : '#23201c'}
                />
              </svg>
            </button>

            <div className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.24em', textTransform: 'uppercase', color: accentBrass, marginBottom: 12 }}>
              Windows 10 / 11 (x64) · {release.tag} · {release.exeSizeLabel} · MIT
            </div>

            <h1
              className="font-brand"
              style={{
                margin: '0 auto 16px',
                fontSize: 'clamp(42px, 7.2vw, 68px)',
                fontWeight: 400,
                lineHeight: 1.02,
                letterSpacing: '-0.03em',
                color: textMain,
              }}
            >
              Umbra for <em>Windows.</em>
            </h1>

            <p
              className="font-type"
              style={{
                maxWidth: 580,
                margin: '0 auto 30px',
                fontSize: 'clamp(15px, 2vw, 17px)',
                lineHeight: 1.65,
                color: textMuted,
              }}
            >
              A warm drafting desk and voice typewriter engineered like a brass instrument — now packaged as a featherweight native Windows app.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
              <a
                href={release.exeUrl}
                download={release.hasLiveAssets ? release.exeName || true : undefined}
                target={release.hasLiveAssets ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="font-ui tactile cta-luxury"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '13px 26px',
                  borderRadius: 999,
                  border: '1px solid rgba(224,118,90,0.68)',
                  background: 'linear-gradient(180deg, #c65339 0%, #a53d27 100%)',
                  color: '#fff6ee',
                  fontSize: 13,
                  fontWeight: 500,
                  textDecoration: 'none',
                  boxShadow: '0 12px 32px rgba(184,74,50,0.34), inset 0 1px 0 rgba(255,244,230,0.24)',
                }}
              >
                <IconSparkle size={14} /> Download .exe ({release.exeSizeLabel})
              </a>

              <a
                href={release.msiUrl}
                download={release.hasLiveAssets ? release.msiName || true : undefined}
                target={release.hasLiveAssets ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="font-ui tactile"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '13px 22px',
                  borderRadius: 999,
                  border: `1px solid ${darkMode ? 'rgba(212,180,115,0.44)' : 'rgba(35,32,28,0.24)'}`,
                  background: darkMode ? 'rgba(212,180,115,0.1)' : 'rgba(255,255,255,0.62)',
                  color: darkMode ? '#f2dfb0' : '#23201c',
                  fontSize: 12.5,
                  textDecoration: 'none',
                }}
              >
                Download .msi ({release.msiSizeLabel})
              </a>
            </div>

            {!release.hasLiveAssets && (
              <p className="font-ui" style={{ marginTop: 14, fontSize: 11, color: textFaint }}>
                Links open GitHub Releases. Push tag <code style={{ color: accentBrass }}>v0.1.2</code> to auto-publish direct installer assets.
              </p>
            )}
          </section>

          {/* Living Interactive Platen Instrument Demo */}
          <RevealBlock delayMs={60} style={{ marginBottom: 74 }}>
            <InteractivePlatenDemo
              darkMode={darkMode}
              ribbonMode={ribbonMode}
              onToggleRibbon={toggleRibbon}
            />
          </RevealBlock>

          {/* Symmetric 3-column Craft Folio Cards */}
          <RevealBlock style={{ marginBottom: 68 }}>
            <div
              className="studio-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 24,
              }}
            >
              {pillars.map((p, idx) => (
                <div
                  key={p.no}
                  className="dl-pillar card-wrap"
                  style={{
                    borderRadius: 5,
                    padding: '24px 22px',
                    background: cardBg,
                    border: `1px solid ${cardBorder}`,
                    boxShadow: cardShadow,
                    transform: `rotate(${p.tilt}deg)`,
                    transitionDelay: `${idx * 40}ms`,
                  }}
                >
                  <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.2em', color: accentRed, marginBottom: 10 }}>
                    {p.no}
                  </div>
                  <h2 className="font-brand" style={{ margin: '0 0 8px', fontSize: 25, fontWeight: 400, color: textMain }}>
                    {p.title}
                  </h2>
                  <p className="font-type" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: textMuted }}>
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </RevealBlock>

          {/* Inside v0.1.2 Highlights */}
          <RevealBlock style={{ marginBottom: 64 }}>
            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: accentBrass, marginBottom: 6 }}>
                New in {release.tag}
              </div>
              <h2 className="font-brand" style={{ margin: 0, fontSize: 'clamp(28px, 4vw, 36px)', fontWeight: 400, fontStyle: 'italic', color: textMain }}>
                Crafted for pure presence.
              </h2>
            </div>
            <div
              className="studio-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 24,
              }}
            >
              {whatsNew.map((p, idx) => (
                <div
                  key={p.no}
                  className="dl-pillar card-wrap"
                  style={{
                    borderRadius: 5,
                    padding: '24px 22px',
                    background: cardBg,
                    border: `1px solid ${cardBorder}`,
                    boxShadow: cardShadow,
                    transform: `rotate(${p.tilt}deg)`,
                    transitionDelay: `${idx * 45}ms`,
                  }}
                >
                  <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.2em', color: accentBrass, marginBottom: 10 }}>
                    {p.no}
                  </div>
                  <h3 className="font-brand" style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 400, color: textMain }}>
                    {p.title}
                  </h3>
                  <p className="font-type" style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: textMuted }}>
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </RevealBlock>

          {/* Interactive Global Hotkey Keycap Stage */}
          <RevealBlock style={{ marginBottom: 64 }}>
            <div
              style={{
                borderRadius: 10,
                padding: '32px 24px',
                textAlign: 'center',
                background: darkMode
                  ? 'linear-gradient(180deg, rgba(25,22,27,0.92) 0%, rgba(18,15,18,0.95) 100%)'
                  : 'linear-gradient(180deg, #faf6ee 0%, #efe7d8 100%)',
                border: `1px solid ${cardBorder}`,
                boxShadow: cardShadow,
              }}
            >
              <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: accentBrass, marginBottom: 14 }}>
                Global Desktop Shortcut
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 16 }}>
                {['Ctrl', 'Shift', 'Space'].map((key, idx) => (
                  <React.Fragment key={key}>
                    <button
                      type="button"
                      onClick={() => tapKeycap(key)}
                      className={`font-ui dl-keycap ${pressedKey === key ? 'pressed' : ''}`}
                      style={{ fontSize: 13, fontWeight: 600, minWidth: key === 'Space' ? 128 : 66 }}
                    >
                      {key}
                    </button>
                    {idx < 2 && <span className="font-ui" style={{ color: accentBrass, opacity: 0.7, fontSize: 14 }}>+</span>}
                  </React.Fragment>
                ))}
              </div>
              <p className="font-type" style={{ margin: '0 auto', maxWidth: 460, fontSize: 13.5, color: textMuted }}>
                Focus Umbra and roll in a fresh sheet from anywhere in Windows. Tap a keycap to test the mechanical feel.
              </p>
            </div>
          </RevealBlock>

          {/* Comparison Table */}
          <RevealBlock style={{ marginBottom: 32 }}>
            <section
              style={{
                borderRadius: 8,
                background: cardBg,
                border: `1px solid ${cardBorder}`,
                boxShadow: cardShadow,
                overflow: 'hidden',
              }}
            >
              <div style={{ padding: '18px 22px', borderBottom: `1px solid ${divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <span className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: accentBrass }}>
                  Web Desk vs Native Windows
                </span>
                <span className="font-ui" style={{ fontSize: 11, color: textFaint }}>
                  Same sheet format · Export/Import JSON anytime
                </span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${divider}`, color: textFaint }}>
                      <th className="font-ui" style={{ padding: '11px 22px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Capability</th>
                      <th className="font-ui" style={{ padding: '11px 16px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Web App</th>
                      <th className="font-ui" style={{ padding: '11px 22px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: accentRed }}>Windows App</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([label, web, win]) => (
                      <tr key={label} className="dl-row" style={{ borderBottom: `1px solid ${divider}`, color: textMain }}>
                        <td className="font-type" style={{ padding: '12px 22px', fontSize: 14 }}>{label}</td>
                        <td className="font-ui" style={{ padding: '12px 16px', color: textFaint, fontSize: 11.5 }}>{web}</td>
                        <td className="font-ui" style={{ padding: '12px 22px', fontSize: 11.5, color: darkMode ? '#f3dfb0' : '#7b5520' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <IconCheck size={12} /> {win}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </RevealBlock>

          {/* Honest SmartScreen assurance */}
          <RevealBlock>
            <div
              className="font-ui"
              style={{
                padding: '16px 20px',
                borderRadius: 8,
                border: `1px dashed ${darkMode ? 'rgba(212,180,115,0.28)' : 'rgba(138,107,50,0.4)'}`,
                background: darkMode ? 'rgba(212,180,115,0.05)' : 'rgba(181,147,82,0.1)',
                color: textMuted,
                fontSize: 12,
                lineHeight: 1.62,
              }}
            >
              <strong style={{ color: darkMode ? '#f0daa6' : '#5e4319' }}>Windows SmartScreen note:</strong> Because Umbra is open-source and currently unsigned, Windows Defender may show &ldquo;Windows protected your PC&rdquo; on first launch. Click <strong style={{ color: textMain }}>More info → Run anyway</strong>, or build from source yourself with <code style={{ color: accentRed }}>npm run desktop:build</code>.
            </div>
          </RevealBlock>

          {/* Quiet footer */}
          <footer className="font-ui" style={{ marginTop: 48, textAlign: 'center', fontSize: 10.5, color: textFaint, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 20 }}>
            <a href="/" className="tray-dl-link" style={{ color: textMuted, borderBottomColor: darkMode ? 'rgba(239,232,219,0.28)' : 'rgba(35,32,28,0.28)' }}>Open Web Desk</a>
            <a href={REPO_RELEASES_URL} target="_blank" rel="noopener noreferrer" className="tray-dl-link" style={{ color: accentBrass, borderBottomColor: darkMode ? 'rgba(212,180,115,0.4)' : 'rgba(138,107,50,0.45)' }}>All GitHub Releases</a>
            <a href="https://github.com/Aryanlohri/Umbra" target="_blank" rel="noopener noreferrer" className="tray-dl-link" style={{ color: textMuted, borderBottomColor: darkMode ? 'rgba(239,232,219,0.28)' : 'rgba(35,32,28,0.28)' }}>Source on GitHub (MIT)</a>
          </footer>
        </main>
      </div>

      {/* Signature full-canvas liquid ink-spread dark/light mode wash */}
      <InkSpreadOverlay
        event={inkEvent}
        onSwapTheme={(next) => setDarkMode(next)}
        onComplete={() => setInkEvent(null)}
      />
    </div>
  );
}
