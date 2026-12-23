'use client';

import React, { useState } from 'react';
import { UmbraLetter, UmbraSettings, blockPlainText } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { FastenerMark, PaperSurface } from './PaperChrome';
import { IconClose, IconExpand } from './Icons';

export function MiniWidget({
  letter,
  settings,
  onAppendText,
  onOpenFull,
  onClose,
}: {
  letter: UmbraLetter;
  settings: UmbraSettings;
  onAppendText: (text: string) => void;
  onOpenFull: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [stampId, setStampId] = useState(0);
  const isDark = settings.darkMode;

  const previewLines = letter.blocks
    .map(blockPlainText)
    .join('\n')
    .split('\n')
    .filter(Boolean)
    .slice(-3);

  const submit = () => {
    const clean = draft.trim();
    if (!clean) return;
    soundEngine.play('return');
    setStampId((s) => s + 1);
    onAppendText(clean);
    setDraft('');
  };

  return (
    <div
      className={`no-print fade-in-up mini-widget ${stampId > 0 ? 'stamp-pop' : ''}`}
      key={stampId > 0 ? undefined : 'widget'}
      style={{
        position: 'fixed',
        right: 24,
        bottom: 24,
        width: 320,
        height: 196,
        borderRadius: 4,
        boxShadow: '0 18px 42px rgba(0,0,0,0.45)',
        border: `1px solid ${isDark ? 'rgba(212,180,115,0.22)' : 'rgba(35,32,28,0.18)'}`,
        zIndex: 30,
        transform: 'rotate(-0.6deg)',
      }}
    >
      <FastenerMark fastener="paperclip" dark={isDark} />
      <PaperSurface
        tone={letter.style.paper}
        darkMode={isDark}
        ruling={settings.paperRuling}
        style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 4, overflow: 'hidden' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px 4px 56px',
            position: 'relative',
            zIndex: 2,
            color: isDark ? '#ede4d3' : '#23201c',
          }}
        >
          <span className="font-brand" style={{ fontSize: 15, fontWeight: 500, fontStyle: 'italic', color: isDark ? '#d4b473' : '#b84a32' }}>
            umbra
          </span>
          <span className="font-ui" style={{ fontSize: 8.5, letterSpacing: '0.16em', opacity: 0.55 }}>
            3×5 CARD
          </span>
          <span style={{ flex: 1 }} />
          <button type="button" className="tactile" onClick={onOpenFull} title="Open full sheet" style={{ background: 'none', border: 'none', opacity: 0.65, padding: 3 }}>
            <IconExpand size={13} />
          </button>
          <button type="button" className="tactile" onClick={onClose} title="Hide index card" style={{ background: 'none', border: 'none', opacity: 0.65, padding: 3 }}>
            <IconClose size={13} />
          </button>
        </div>

        <div
          key={stampId}
          className={`font-type ${stampId > 0 ? 'stamp-pop' : ''}`}
          style={{
            padding: '6px 18px',
            height: 92,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            fontSize: 12.5,
            lineHeight: 1.48,
            color: isDark ? '#ede4d3' : '#23201c',
            opacity: 0.85,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {previewLines.length === 0 ? (
            <span className="font-ui" style={{ opacity: 0.45, fontSize: 11 }}>
              Jot a quick line below…
            </span>
          ) : (
            previewLines.map((l, i) => (
              <div key={i} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {l}
              </div>
            ))
          )}
        </div>

        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 3 }}>
          <input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              soundEngine.play(e.target.value.endsWith(' ') ? 'space' : 'key');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Quick line + Enter…"
            className="font-ui"
            style={{
              width: '100%',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)',
              border: `1px solid ${isDark ? 'rgba(212,180,115,0.28)' : 'rgba(35,32,28,0.18)'}`,
              color: isDark ? '#ede4d3' : '#23201c',
              borderRadius: 4,
              padding: '6px 10px',
              fontSize: 11.5,
              outline: 'none',
            }}
          />
        </div>
      </PaperSurface>
    </div>
  );
}
