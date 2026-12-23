'use client';

import React from 'react';
import {
  UmbraLetter,
  UmbraSettings,
  getEffectiveInkHex,
  getScale,
  letterCharCount,
  letterToMarkdown,
} from '@/lib/types';
import { copyText } from '@/lib/export';
import { DeskBackdrop, EclipseButton, FolioStamp, PaperSurface, VerticalMarginRuler } from './PaperChrome';
import { PlatenMechanism } from './PlatenMechanism';
import { DiagramBlock } from './blocks/DiagramBlock';
import { IconCheck, IconCopy, IconPlus } from './Icons';

export function SharedSheetView({
  letter,
  settings,
  onSaveCopy,
  onDismiss,
  onToggleDarkMode,
}: {
  letter: UmbraLetter;
  settings: UmbraSettings;
  onSaveCopy: () => void;
  onDismiss: () => void;
  onToggleDarkMode: (x: number, y: number) => void;
}) {
  const [copiedMd, setCopiedMd] = React.useState(false);
  const isDark = settings.darkMode;
  const effectiveStyle = isDark ? { ...letter.style, paper: 'obsidian' as const } : letter.style;
  const inkHex = getEffectiveInkHex(effectiveStyle);
  const redHex = isDark ? '#e0765a' : '#b84a32';
  const brassHex = isDark ? '#d4b473' : '#8a6b32';
  const baseFontSize = Math.round(15.5 * getScale(letter.style.scale).factor);
  const topBarInk = isDark ? '#efe8db' : '#23201c';
  const charCount = letterCharCount(letter);
  const marginNotes = letter.marginNotes ?? [];

  const handleCopyMarkdown = async () => {
    const ok = await copyText(letterToMarkdown(letter));
    if (ok) {
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    }
  };

  return (
    <DeskBackdrop mat={settings.deskMat} darkMode={isDark} windowShadow={settings.windowShadow}>
      {/* Clean read-only preview bar */}
      <header
        className="no-print fade-in-up shared-header"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          minHeight: 54,
          zIndex: 26,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          padding: '8px 22px',
          color: topBarInk,
          background: isDark
            ? 'linear-gradient(180deg, rgba(16,14,18,0.88) 0%, rgba(16,14,18,0) 100%)'
            : 'linear-gradient(180deg, rgba(241,235,224,0.92) 0%, rgba(241,235,224,0) 100%)',
        }}
      >
        <span className="font-brand" style={{ fontSize: 20, fontStyle: 'italic', marginRight: 4 }}>
          umbra
        </span>
        <span
          className="font-ui"
          style={{
            fontSize: 10,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            padding: '3px 9px',
            borderRadius: 999,
            border: `1px solid ${isDark ? 'rgba(212,180,115,0.34)' : 'rgba(35,32,28,0.2)'}`,
            opacity: 0.85,
          }}
        >
          Shared sheet · Read-only
        </span>
        <span className="font-ui" style={{ fontSize: 10.5, opacity: 0.56, fontVariantNumeric: 'tabular-nums' }}>
          {charCount.toLocaleString()} chars
        </span>

        <span style={{ flex: 1 }} />

        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="font-ui tactile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'none',
            border: `1px solid ${isDark ? 'rgba(239,232,219,0.22)' : 'rgba(35,32,28,0.2)'}`,
            borderRadius: 999,
            padding: '5px 12px',
            fontSize: 11,
            color: topBarInk,
          }}
        >
          {copiedMd ? <span className="copy-pop"><IconCheck size={12} /></span> : <IconCopy size={12} />}
          {copiedMd ? 'Copied Markdown' : 'Copy .md'}
        </button>

        <EclipseButton darkMode={isDark} onTrigger={onToggleDarkMode} onLightPaper={!isDark} />

        <button
          type="button"
          onClick={onSaveCopy}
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
            fontSize: 11,
            letterSpacing: '0.03em',
          }}
        >
          <IconPlus size={13} /> Save copy to my desk
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="font-ui tactile"
          style={{
            background: 'none',
            border: 'none',
            padding: '5px 8px',
            fontSize: 11,
            opacity: 0.72,
            color: topBarInk,
          }}
        >
          Dismiss
        </button>
      </header>

      <div
        style={{
          position: 'relative',
          zIndex: 6,
          height: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          paddingBottom: 0,
        }}
      >
        <div className="sheet-roll-in" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <PaperSurface
            tone={letter.style.paper}
            darkMode={isDark}
            ruling={settings.paperRuling}
            style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}
          >
            <VerticalMarginRuler progress={0.18} dark={isDark} pageNum={1} />

            <div
              className={`paper-scroll ${isDark ? 'dark' : ''} platen-sheet-mask`}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                overflowY: 'auto',
                paddingTop: 84,
                paddingBottom: 68,
                paddingLeft: 'clamp(52px, 8vw, 112px)',
                paddingRight: 'clamp(28px, 6vw, 88px)',
              }}
            >
              <div style={{ maxWidth: 760, margin: '0 auto' }}>
                <div style={{ marginBottom: 24 }}>
                  <FolioStamp date={letter.createdAt} folioNo={1} dark={isDark} />
                </div>

                {letter.blocks.length === 0 ? (
                  <p className="font-type" style={{ opacity: 0.55, fontSize: baseFontSize, color: inkHex }}>
                    (This shared sheet is empty.)
                  </p>
                ) : (
                  letter.blocks.map((block) => {
                    const color = block.accent === 'red' ? redHex : inkHex;
                    if (block.kind === 'title') {
                      return (
                        <div key={block.id} style={{ textAlign: 'center', marginBottom: baseFontSize * 1.15 }}>
                          <h2
                            className="font-type"
                            style={{
                              margin: 0,
                              fontSize: baseFontSize * 1.45,
                              fontWeight: 400,
                              letterSpacing: '0.18em',
                              textTransform: 'uppercase',
                              color,
                            }}
                          >
                            {block.text}
                          </h2>
                          <div className="font-type" style={{ fontSize: baseFontSize * 0.88, color, opacity: 0.5 }}>
                            {'–'.repeat(Math.max(4, Math.min((block.text.length || 4) + 2, 36)))}
                          </div>
                        </div>
                      );
                    }
                    if (block.kind === 'quote') {
                      return (
                        <blockquote
                          key={block.id}
                          className="font-brand"
                          style={{
                            margin: `0 0 ${baseFontSize * 0.9}px`,
                            paddingLeft: baseFontSize * 1.1,
                            borderLeft: `2px solid ${color}55`,
                            fontSize: baseFontSize * 1.12,
                            fontStyle: 'italic',
                            lineHeight: 1.55,
                            color,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {block.text}
                        </blockquote>
                      );
                    }
                    if (block.kind === 'code') {
                      return (
                        <div
                          key={block.id}
                          style={{
                            marginBottom: baseFontSize * 0.9,
                            borderLeft: `3px solid ${brassHex}`,
                            background: isDark ? 'rgba(255,255,255,0.045)' : 'rgba(35,32,28,0.045)',
                            borderRadius: '0 6px 6px 0',
                            padding: '10px 14px',
                          }}
                        >
                          <div className="font-ui" style={{ fontSize: 10, opacity: 0.6, marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.1em', color }}>
                            {block.language || 'text'}
                          </div>
                          <pre className="font-ui" style={{ margin: 0, fontSize: baseFontSize * 0.88, lineHeight: 1.5, color, overflowX: 'auto' }}>
                            {block.text}
                          </pre>
                        </div>
                      );
                    }
                    if (block.kind === 'checklist') {
                      return (
                        <div key={block.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: baseFontSize * 0.9 }}>
                          {(block.items ?? []).map((it) => (
                            <div key={it.id} className="font-type" style={{ display: 'flex', gap: 10, fontSize: baseFontSize, color }}>
                              <span className="font-ui" style={{ fontWeight: 700, color: it.checked ? (isDark ? '#7ca2f0' : '#1f338c') : `${color}88` }}>
                                {it.checked ? '[x]' : '[ ]'}
                              </span>
                              <span style={{ opacity: it.checked ? 0.55 : 0.92, textDecoration: it.checked ? 'line-through' : 'none' }}>
                                {it.text}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    if (block.kind === 'table') {
                      const cols = block.columns ?? [];
                      const rows = block.rows ?? [];
                      return (
                        <div key={block.id} style={{ overflowX: 'auto', marginBottom: baseFontSize * 0.9 }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', borderTop: `1.3px solid ${color}a8` }}>
                            <thead>
                              <tr style={{ borderBottom: `1.3px solid ${color}a8` }}>
                                {cols.map((c, ci) => (
                                  <th key={ci} className="font-ui" style={{ padding: '7px 10px', textAlign: 'left', fontSize: baseFontSize * 0.78, letterSpacing: '0.09em', textTransform: 'uppercase', color, borderLeft: ci > 0 ? `0.8px solid ${color}50` : undefined }}>
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((r, ri) => (
                                <tr key={ri} style={{ borderBottom: `0.7px solid ${color}42` }}>
                                  {cols.map((_, ci) => (
                                    <td key={ci} className="font-type" style={{ padding: '6px 10px', fontSize: baseFontSize * 0.88, color, opacity: 0.88, borderLeft: ci > 0 ? `0.8px solid ${color}48` : undefined }}>
                                      {r[ci] ?? ''}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    if (block.kind === 'diagram') {
                      return (
                        <div key={block.id} style={{ marginBottom: baseFontSize * 0.9 }}>
                          <DiagramBlock block={block} inkHex={color} fontSize={baseFontSize} onChange={() => {}} readOnly={true} />
                        </div>
                      );
                    }
                    return (
                      <p key={block.id} className="font-type" style={{ margin: `0 0 ${baseFontSize * 0.9}px`, fontSize: baseFontSize, lineHeight: 1.56, color, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
                        {block.text}
                      </p>
                    );
                  })
                )}

                {marginNotes.length > 0 && (
                  <div style={{ marginTop: 32, paddingTop: 18, borderTop: `1px dashed ${inkHex}40` }}>
                    <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: inkHex, opacity: 0.55, marginBottom: 10 }}>
                      Margin notes
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {marginNotes.map((n) => (
                        <div key={n.id} className="font-brand" style={{ fontStyle: 'italic', borderLeft: `2px solid ${n.color === 'red' ? redHex : `${inkHex}55`}`, paddingLeft: 10, color: n.color === 'red' ? redHex : inkHex, fontSize: 13 }}>
                          {n.text}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, pointerEvents: 'none', userSelect: 'none' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" className={`embossed-mark ${isDark ? 'dark' : ''}`} aria-hidden="true">
                    <path d="M12 3a9 9 0 1 0 0 18 6.8 6.8 0 1 1 0-18z" fill="currentColor" />
                  </svg>
                  <span className={`font-brand embossed-mark ${isDark ? 'dark' : ''}`} style={{ fontSize: 13.5, fontStyle: 'italic' }}>
                    umbra
                  </span>
                </div>
              </div>
            </div>
          </PaperSurface>

          <PlatenMechanism
            cursorXPercent={0.14}
            ribbonMode={settings.ribbonInkMode}
            strikeTick={0}
            bellTick={0}
            listening={false}
            audioLevel={0}
            darkMode={isDark}
            fullWidth={true}
            onToggleRibbon={() => {}}
          />
        </div>
      </div>
    </DeskBackdrop>
  );
}
