'use client';

import React, { useState } from 'react';
import { LetterBlock, LetterSnapshot, blockPlainText } from '@/lib/types';
import { IconClose } from './Icons';

export function HistoryDrawer({
  snapshots,
  currentBlocks,
  onSaveCheckpoint,
  onRestore,
  onClose,
}: {
  snapshots: LetterSnapshot[];
  currentBlocks: LetterBlock[];
  onSaveCheckpoint: (reason: string) => void;
  onRestore: (snapshot: LetterSnapshot) => void;
  onClose: () => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, snapshots.length - 1));
  const selected = snapshots[selectedIdx];

  return (
    <div
      className="no-print"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 42,
        background: 'rgba(10,8,7,0.48)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="fade-in-up"
        style={{
          width: 'min(390px, 94vw)',
          height: '100%',
          background: '#1c1816',
          borderLeft: '1px solid rgba(212,180,115,0.28)',
          color: '#efe8db',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxShadow: '-14px 0 42px rgba(0,0,0,0.55)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473' }}>
              Revision timeline
            </div>
            <h3 className="font-brand" style={{ margin: '2px 0 0', fontSize: 26, fontWeight: 400 }}>
              History
            </h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close history" style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.7 }}>
            <IconClose size={17} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSaveCheckpoint('Manual checkpoint')}
          className="font-ui"
          style={{
            padding: '8px 14px',
            borderRadius: 6,
            background: 'rgba(212,180,115,0.16)',
            border: '1px solid rgba(212,180,115,0.4)',
            color: '#f0daa6',
            fontSize: 11.5,
          }}
        >
          + Save checkpoint ({currentBlocks.length} blocks)
        </button>

        {snapshots.length === 0 ? (
          <p className="font-ui" style={{ fontSize: 12, opacity: 0.6, lineHeight: 1.6 }}>
            No snapshots yet. Umbra automatically saves checkpoints before AI rewrites, Voice Edits, and restores — or tap above anytime.
          </p>
        ) : (
          <>
            <div>
              <div className="font-ui" style={{ fontSize: 10.5, opacity: 0.6, marginBottom: 6 }}>
                Scrub snapshot {selectedIdx + 1} of {snapshots.length}
              </div>
              <input
                type="range"
                min={0}
                max={snapshots.length - 1}
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#d4b473' }}
              />
            </div>

            {selected && (
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  borderRadius: 8,
                  padding: 14,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(212,180,115,0.18)',
                }}
              >
                <div className="font-ui" style={{ fontSize: 10.5, color: '#e0765a', marginBottom: 2 }}>
                  {selected.reason}
                </div>
                <div className="font-ui" style={{ fontSize: 10, opacity: 0.52, marginBottom: 12 }}>
                  {new Date(selected.savedAt).toLocaleString()} · {selected.blocks.length} blocks
                </div>
                <div className="font-type" style={{ fontSize: 12.5, lineHeight: 1.55, opacity: 0.86, whiteSpace: 'pre-wrap' }}>
                  {selected.blocks.map(blockPlainText).filter(Boolean).join('\n\n').slice(0, 1400) || '(Blank sheet)'}
                </div>
              </div>
            )}

            {selected && (
              <button
                type="button"
                onClick={() => onRestore(selected)}
                className="font-ui"
                style={{
                  padding: '9px 14px',
                  borderRadius: 6,
                  border: 'none',
                  background: '#b84a32',
                  color: '#fff6ee',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Restore this version
              </button>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
