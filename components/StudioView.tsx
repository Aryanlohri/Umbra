'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DESK_MATS,
  FASTENERS,
  INK_COLORS,
  PAGE_MARGINS,
  PAPER_RULINGS,
  PAPER_TONES,
  PURIST_CHAR_LIMIT,
  RIBBONS,
  SOUND_PROFILES,
  SPEECH_LANGUAGES,
  TYPE_SCALES,
  UmbraLetter,
  UmbraSettings,
  collectAllTags,
  filterLetters,
  letterCharCount,
  letterPlainText,
  letterTitle,
} from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { downloadBackupJSON, parseImportedLetters } from '@/lib/export';
import { testConnection } from '@/lib/composer';
import { isDesktopApp } from '@/lib/desktop';
import { DeskBackdrop, EclipseButton, FastenerMark, FolioStamp, PaperSurface } from './PaperChrome';
import { MicTester } from './MicTester';
import {
  IconArchive,
  IconArrowLeft,
  IconBell,
  IconChevronRight,
  IconDoc,
  IconInfo,
  IconLamp,
  IconPin,
  IconPlus,
  IconSearch,
  IconSliders,
  IconTrash,
  IconWaveform,
  IconWidget,
} from './Icons';

type DeskSubpage =
  | null
  | 'atmosphere'
  | 'sound'
  | 'layout'
  | 'speech'
  | 'defaults'
  | 'archive'
  | 'deleted'
  | 'about';

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function OptionStrip<T extends string | number>({
  label,
  options,
  value,
  onChange,
  dark,
}: {
  label: string;
  options: { id: T; label: string; swatch?: string }[];
  value: T;
  onChange: (val: T) => void;
  dark: boolean;
}) {
  return (
    <div style={{ padding: '12px 0' }}>
      <div
        className="font-ui"
        style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.14em', opacity: 0.62, marginBottom: 8 }}
      >
        {label}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => {
                soundEngine.play(opt.id === 'red' || opt.id === 'black' ? 'ribbon' : 'clip');
                onChange(opt.id);
              }}
              className="font-ui tactile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '6px 12px',
                borderRadius: 6,
                fontSize: 12,
                background: active
                  ? dark
                    ? '#d4b473'
                    : '#b84a32'
                  : dark
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(35,32,28,0.05)',
                color: active ? (dark ? '#1a1612' : '#f8f2e8') : dark ? '#ede4d3' : '#23201c',
                border: active
                  ? `1px solid ${dark ? '#d4b473' : '#b84a32'}`
                  : `1px solid ${dark ? 'rgba(212,180,115,0.2)' : 'rgba(35,32,28,0.14)'}`,
              }}
            >
              {opt.swatch && (
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: opt.swatch,
                    border: active
                      ? '1px solid rgba(0,0,0,0.35)'
                      : dark
                        ? '1px solid rgba(255,248,232,0.38)'
                        : '1px solid rgba(0,0,0,0.28)',
                    boxShadow: dark && !active ? '0 0 0 1px rgba(0,0,0,0.35)' : undefined,
                  }}
                />
              )}
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StudioView({
  tab,
  setTab,
  letters,
  settings,
  onUpdateSettings,
  onToggleDarkMode,
  onOpenLetter,
  onNewLetter,
  onDeleteLetter,
  onRestoreLetter,
  onDeleteForever,
  onTogglePin,
  onImportLetters,
  onOpenPalette,
  disableHotkeys = false,
}: {
  tab: 'home' | 'desk';
  setTab: (tab: 'home' | 'desk') => void;
  letters: UmbraLetter[];
  settings: UmbraSettings;
  onUpdateSettings: (patch: Partial<UmbraSettings>) => void;
  onToggleDarkMode: (x: number, y: number) => void;
  onOpenLetter: (id: string) => void;
  onNewLetter: () => void;
  onDeleteLetter: (id: string) => void;
  onRestoreLetter: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onTogglePin: (id: string) => void;
  onImportLetters: (imported: UmbraLetter[]) => void;
  onOpenPalette: () => void;
  disableHotkeys?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState(-1);
  const [deskPage, setDeskPage] = useState<DeskSubpage>(null);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showDesktopLink, setShowDesktopLink] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShowDesktopLink(!isDesktopApp());
  }, []);

  const isDark = settings.darkMode;
  const sheetText = isDark ? '#ede4d3' : '#23201c';
  const accent = isDark ? '#d4b473' : '#b84a32';
  const divider = isDark ? 'rgba(212,180,115,0.16)' : 'rgba(35,32,28,0.1)';

  const allTags = useMemo(() => collectAllTags(letters), [letters]);
  const activeLetters = useMemo(() => filterLetters(letters, query, activeTag), [letters, query, activeTag]);

  useEffect(() => {
    setFocusIdx((cur) => (cur >= activeLetters.length ? activeLetters.length - 1 : cur));
  }, [activeLetters.length]);

  useEffect(() => {
    if (tab !== 'home' || disableHotkeys) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!activeLetters.length) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        soundEngine.play('clip');
        setFocusIdx((i) => (i + 1) % activeLetters.length);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        soundEngine.play('clip');
        setFocusIdx((i) => (i <= 0 ? activeLetters.length - 1 : i - 1));
      } else if (e.key === 'Enter' && focusIdx >= 0 && activeLetters[focusIdx]) {
        e.preventDefault();
        onOpenLetter(activeLetters[focusIdx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeLetters, disableHotkeys, focusIdx, onOpenLetter, tab]);

  const deletedLetters = useMemo(
    () =>
      letters
        .filter((l) => Boolean(l.deletedAt))
        .sort((a, b) => new Date(b.deletedAt!).getTime() - new Date(a.deletedAt!).getTime()),
    [letters],
  );

  const patchSpeech = (patch: Partial<UmbraSettings['speech']>) => {
    onUpdateSettings({ speech: { ...settings.speech, ...patch } });
  };

  const patchDefaultStyle = (patch: Partial<UmbraSettings['defaultStyle']>) => {
    onUpdateSettings({ defaultStyle: { ...settings.defaultStyle, ...patch } });
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const imported = parseImportedLetters(raw);
      setImportStatus(
        imported.length === 0
          ? 'No valid letters found in that JSON file.'
          : `Imported ${imported.length} sheet${imported.length === 1 ? '' : 's'}.`,
      );
      if (imported.length > 0) onImportLetters(imported);
    } catch {
      setImportStatus('Could not parse JSON backup.');
    }
    e.target.value = '';
  };

  const handleRunTest = async () => {
    setTesting(true);
    setTestStatus(null);
    const res = await testConnection(settings.speech);
    setTestStatus(res.ok ? `✓ ${res.message}` : `✗ ${res.message}`);
    setTesting(false);
  };

  const Row = ({
    icon,
    title,
    subtitle,
    onClick,
    toggleValue,
  }: {
    icon?: React.ReactNode;
    title: string;
    subtitle: string;
    onClick: () => void;
    toggleValue?: boolean;
  }) => (
    <>
      <button
        type="button"
        onClick={onClick}
        className="desk-row"
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '13px 0',
          background: 'none',
          border: 'none',
          textAlign: 'left',
          color: sheetText,
        }}
      >
        {icon && <span style={{ width: 20, opacity: 0.72, display: 'flex', justifyContent: 'center' }}>{icon}</span>}
        <span style={{ flex: 1 }}>
          <span className="font-type" style={{ display: 'block', fontSize: 15.5 }}>{title}</span>
          <span className="font-ui" style={{ display: 'block', fontSize: 11.5, opacity: 0.58, marginTop: 2 }}>{subtitle}</span>
        </span>
        {typeof toggleValue === 'boolean' ? (
          <span className="font-ui" style={{ fontSize: 12.5, fontWeight: 600, color: toggleValue ? accent : 'inherit', opacity: toggleValue ? 1 : 0.45 }}>
            {toggleValue ? '[ON]' : '[OFF]'}
          </span>
        ) : (
          <IconChevronRight size={14} className="opacity-45 row-chevron" />
        )}
      </button>
      <div style={{ height: 1, background: divider }} />
    </>
  );

  const Section = ({ title }: { title: string }) => (
    <div
      className="font-ui"
      style={{
        marginTop: 22,
        marginBottom: 4,
        fontSize: 10,
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        fontWeight: 600,
        color: accent,
      }}
    >
      {title}
    </div>
  );

  return (
    <DeskBackdrop mat={settings.deskMat} darkMode={isDark} windowShadow={settings.windowShadow}>
      {/* Slim top desk rail */}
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
          gap: 16,
          padding: '0 26px',
          background: 'linear-gradient(180deg, rgba(16,13,11,0.94) 0%, rgba(16,13,11,0.72) 66%, rgba(16,13,11,0) 100%)',
          color: '#efe8db',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
          <span className="font-brand" style={{ fontSize: 25, fontWeight: 500, letterSpacing: '-0.02em', fontStyle: 'italic' }}>
            umbra
          </span>
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: '#e0765a',
              marginTop: 3,
            }}
          />
        </div>

        <nav style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 12 }}>
          {[
            { id: 'home' as const, label: 'Tray' },
            { id: 'desk' as const, label: 'Desk' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (tab !== item.id) soundEngine.play('page');
                  setDeskPage(null);
                  setTab(item.id);
                }}
                className="font-ui tactile"
                style={{
                  background: active ? 'rgba(212,180,115,0.16)' : 'none',
                  border: active ? '1px solid rgba(212,180,115,0.34)' : '1px solid transparent',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontSize: 11.5,
                  letterSpacing: '0.08em',
                  color: active ? '#f0daa6' : 'rgba(239,232,219,0.62)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <span style={{ flex: 1 }} />

        {showDesktopLink && (
          <a
            href="/download/"
            className="font-ui tactile hide-mobile"
            title="Download native Windows desktop app (2.7 MB)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 11px',
              borderRadius: 999,
              border: '1px solid rgba(212,180,115,0.26)',
              background: 'rgba(212,180,115,0.08)',
              color: '#f0daa6',
              fontSize: 10.5,
              textDecoration: 'none',
            }}
          >
            Windows ↓
          </a>
        )}

        <button
          type="button"
          onClick={onOpenPalette}
          className="font-ui tactile hide-mobile"
          title="Command palette (Ctrl/Cmd + K)"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 10px',
            borderRadius: 999,
            border: '1px solid rgba(241,235,224,0.18)',
            background: 'rgba(241,235,224,0.06)',
            color: 'rgba(239,232,219,0.72)',
            fontSize: 10.5,
          }}
        >
          <IconSearch size={12} /> <span>Ctrl+K</span>
        </button>

        <EclipseButton darkMode={isDark} onTrigger={onToggleDarkMode} />

        <button
          type="button"
          onClick={onNewLetter}
          className="font-ui tactile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 999,
            border: '1px solid rgba(224,118,90,0.45)',
            background: '#b84a32',
            color: '#fff6ee',
            fontSize: 11.5,
            letterSpacing: '0.04em',
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
          }}
        >
          <IconPlus size={14} /> New sheet
        </button>
      </header>

      {/* Main scrollable desk area */}
      <div
        className="paper-scroll dark studio-scroll"
        style={{
          position: 'relative',
          zIndex: 5,
          height: '100%',
          overflowY: 'auto',
          padding: '84px 28px 24px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {tab === 'home' ? (
          <div style={{ width: '100%', maxWidth: 960, margin: '0 auto' }}>
            {/* Search & Tray Header */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 34 }}>
              <div>
                <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#d4b473', opacity: 0.85, marginBottom: 4 }}>
                  Paper tray · {activeLetters.length} {activeLetters.length === 1 ? 'sheet' : 'sheets'}
                </div>
                <h1 className="font-brand" style={{ margin: 0, fontSize: 38, fontWeight: 400, color: '#f4eee2', letterSpacing: '-0.02em' }}>
                  Your desk
                </h1>
              </div>

              <div
                className="desk-search"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '7px 14px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.07)',
                  border: '1px solid rgba(212,180,115,0.22)',
                  color: '#efe8db',
                  minWidth: 240,
                }}
              >
                <IconSearch size={13} className="opacity-65" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter sheets…"
                  className="font-ui"
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 12, color: '#efe8db' }}
                />
                {query && (
                  <button
                    type="button"
                    className="copy-pop tactile"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    style={{ background: 'none', border: 'none', padding: 0, fontSize: 14, lineHeight: 1, color: '#d4b473', opacity: 0.78 }}
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Tag filter strip */}
            {allTags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 26, marginTop: -14 }}>
                <button
                  type="button"
                  className="font-ui tactile"
                  onClick={() => {
                    soundEngine.play('clip');
                    setActiveTag(null);
                  }}
                  style={{
                    padding: '4px 11px',
                    borderRadius: 999,
                    fontSize: 10.5,
                    background: activeTag === null ? '#d4b473' : 'rgba(255,255,255,0.06)',
                    color: activeTag === null ? '#1a1612' : 'rgba(239,232,219,0.74)',
                    border: `1px solid ${activeTag === null ? '#d4b473' : 'rgba(212,180,115,0.22)'}`,
                  }}
                >
                  All
                </button>
                {allTags.map(({ tag, count }) => {
                  const active = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      className="font-ui tactile"
                      onClick={() => {
                        soundEngine.play('clip');
                        setActiveTag(active ? null : tag);
                      }}
                      style={{
                        padding: '4px 11px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        background: active ? '#b84a32' : 'rgba(255,255,255,0.06)',
                        color: active ? '#fff6ee' : 'rgba(239,232,219,0.78)',
                        border: `1px solid ${active ? '#e0765a' : 'rgba(212,180,115,0.2)'}`,
                      }}
                    >
                      #{tag} <span style={{ opacity: 0.65 }}>{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Stacked miniature paper card grid */}
            {activeLetters.length === 0 ? (
              <div
                style={{
                  padding: '56px 28px',
                  borderRadius: 6,
                  border: '1px dashed rgba(212,180,115,0.28)',
                  textAlign: 'center',
                  color: '#efe8db',
                }}
              >
                <div className="font-brand" style={{ fontSize: 24, fontStyle: 'italic', opacity: 0.85 }}>
                  {query ? 'No sheets match that phrase.' : 'The desk tray is clear.'}
                </div>
                <button
                  type="button"
                  onClick={onNewLetter}
                  className="font-ui"
                  style={{
                    marginTop: 18,
                    padding: '8px 18px',
                    borderRadius: 999,
                    border: 'none',
                    background: '#b84a32',
                    color: '#fff6ee',
                    fontSize: 12,
                  }}
                >
                  Roll in a fresh sheet
                </button>
              </div>
            ) : (
              <div
                className="studio-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(248px, 1fr))',
                  gap: 28,
                }}
              >
                {activeLetters.map((note, idx) => {
                  const tilt = ((idx % 5) - 2) * 0.7;
                  const excerpt = letterPlainText(note).slice(0, 150);
                  const count = letterCharCount(note);
                  return (
                    <div
                      key={note.id}
                      className="card-wrap card-cascade"
                      style={{
                        position: 'relative',
                        transform: `rotate(${tilt}deg)`,
                        transition: 'transform 0.25s ease',
                        animationDelay: `${Math.min(idx * 45, 360)}ms`,
                      }}
                    >
                      {/* Ghost backing sheet for physical depth */}
                      <div
                        aria-hidden="true"
                        className="card-backing"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 3,
                          background: isDark ? '#1d1a20' : '#dcd3c2',
                          transform: `translate(5px, 6px) rotate(${tilt > 0 ? 1.4 : -1.4}deg)`,
                          boxShadow: '0 8px 18px rgba(0,0,0,0.3)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenLetter(note.id)}
                        onPointerMove={(e) => {
                          if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const px = (e.clientX - rect.left) / rect.width;
                          const py = (e.clientY - rect.top) / rect.height;
                          e.currentTarget.style.setProperty('--px', `${(px * 100).toFixed(1)}%`);
                          e.currentTarget.style.setProperty('--py', `${(py * 100).toFixed(1)}%`);
                          e.currentTarget.style.setProperty('--rx', `${((0.5 - py) * 5.2).toFixed(2)}deg`);
                          e.currentTarget.style.setProperty('--ry', `${((px - 0.5) * 5.8).toFixed(2)}deg`);
                        }}
                        onPointerLeave={(e) => {
                          e.currentTarget.style.setProperty('--rx', '0deg');
                          e.currentTarget.style.setProperty('--ry', '0deg');
                        }}
                        className={`letter-card tray-card-specular ${settings.paperRuling === 'blank' ? '' : `ruling-${settings.paperRuling} ${isDark ? 'dark' : ''}`}`}
                        style={{
                          width: '100%',
                          minHeight: 224,
                          display: 'flex',
                          flexDirection: 'column',
                          background: isDark ? '#17151b' : '#f3ede1',
                          color: isDark ? '#ede4d3' : '#23201c',
                          borderColor:
                            focusIdx === idx
                              ? '#d4b473'
                              : isDark
                                ? 'rgba(212,180,115,0.22)'
                                : 'rgba(35,32,28,0.14)',
                          boxShadow: focusIdx === idx ? '0 0 0 2px rgba(212,180,115,0.75), 0 18px 34px rgba(0,0,0,0.42)' : undefined,
                        }}
                      >
                        {settings.fastener !== 'none' && settings.fastener !== 'holes' && (
                          <div style={{ position: 'absolute', top: 0, left: 0, transform: 'scale(0.58)', transformOrigin: 'top left', pointerEvents: 'none' }}>
                            <FastenerMark fastener={settings.fastener} dark={isDark} />
                          </div>
                        )}

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 14,
                            paddingTop: settings.fastener === 'paperclip' || settings.fastener === 'binderClip' ? 12 : 6,
                            paddingLeft: settings.fastener === 'paperclip' ? 30 : 0,
                            paddingRight: note.pinned ? 20 : 0,
                          }}
                        >
                          <FolioStamp date={note.updatedAt} folioNo={activeLetters.length - idx} dark={isDark} />
                        </div>

                        <div
                          className="font-brand"
                          style={{
                            fontSize: 20,
                            lineHeight: 1.2,
                            fontWeight: 500,
                            marginBottom: 10,
                            color: isDark ? '#f1e9da' : '#1f1c18',
                          }}
                        >
                          {note.blocks.length === 0 ? 'Blank sheet' : letterTitle(note)}
                        </div>

                        <div
                          className="font-type"
                          style={{
                            flex: 1,
                            fontSize: 12,
                            lineHeight: 1.5,
                            opacity: 0.68,
                            overflow: 'hidden',
                            display: '-webkit-box',
                            WebkitLineClamp: 4,
                            WebkitBoxOrient: 'vertical',
                          }}
                        >
                          {excerpt || 'Click to begin dictating or typing…'}
                        </div>

                        {Boolean(note.tags?.length) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                            {note.tags!.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="font-ui"
                                style={{
                                  fontSize: 9.5,
                                  padding: '1.5px 6px',
                                  borderRadius: 999,
                                  background: isDark ? 'rgba(212,180,115,0.14)' : 'rgba(184,74,50,0.09)',
                                  color: isDark ? '#ecd49c' : '#9c3a24',
                                }}
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <div
                          className="font-ui"
                          style={{
                            marginTop: 14,
                            paddingTop: 9,
                            borderTop: `1px solid ${divider}`,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 10,
                            opacity: 0.56,
                            letterSpacing: '0.06em',
                          }}
                        >
                          <span>
                            {count.toLocaleString()}
                            {settings.puristMode ? `/${PURIST_CHAR_LIMIT}` : ''} chars
                          </span>
                          <span>{formatRelative(note.updatedAt)}</span>
                        </div>
                      </button>

                      {/* Physical folded dog-ear corner for pinned sheets */}
                      {note.pinned && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.play('clip');
                            onTogglePin(note.id);
                          }}
                          title="Unfold corner (unpin sheet)"
                          aria-label="Unpin sheet"
                          className={`dog-ear-fold ${isDark ? '' : 'light'}`}
                        />
                      )}

                      {/* Quiet pin / trash controls on card top-right edge */}
                      <div
                        className="card-actions"
                        style={{
                          position: 'absolute',
                          top: note.pinned ? 30 : 8,
                          right: 8,
                          zIndex: 8,
                          display: 'inline-flex',
                          gap: 3,
                        }}
                      >
                        <button
                          type="button"
                          className="tactile"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePin(note.id);
                          }}
                          title={note.pinned ? 'Unpin' : 'Pin'}
                          style={{ background: 'none', border: 'none', padding: 4, color: isDark ? '#d4b473' : '#7b5f2c', opacity: note.pinned ? 1 : 0.72 }}
                        >
                          <IconPin size={12} filled={note.pinned} />
                        </button>
                        <button
                          type="button"
                          className="tactile"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLetter(note.id);
                          }}
                          title="Move to Recently Deleted"
                          style={{ background: 'none', border: 'none', padding: 4, color: isDark ? '#ede4d3' : '#23201c', opacity: 0.65 }}
                        >
                          <IconTrash size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ───────── Desk Settings framed on a cotton folio sheet ───────── */
          <div style={{ width: '100%', maxWidth: 680, margin: '0 auto', position: 'relative' }}>
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 3,
                background: isDark ? '#1e1b22' : '#d8cfbd',
                transform: 'translate(7px, 8px) rotate(0.7deg)',
                boxShadow: '0 18px 40px rgba(0,0,0,0.38)',
              }}
            />
            <PaperSurface
              tone={settings.defaultStyle.paper}
              darkMode={isDark}
              ruling={settings.paperRuling}
              className={`drafting-sheet studio-desk-sheet ${isDark ? 'dark-sheet' : ''}`}
              style={{ padding: '40px 44px', color: sheetText, minHeight: 540 }}
            >
              <FastenerMark fastener={settings.fastener} dark={isDark} />

              {deskPage ? (
                <div key={deskPage} className="subpage-in">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('clip');
                      setDeskPage(null);
                    }}
                    className="font-ui tactile"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'none', border: 'none', padding: 0, fontSize: 12, opacity: 0.72, marginBottom: 16 }}
                  >
                    <IconArrowLeft size={14} /> Desk
                  </button>

                  {deskPage === 'atmosphere' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>Desk &amp; Atmosphere</h2>
                      <OptionStrip
                        label="Desk mat"
                        dark={isDark}
                        options={DESK_MATS.map((m) => ({ id: m.id, label: m.label, swatch: m.bg }))}
                        value={settings.deskMat}
                        onChange={(deskMat) => onUpdateSettings({ deskMat })}
                      />
                      <OptionStrip
                        label="Paper ruling"
                        dark={isDark}
                        options={PAPER_RULINGS}
                        value={settings.paperRuling}
                        onChange={(paperRuling) => onUpdateSettings({ paperRuling })}
                      />
                      <OptionStrip
                        label="Sheet fastener"
                        dark={isDark}
                        options={FASTENERS}
                        value={settings.fastener}
                        onChange={(fastener) => onUpdateSettings({ fastener })}
                      />
                      <Row
                        title="Diagonal window shadow"
                        subtitle="Soft blind shadow by day, warm tungsten cone by night"
                        onClick={() => onUpdateSettings({ windowShadow: !settings.windowShadow })}
                        toggleValue={settings.windowShadow}
                      />
                      <Row
                        title="Ink-spread dark mode"
                        subtitle="Or click the Eclipse / Ink button in the top bar anytime"
                        onClick={() => onToggleDarkMode(window.innerWidth / 2, window.innerHeight / 2)}
                        toggleValue={settings.darkMode}
                      />
                      <Row
                        title="Skip opening eclipse"
                        subtitle="Open straight onto your Tray on reload"
                        onClick={() => {
                          soundEngine.play('clip');
                          onUpdateSettings({ skipSplash: !settings.skipSplash });
                        }}
                        toggleValue={settings.skipSplash}
                      />
                    </div>
                  )}

                  {deskPage === 'sound' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>Machine sound</h2>
                      <OptionStrip
                        label="Typewriter profile"
                        dark={isDark}
                        options={SOUND_PROFILES.map((s) => ({ id: s.id, label: s.label }))}
                        value={settings.soundProfile}
                        onChange={(soundProfile) => {
                          onUpdateSettings({ soundProfile });
                          soundEngine.configure(true, settings.soundVolume, soundProfile);
                          soundEngine.play('key', true);
                        }}
                      />
                      <Row
                        title="Typing sound"
                        subtitle="Multi-take Web Audio synthesis (key, space, return, bell, ink drop)"
                        onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                        toggleValue={settings.soundEnabled}
                      />
                      <Row
                        title="Margin bell"
                        subtitle="Soft metallic ring right before the line wraps"
                        onClick={() => onUpdateSettings({ bellEnabled: !settings.bellEnabled })}
                        toggleValue={settings.bellEnabled}
                      />
                      <div style={{ padding: '16px 0' }}>
                        <div className="font-ui" style={{ fontSize: 12, marginBottom: 8 }}>
                          Volume: {Math.round(settings.soundVolume * 100)}%
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={settings.soundVolume}
                          onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                          style={{ width: '100%', accentColor: accent }}
                        />
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                          {(['key', 'return', 'bell', 'ink'] as const).map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => soundEngine.play(s, true)}
                              className="font-ui"
                              style={{
                                padding: '6px 12px',
                                borderRadius: 6,
                                border: `1px solid ${divider}`,
                                background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.5)',
                                fontSize: 12,
                              }}
                            >
                              Test {s}
                            </button>
                          ))}
                        </div>
                        <div style={{ marginTop: 16, paddingTop: 12, borderTop: `1px solid ${divider}` }}>
                          <div className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.62, marginBottom: 8 }}>
                            Custom recorded sound samples (WAV / MP3)
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {(['key', 'return', 'bell'] as const).map((kind) => (
                              <label
                                key={kind}
                                className="font-ui"
                                style={{
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  border: `1px dashed ${divider}`,
                                  fontSize: 11,
                                  cursor: 'pointer',
                                  opacity: 0.82,
                                }}
                              >
                                Load {kind}
                                <input
                                  type="file"
                                  accept="audio/*"
                                  style={{ display: 'none' }}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const ok = await soundEngine.loadCustomSample(kind, file);
                                    if (ok) soundEngine.play(kind, true);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            ))}
                            <button
                              type="button"
                              onClick={() => soundEngine.clearCustomSamples()}
                              className="font-ui"
                              style={{ background: 'none', border: 'none', textDecoration: 'underline', fontSize: 11, opacity: 0.6 }}
                            >
                              Reset to synth
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {deskPage === 'layout' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>Typing &amp; Ribbon</h2>
                      <OptionStrip
                        label="Writing view"
                        dark={isDark}
                        options={[
                          { id: 'full', label: 'Full paper' },
                          { id: 'desk', label: 'Framed desk' },
                        ]}
                        value={settings.writingView}
                        onChange={(writingView) => onUpdateSettings({ writingView })}
                      />
                      <OptionStrip
                        label="Default ribbon ink"
                        dark={isDark}
                        options={[
                          { id: 'black', label: 'Iron-gall black', swatch: '#23201c' },
                          { id: 'red', label: 'Terracotta red', swatch: '#b84a32' },
                        ]}
                        value={settings.ribbonInkMode}
                        onChange={(ribbonInkMode) => onUpdateSettings({ ribbonInkMode })}
                      />
                      <OptionStrip
                        label="Correction style"
                        dark={isDark}
                        options={[
                          { id: 'erase', label: 'Clean erase' },
                          { id: 'strike', label: 'Strike through' },
                        ]}
                        value={settings.correctionMode}
                        onChange={(correctionMode) => onUpdateSettings({ correctionMode })}
                      />
                      <Row
                        title="Soft page breaks"
                        subtitle="Show subtle seam markers on long letters"
                        onClick={() => onUpdateSettings({ softPageBreaks: !settings.softPageBreaks })}
                        toggleValue={settings.softPageBreaks}
                      />
                      <Row
                        title="Purist 3,000-char limit"
                        subtitle="Enforce a classic single-sheet character cap"
                        onClick={() => onUpdateSettings({ puristMode: !settings.puristMode })}
                        toggleValue={settings.puristMode}
                      />
                    </div>
                  )}

                  {deskPage === 'speech' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 8px', fontSize: 32, fontWeight: 400 }}>Speech &amp; AI</h2>
                      <p className="font-ui" style={{ fontSize: 12, opacity: 0.68, lineHeight: 1.55, marginBottom: 12 }}>
                        Browser Speech runs free with live graphite pencil drafts. Add a Groq key (free tier) or local Ollama endpoint for Whisper accuracy, smart cleanup, Voice Edit Mode, and automatic tables, code &amp; diagrams.
                      </p>
                      <OptionStrip
                        label="Speech provider"
                        dark={isDark}
                        options={[
                          { id: 'browser', label: 'Browser (live pencil)' },
                          { id: 'deepgram', label: 'Deepgram Streaming' },
                          { id: 'groq', label: 'Groq Whisper' },
                          { id: 'local-whisper', label: 'Local Whisper (Offline)' },
                          { id: 'openai-compatible', label: 'OpenAI-compatible / Ollama' },
                        ]}
                        value={settings.speech.provider}
                        onChange={(provider) =>
                          patchSpeech({
                            provider,
                            baseUrl: provider === 'groq' ? 'https://api.groq.com/openai/v1' : settings.speech.baseUrl,
                            transcriptionModel:
                              provider === 'local-whisper'
                                ? 'onnx-community/whisper-tiny.en'
                                : provider === 'groq'
                                  ? 'whisper-large-v3'
                                  : settings.speech.transcriptionModel,
                          })
                        }
                      />
                      <div style={{ margin: '8px 0 12px' }}>
                        <MicTester dark={isDark} />
                      </div>
                      <div style={{ display: 'grid', gap: 10, padding: '8px 0' }}>
                        <select
                          value={settings.speech.language}
                          onChange={(e) => patchSpeech({ language: e.target.value })}
                          className="font-ui"
                          style={{ padding: '8px 10px', borderRadius: 6, border: `1px solid ${divider}`, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)', fontSize: 12.5 }}
                        >
                          {SPEECH_LANGUAGES.map((l) => (
                            <option key={l.code || 'auto'} value={l.code} style={{ color: '#23201c' }}>{l.label}</option>
                          ))}
                        </select>
                        <input
                          value={settings.speech.baseUrl}
                          onChange={(e) => patchSpeech({ baseUrl: e.target.value })}
                          placeholder="https://api.groq.com/openai/v1"
                          className={`font-ui desk-input ${isDark ? 'desk-input-dark' : 'desk-input-light'}`}
                          style={{ padding: '8px 10px', borderRadius: 6, border: `1px solid ${divider}`, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)', fontSize: 12.5, outline: 'none' }}
                        />
                        <input
                          type="password"
                          value={settings.speech.apiKey}
                          onChange={(e) => patchSpeech({ apiKey: e.target.value })}
                          placeholder="API key (stored locally in browser)"
                          className={`font-ui desk-input ${isDark ? 'desk-input-dark' : 'desk-input-light'}`}
                          style={{ padding: '8px 10px', borderRadius: 6, border: `1px solid ${divider}`, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)', fontSize: 12.5, outline: 'none' }}
                        />
                        <textarea
                          rows={2}
                          value={settings.speech.vocabulary}
                          onChange={(e) => patchSpeech({ vocabulary: e.target.value })}
                          placeholder="Custom vocabulary: names, jargon, identifiers…"
                          className={`font-ui desk-input ${isDark ? 'desk-input-dark' : 'desk-input-light'}`}
                          style={{ padding: '8px 10px', borderRadius: 6, border: `1px solid ${divider}`, background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)', fontSize: 12, resize: 'vertical', outline: 'none' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <button
                            type="button"
                            onClick={handleRunTest}
                            disabled={testing}
                            className="font-ui"
                            style={{ padding: '7px 14px', borderRadius: 6, border: 'none', background: accent, color: isDark ? '#1a1612' : '#fff6ee', fontSize: 12 }}
                          >
                            {testing ? 'Testing…' : 'Test connection'}
                          </button>
                          {testStatus && <span className="font-ui" style={{ fontSize: 12 }}>{testStatus}</span>}
                        </div>
                      </div>
                      <Row
                        title="AI structured compose"
                        subtitle="Convert speech into titles, code, tables, checklists & diagrams"
                        onClick={() => patchSpeech({ aiComposeEnabled: !settings.speech.aiComposeEnabled })}
                        toggleValue={settings.speech.aiComposeEnabled}
                      />
                      <Row
                        title="Offline dev syntax"
                        subtitle='Turn "underscore" and "dash dash fix" into code syntax locally'
                        onClick={() => patchSpeech({ devSyntax: !settings.speech.devSyntax })}
                        toggleValue={settings.speech.devSyntax}
                      />
                    </div>
                  )}

                  {deskPage === 'defaults' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>New sheet defaults</h2>
                      <OptionStrip dark={isDark} label="Daylight paper" options={PAPER_TONES.map((p) => ({ id: p.id, label: p.label, swatch: p.bg }))} value={settings.defaultStyle.paper} onChange={(paper) => patchDefaultStyle({ paper })} />
                      <OptionStrip dark={isDark} label="Ink" options={INK_COLORS.map((i) => ({ id: i.id, label: i.label, swatch: i.hex }))} value={settings.defaultStyle.ink} onChange={(ink) => patchDefaultStyle({ ink })} />
                      <OptionStrip dark={isDark} label="Ribbon wear" options={RIBBONS.map((r) => ({ id: r.id, label: r.label }))} value={settings.defaultStyle.ribbon} onChange={(ribbon) => patchDefaultStyle({ ribbon })} />
                      <OptionStrip dark={isDark} label="Type size" options={TYPE_SCALES.map((s) => ({ id: s.id, label: s.label }))} value={settings.defaultStyle.scale} onChange={(scale) => patchDefaultStyle({ scale })} />
                      <OptionStrip dark={isDark} label="Margin" options={PAGE_MARGINS.map((m) => ({ id: m.id, label: m.label }))} value={settings.defaultStyle.margin} onChange={(margin) => patchDefaultStyle({ margin })} />
                    </div>
                  )}

                  {deskPage === 'archive' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>Archive &amp; Backup</h2>
                      <p className="font-ui" style={{ fontSize: 12.5, opacity: 0.7, lineHeight: 1.55 }}>
                        Export all sheets as JSON, or import an Umbra backup or a legacy <code>pages.json</code> archive.
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                        <button type="button" onClick={() => downloadBackupJSON(letters)} className="font-ui" style={{ padding: '8px 14px', borderRadius: 6, background: accent, color: isDark ? '#1a1612' : '#fff6ee', border: 'none', fontSize: 12 }}>
                          Export JSON backup
                        </button>
                        <button type="button" onClick={() => fileRef.current?.click()} className="font-ui" style={{ padding: '8px 14px', borderRadius: 6, background: 'none', border: `1px solid ${divider}`, fontSize: 12 }}>
                          Import JSON / pages.json
                        </button>
                        <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFileImport} style={{ display: 'none' }} />
                      </div>
                      {importStatus && <p className="font-ui" style={{ marginTop: 12, fontSize: 12, color: accent }}>{importStatus}</p>}
                    </div>
                  )}

                  {deskPage === 'deleted' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 32, fontWeight: 400 }}>Recently Deleted</h2>
                      {deletedLetters.length === 0 ? (
                        <p className="font-ui" style={{ fontSize: 12.5, opacity: 0.6 }}>Empty. Deleted sheets are held for 30 days.</p>
                      ) : (
                        deletedLetters.map((note) => (
                          <div key={note.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: `1px solid ${divider}` }}>
                            <div style={{ flex: 1 }}>
                              <div className="font-type" style={{ fontSize: 15 }}>{letterTitle(note)}</div>
                              <div className="font-ui" style={{ fontSize: 11, opacity: 0.56 }}>Deleted {formatRelative(note.deletedAt!)}</div>
                            </div>
                            <button type="button" onClick={() => onRestoreLetter(note.id)} className="font-ui" style={{ background: 'none', border: 'none', textDecoration: 'underline', fontSize: 12 }}>Restore</button>
                            <button type="button" onClick={() => onDeleteForever(note.id)} className="font-ui" style={{ background: 'none', border: 'none', color: '#c44b35', fontSize: 12 }}>Delete forever</button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {deskPage === 'about' && (
                    <div>
                      <h2 className="font-brand" style={{ margin: '0 0 10px', fontSize: 34, fontStyle: 'italic', color: accent }}>umbra</h2>
                      <p className="font-type" style={{ fontSize: 15, lineHeight: 1.7 }}>
                        A tactile drafting desk and voice typewriter built around light, shadow, and ink. Everything stays in your browser&apos;s IndexedDB — no account, no Umbra server, and carbon-copy recovery for every AI edit.
                      </p>
                      {showDesktopLink && (
                        <a
                          href="/download/"
                          className="font-ui tactile"
                          style={{
                            marginTop: 18,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '8px 16px',
                            borderRadius: 999,
                            background: '#b84a32',
                            color: '#fff6ee',
                            fontSize: 12,
                            textDecoration: 'none',
                          }}
                        >
                          Download Umbra for Windows (2.7 MB) ↓
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div key="desk-root" className="view-enter">
                  <h1 className="font-brand" style={{ margin: '0 0 6px', fontSize: 36, fontWeight: 400, letterSpacing: '-0.02em' }}>
                    Desk settings
                  </h1>
                  <div className="font-ui" style={{ fontSize: 11.5, opacity: 0.58, marginBottom: 12 }}>
                    Configure your mat, paper ruling, ink transition, and voice engine.
                  </div>

                  <Section title="Atmosphere & Props" />
                  <Row icon={<IconLamp size={15} />} title="Desk & atmosphere" subtitle={`${DESK_MATS.find((m) => m.id === settings.deskMat)?.label} · ${PAPER_RULINGS.find((r) => r.id === settings.paperRuling)?.label} · ${FASTENERS.find((f) => f.id === settings.fastener)?.label}`} onClick={() => setDeskPage('atmosphere')} />
                  <Row icon={<IconBell size={15} muted={!settings.soundEnabled} />} title="Machine sound" subtitle={`${SOUND_PROFILES.find((s) => s.id === settings.soundProfile)?.label} · ${settings.soundEnabled ? 'On' : 'Muted'}`} onClick={() => setDeskPage('sound')} />
                  <Row icon={<IconSliders size={15} />} title="Typing & ribbon" subtitle={`Default ${settings.ribbonInkMode} ribbon · ${settings.correctionMode}`} onClick={() => setDeskPage('layout')} />
                  <Row icon={<IconWidget size={15} />} title="3×5 quick index card" subtitle="Show floating note card on the desk tray" onClick={() => onUpdateSettings({ showWidget: !settings.showWidget })} toggleValue={settings.showWidget} />

                  <Section title="Voice & Intelligence" />
                  <Row icon={<IconWaveform size={15} />} title="Speech & AI" subtitle={`${settings.speech.provider === 'deepgram' ? 'Deepgram streaming' : settings.speech.provider === 'local-whisper' ? 'Local Whisper (offline)' : settings.speech.provider} · ${settings.speech.aiComposeEnabled ? 'AI compose on' : 'Raw dictation'}`} onClick={() => setDeskPage('speech')} />

                  <Section title="Stationery & Archive" />
                  <Row icon={<IconDoc size={15} />} title="New sheet defaults" subtitle={`${settings.defaultStyle.paper} · ${settings.defaultStyle.ribbon} · ${settings.defaultStyle.scale}%`} onClick={() => setDeskPage('defaults')} />
                  <Row icon={<IconArchive size={15} />} title="Backup & import" subtitle="JSON backup or legacy pages.json import" onClick={() => setDeskPage('archive')} />
                  <Row icon={<IconTrash size={15} />} title="Recently Deleted" subtitle={deletedLetters.length === 0 ? 'Empty' : `${deletedLetters.length} waiting`} onClick={() => setDeskPage('deleted')} />
                  <Row icon={<IconInfo size={15} />} title="About Umbra" subtitle="Drafting desk & voice typewriter" onClick={() => setDeskPage('about')} />
                </div>
              )}
            </PaperSurface>
          </div>
        )}

        {/* Anchored bottom footer on short screens, natural scroll-flow footer on tall pages */}
        <footer
          className="no-print font-ui"
          style={{
            width: '100%',
            maxWidth: 960,
            margin: 'auto auto 0',
            paddingTop: 52,
            textAlign: 'center',
            fontSize: 10,
            letterSpacing: '0.12em',
            color: 'rgba(239,232,219,0.46)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 9,
            flexShrink: 0,
          }}
        >
          <div style={{ width: '100%', borderTop: '1px solid rgba(212,180,115,0.1)', marginBottom: 8 }} />
          <span style={{ userSelect: 'none' }}>
            Ctrl+K palette · Ctrl+N fresh sheet · Ctrl+Shift+D drop ink · Ctrl+Shift+R flip ribbon
          </span>
          {showDesktopLink && (
            <a
              href="/download/"
              className="tray-dl-link"
              title="Download native Windows desktop app (2.7 MB)"
            >
              Umbra for Windows (2.7 MB) ↓
            </a>
          )}
        </footer>
      </div>
    </DeskBackdrop>
  );
}
