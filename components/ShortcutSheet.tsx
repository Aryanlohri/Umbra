'use client';

import React from 'react';
import { IconClose } from './Icons';

const SHORTCUTS: [string, string][] = [
  ['Hold Space', 'Push-to-talk dictation (outside inputs)'],
  ['Type directly', 'Strike keys straight onto the paper'],
  ['/', 'Open keyboard-navigable block menu'],
  ['Ctrl/Cmd + Shift + D', 'Drop obsidian ink / clear eclipse'],
  ['Ctrl/Cmd + Shift + R', 'Flip Black ↔ Terracotta Red ribbon'],
  ['Ctrl/Cmd + N', 'Roll in a fresh blank sheet'],
  ['Ctrl/Cmd + Z / Shift+Z', 'Undo / Redo'],
  ['Paste Markdown', 'Auto-converts headings, tables, code & todos'],
  ['?', 'Toggle this cheat sheet'],
  ['Esc', 'Close overlays / cancel reveal / back to Tray'],
];

const VOICE_COMMANDS: [string, string][] = [
  ['“red ribbon” / “black ribbon”', 'Switch woven ribbon band'],
  ['“drop ink” / “clear eclipse”', 'Trigger ink-spread dark / light mode'],
  ['“margin note: …”', 'Pin a slanted note in the right gutter'],
  ['“new heading …”', 'Insert a centered title block'],
  ['“undo that” / “redo”', 'Step through edit history'],
  ['“fresh sheet”', 'Roll in a new blank sheet'],
];

export function ShortcutSheet({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="no-print"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        background: 'rgba(10,8,7,0.52)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fade-in-up"
        style={{
          width: 'min(540px, 94vw)',
          maxHeight: '86vh',
          overflowY: 'auto',
          borderRadius: 12,
          padding: 24,
          background: '#1c1816',
          border: '1px solid rgba(212,180,115,0.34)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          color: '#efe8db',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 className="font-brand" style={{ margin: 0, fontSize: 28, fontWeight: 400, fontStyle: 'italic', color: '#f0daa6' }}>
            Desk reference
          </h3>
          <button type="button" onClick={onClose} aria-label="Close cheat sheet" style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.7 }}>
            <IconClose size={17} />
          </button>
        </div>

        <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473', marginBottom: 8 }}>
          Keyboard
        </div>
        <div style={{ display: 'grid', gap: 7, marginBottom: 20 }}>
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'baseline', gap: 14, fontSize: 12 }}>
              <code className="font-ui" style={{ minWidth: 168, color: '#e0765a', fontSize: 11 }}>{key}</code>
              <span className="font-type" style={{ opacity: 0.82 }}>{desc}</span>
            </div>
          ))}
        </div>

        <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473', marginBottom: 8 }}>
          Hands-free voice commands
        </div>
        <div style={{ display: 'grid', gap: 7 }}>
          {VOICE_COMMANDS.map(([phrase, desc]) => (
            <div key={phrase} style={{ display: 'flex', alignItems: 'baseline', gap: 14, fontSize: 12 }}>
              <span className="font-ui" style={{ minWidth: 190, color: '#f0daa6', fontSize: 11 }}>{phrase}</span>
              <span className="font-type" style={{ opacity: 0.82 }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
