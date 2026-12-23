'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { LetterBlock, uid } from '@/lib/types';
import { soundEngine } from '@/lib/audio';

export interface SlashOption {
  cmd: string;
  label: string;
  desc: string;
  create: () => LetterBlock;
}

export const SLASH_OPTIONS: SlashOption[] = [
  { cmd: '/title', label: 'Title', desc: 'Centered heading', create: () => ({ id: uid(), kind: 'title', text: 'Untitled' }) },
  {
    cmd: '/table',
    label: 'Table',
    desc: 'Ruled editable table',
    create: () => ({ id: uid(), kind: 'table', text: '', columns: ['Item', 'Notes', 'Status'], rows: [['', '', '']] }),
  },
  {
    cmd: '/code',
    label: 'Code block',
    desc: 'Monospace + copy button',
    create: () => ({ id: uid(), kind: 'code', language: 'ts', text: '' }),
  },
  {
    cmd: '/todo',
    label: 'Checklist',
    desc: 'Typewriter [ ] / [x]',
    create: () => ({ id: uid(), kind: 'checklist', text: '', items: [{ id: uid(), text: '', checked: false }] }),
  },
  {
    cmd: '/quote',
    label: 'Quote',
    desc: 'Fraunces italic epigraph',
    create: () => ({ id: uid(), kind: 'quote', text: 'The umbra is where the contrast sharpens.' }),
  },
  {
    cmd: '/diagram',
    label: 'Diagram',
    desc: 'Hand-drawn SVG flowchart',
    create: () => ({
      id: uid(),
      kind: 'diagram',
      text: 'Flow',
      nodes: [
        { id: 'a', label: 'Pencil draft', shape: 'ellipse' },
        { id: 'b', label: 'Iron-gall ink', shape: 'box' },
        { id: 'c', label: 'Sheet', shape: 'ellipse' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    }),
  },
];

export function SlashMenu({
  bottomPx,
  onSelect,
  onClose,
}: {
  bottomPx: number;
  onSelect: (block: LetterBlock) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const items = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SLASH_OPTIONS;
    return SLASH_OPTIONS.filter(
      (opt) => opt.cmd.includes(q) || opt.label.toLowerCase().includes(q) || opt.desc.toLowerCase().includes(q),
    );
  }, [filter]);

  useEffect(() => {
    setActiveIdx(0);
  }, [filter]);

  // Capture-phase Escape prevents LetterView's window listener from exiting to Tray.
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) setActiveIdx((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setActiveIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = items[activeIdx];
      if (chosen) {
        soundEngine.play('clip');
        onSelect(chosen.create());
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <>
      <div
        className="no-print"
        onClick={onClose}
        aria-hidden="true"
        style={{ position: 'fixed', inset: 0, zIndex: 33 }}
      />
      <div
        className="no-print menu-pop"
        role="dialog"
        aria-label="Insert block"
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          bottom: bottomPx,
          zIndex: 34,
          width: 'min(404px, 92vw)',
          padding: 9,
          borderRadius: 11,
          background: 'rgba(26,22,20,0.97)',
          border: '1px solid rgba(212,180,115,0.34)',
          boxShadow: '0 22px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,244,218,0.08)',
          color: '#efe8db',
        }}
      >
        <input
          autoFocus
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Filter blocks… (↑↓ Enter)"
          className="font-ui"
          style={{
            width: '100%',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(212,180,115,0.22)',
            borderRadius: 6,
            padding: '7px 10px',
            fontSize: 12,
            color: '#efe8db',
            marginBottom: 6,
            outline: 'none',
          }}
        />
        {items.length === 0 ? (
          <div className="font-ui" style={{ fontSize: 11.5, opacity: 0.55, padding: '8px 10px' }}>
            No matching block type.
          </div>
        ) : (
          items.map((opt, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={opt.cmd}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  soundEngine.play('clip');
                  onSelect(opt.create());
                  onClose();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 10,
                  padding: '8px 10px 8px 12px',
                  borderRadius: 6,
                  background: active ? 'rgba(212,180,115,0.16)' : 'none',
                  border: 'none',
                  borderLeft: active ? '2px solid #d4b473' : '2px solid transparent',
                  textAlign: 'left',
                  color: '#efe8db',
                  transition: 'background-color 0.14s ease, border-color 0.14s ease, padding-left 0.16s cubic-bezier(0.19, 1, 0.22, 1)',
                }}
              >
                <span className="font-ui" style={{ fontSize: 11.5, fontWeight: 600, color: '#e0765a', width: 68 }}>
                  {opt.cmd}
                </span>
                <span className="font-type" style={{ fontSize: 13.5 }}>{opt.label}</span>
                <span className="font-ui" style={{ fontSize: 10.5, opacity: 0.55, marginLeft: 'auto' }}>{opt.desc}</span>
              </button>
            );
          })
        )}
      </div>
    </>
  );
}
