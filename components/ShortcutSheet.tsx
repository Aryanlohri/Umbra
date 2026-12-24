'use client';

import React, { useEffect } from 'react';
import { IconClose } from './Icons';

const SHORTCUTS: [string, string][] = [
  ['Ctrl/Cmd + K', 'Open brass command palette'],
  ['Hold Space', 'Push-to-talk dictation (outside inputs)'],
  ['Type directly', 'Strike keys straight onto the paper'],
  ['/', 'Open keyboard-navigable block menu'],
  ['↑ ↓ ← → / Enter', 'Navigate and open sheets on the Tray'],
  ['Ctrl/Cmd + Shift + D', 'Drop obsidian ink / clear eclipse'],
  ['Ctrl/Cmd + Shift + R', 'Flip Black ↔ Terracotta Red ribbon'],
  ['Ctrl/Cmd + N', 'Roll in a fresh blank sheet'],
  ['Ctrl/Cmd + Z / Shift+Z', 'Undo / Redo'],
  ['Paste Markdown', 'Auto-converts headings, tables, code & todos'],
  ['?', 'Toggle this cheat sheet'],
  ['Esc', 'Close overlays / cancel reveal / back to Tray'],
];

const VOICE_COMMANDS: [string, string][] = [
  ['“make a table …”', 'Draft a live table (columns, rows, or 3 by 2)'],
  ['“write python code …”', 'Start a live code block with spoken syntax'],
  ['“make a checklist …”', 'Split spoken items into live checkboxes'],
  ['“draw a diagram A to B”', 'Sketch a live SVG flowchart on paper'],
  ['“add a row …” / “check off …”', 'Mutate the latest table or checklist live'],
  ['“connect A to B” / “add step …”', 'Edit the latest SVG diagram hands-free'],
  ['“calculate 15% of 4,200”', 'Evaluate math or type trailing “=” in prose'],
  ['“turn that into a checklist”', 'Convert the latest block in place'],
  ['“add a quote …”', 'Insert an italic pull quote block'],
  ['“red ribbon” / “black ribbon”', 'Switch woven ribbon band'],
  ['“drop ink” / “clear eclipse”', 'Trigger ink-spread dark / light mode'],
  ['“margin note: …”', 'Pin a slanted note in the right gutter'],
  ['“new heading …”', 'Insert a centered title block'],
  ['“undo that” / “redo”', 'Step through edit history'],
  ['“fresh sheet”', 'Roll in a new blank sheet'],
];

export function ShortcutSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      className="no-print backdrop-fade-in"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        background: 'rgba(10,8,7,0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop paper-scroll dark"
        style={{
          width: 'min(560px, 94vw)',
          maxHeight: '86vh',
          overflowY: 'auto',
          borderRadius: 12,
          padding: 26,
          background: '#1c1816',
          border: '1px solid rgba(212,180,115,0.34)',
          boxShadow: '0 28px 68px rgba(0,0,0,0.65)',
          color: '#efe8db',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div>
            <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#d4b473', opacity: 0.8 }}>
              Quick guide
            </div>
            <h3 className="font-brand" style={{ margin: '2px 0 0', fontSize: 30, fontWeight: 400, fontStyle: 'italic', color: '#f4e3bb' }}>
              Desk reference
            </h3>
          </div>
          <button type="button" className="tactile" onClick={onClose} aria-label="Close cheat sheet" style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.72, padding: 4 }}>
            <IconClose size={17} />
          </button>
        </div>

        <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473', marginBottom: 10 }}>
          Keyboard
        </div>
        <div style={{ display: 'grid', gap: 9, marginBottom: 22 }}>
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12 }}>
              <span style={{ minWidth: 182 }}>
                <kbd className="font-ui keycap-pill" style={{ fontSize: 10.5 }}>{key}</kbd>
              </span>
              <span className="font-type" style={{ opacity: 0.84 }}>{desc}</span>
            </div>
          ))}
        </div>

        <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473', marginBottom: 10 }}>
          Hands-free voice commands
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {VOICE_COMMANDS.map(([phrase, desc]) => (
            <div key={phrase} style={{ display: 'flex', alignItems: 'baseline', gap: 14, fontSize: 12 }}>
              <span className="font-ui" style={{ minWidth: 204, color: '#e0765a', fontSize: 11 }}>{phrase}</span>
              <span className="font-type" style={{ opacity: 0.84 }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
