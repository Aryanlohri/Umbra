'use client';

import React, { useEffect, useState } from 'react';
import { LetterBlock, LetterSnapshot, blockPlainText } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { IconClose } from './Icons';

function snapshotChars(blocks: LetterBlock[]): number {
  return blocks.map(blockPlainText).join('').length;
}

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
  const currentCount = snapshotChars(currentBlocks);
  const selectedDelta = selected ? snapshotChars(selected.blocks) - currentCount : 0;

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
        zIndex: 42,
        background: 'rgba(10,8,7,0.52)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="drawer-slide-in"
        style={{
          width: 'min(410px, 94vw)',
          height: '100%',
          background: '#1c1816',
          borderLeft: '1px solid rgba(212,180,115,0.28)',
          color: '#efe8db',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxShadow: '-18px 0 50px rgba(0,0,0,0.58)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d4b473' }}>
              Revision timeline
            </div>
            <h3 className="font-brand" style={{ margin: '2px 0 0', fontSize: 28, fontWeight: 400, fontStyle: 'italic' }}>
              History
            </h3>
          </div>
          <button type="button" className="tactile" onClick={onClose} aria-label="Close history" style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.72, padding: 4 }}>
            <IconClose size={17} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.play('clip');
            onSaveCheckpoint('Manual checkpoint');
          }}
          className="font-ui tactile"
          style={{
            padding: '9px 14px',
            borderRadius: 6,
            background: 'rgba(212,180,115,0.14)',
            border: '1px solid rgba(212,180,115,0.4)',
            color: '#f0daa6',
            fontSize: 11.5,
          }}
        >
          + Save checkpoint ({currentBlocks.length} blocks)
        </button>

        {snapshots.length === 0 ? (
          <p className="font-ui" style={{ fontSize: 12, opacity: 0.6, lineHeight: 1.65 }}>
            No snapshots yet. Umbra automatically saves checkpoints before AI rewrites, Voice Edits, Markdown pastes, and restores — or click above anytime.
          </p>
        ) : (
          <>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="font-ui" style={{ fontSize: 10.5, opacity: 0.62 }}>
                  Snapshot {selectedIdx + 1} of {snapshots.length}
                </span>
                <span
                  className="font-ui"
                  style={{
                    fontSize: 10,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background: selectedDelta === 0 ? 'rgba(255,255,255,0.06)' : selectedDelta > 0 ? 'rgba(134,191,134,0.16)' : 'rgba(224,118,90,0.18)',
                    color: selectedDelta === 0 ? 'rgba(239,232,219,0.58)' : selectedDelta > 0 ? '#a8dca8' : '#f2aa97',
                  }}
                >
                  {selectedDelta === 0 ? 'same length' : `${selectedDelta > 0 ? '+' : ''}${selectedDelta} chars vs now`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={snapshots.length - 1}
                value={selectedIdx}
                onChange={(e) => {
                  setSelectedIdx(Number(e.target.value));
                  soundEngine.play('clip');
                }}
                style={{ width: '100%', accentColor: '#d4b473' }}
              />
              {/* Clickable timeline ticks */}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 8 }}>
                {snapshots.map((snap, i) => (
                  <button
                    key={snap.id}
                    type="button"
                    onClick={() => {
                      setSelectedIdx(i);
                      soundEngine.play('clip');
                    }}
                    title={`${snap.reason} · ${new Date(snap.savedAt).toLocaleTimeString()}`}
                    aria-label={`Select snapshot ${i + 1}: ${snap.reason}`}
                    className="tactile"
                    style={{
                      width: i === selectedIdx ? 18 : 8,
                      height: 8,
                      borderRadius: 999,
                      padding: 0,
                      border: 'none',
                      background: i === selectedIdx ? '#d4b473' : 'rgba(212,180,115,0.28)',
                      transition: 'width 0.22s cubic-bezier(0.19, 1, 0.22, 1), background-color 0.2s ease',
                    }}
                  />
                ))}
              </div>
            </div>

            {selected && (
              <div
                key={selected.id}
                className="paper-scroll dark fade-in-up"
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  borderRadius: 8,
                  padding: 15,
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
                <div className="font-type" style={{ fontSize: 12.5, lineHeight: 1.55, opacity: 0.88, whiteSpace: 'pre-wrap' }}>
                  {selected.blocks.map(blockPlainText).filter(Boolean).join('\n\n').slice(0, 1400) || '(Blank sheet)'}
                </div>
              </div>
            )}

            {selected && (
              <button
                type="button"
                onClick={() => onRestore(selected)}
                className="font-ui tactile"
                style={{
                  padding: '10px 14px',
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
