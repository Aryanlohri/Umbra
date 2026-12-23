'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { UmbraLetter, letterTitle } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { IconSearch } from './Icons';

export interface PaletteCommand {
  id: string;
  group: 'Actions' | 'Sheets';
  label: string;
  hint?: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

export function CommandPalette({
  letters,
  commands,
  onOpenLetter,
  onClose,
}: {
  letters: UmbraLetter[];
  commands: PaletteCommand[];
  onOpenLetter: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const items = useMemo<PaletteCommand[]>(() => {
    const activeSheets: PaletteCommand[] = letters
      .filter((l) => !l.deletedAt)
      .slice(0, 40)
      .map((l) => ({
        id: `sheet-${l.id}`,
        group: 'Sheets',
        label: l.blocks.length === 0 ? 'Blank sheet' : letterTitle(l),
        hint: l.tags?.length ? l.tags.map((t) => `#${t}`).join(' ') : undefined,
        keywords: `${letterTitle(l)} ${(l.tags ?? []).join(' ')}`,
        run: () => onOpenLetter(l.id),
      }));

    const all = [...commands, ...activeSheets];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((it) =>
      `${it.label} ${it.hint ?? ''} ${it.keywords ?? ''} ${it.group}`.toLowerCase().includes(q),
    );
  }, [commands, letters, onOpenLetter, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  // Capture-phase Escape prevents underlying editor listeners from navigating away.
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

  const execute = (item: PaletteCommand | undefined) => {
    if (!item) return;
    soundEngine.play('clip');
    onClose();
    item.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) setActiveIdx((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setActiveIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      execute(items[activeIdx]);
    }
  };

  let lastGroup: string | null = null;

  return (
    <div
      className="no-print backdrop-fade-in"
      onClick={onClose}
      role="dialog"
      aria-label="Command palette"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(10,8,7,0.56)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '12vh 16px 24px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop"
        style={{
          width: 'min(540px, 96vw)',
          maxHeight: '72vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#1c1816',
          border: '1px solid rgba(212,180,115,0.36)',
          boxShadow: '0 28px 72px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,244,218,0.08)',
          color: '#efe8db',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid rgba(212,180,115,0.18)',
          }}
        >
          <IconSearch size={15} className="opacity-65" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to sheet or run a desk command…"
            className="font-ui desk-input-dark"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 13,
              color: '#f4eee2',
            }}
          />
          <kbd className="font-ui keycap-pill" style={{ fontSize: 10 }}>
            Esc
          </kbd>
        </div>

        <div className="paper-scroll dark" style={{ overflowY: 'auto', padding: 8 }}>
          {items.length === 0 ? (
            <div className="font-ui" style={{ padding: '18px 12px', fontSize: 12, opacity: 0.56, textAlign: 'center' }}>
              No matching sheets or commands.
            </div>
          ) : (
            items.map((item, idx) => {
              const showHeader = item.group !== lastGroup;
              lastGroup = item.group;
              const active = idx === activeIdx;
              return (
                <React.Fragment key={item.id}>
                  {showHeader && (
                    <div
                      className="font-ui"
                      style={{
                        fontSize: 9.5,
                        letterSpacing: '0.18em',
                        textTransform: 'uppercase',
                        color: '#d4b473',
                        opacity: 0.72,
                        padding: idx === 0 ? '4px 10px 4px' : '10px 10px 4px',
                      }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => execute(item)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 7,
                      border: 'none',
                      borderLeft: active ? '2px solid #d4b473' : '2px solid transparent',
                      background: active ? 'rgba(212,180,115,0.16)' : 'transparent',
                      color: active ? '#f6e7c2' : '#efe8db',
                      textAlign: 'left',
                      transition: 'background-color 0.12s ease, border-color 0.12s ease',
                    }}
                  >
                    <span className="font-type" style={{ fontSize: 13.5, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
                    {item.hint && (
                      <span className="font-ui" style={{ fontSize: 10.5, color: '#e0765a', opacity: 0.85, flexShrink: 0 }}>
                        {item.hint}
                      </span>
                    )}
                    {item.shortcut && (
                      <kbd className="font-ui keycap-pill" style={{ fontSize: 9.5, padding: '1px 6px', flexShrink: 0 }}>
                        {item.shortcut}
                      </kbd>
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
