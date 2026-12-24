'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  LetterBlock,
  LetterStyle,
  blockPlainText,
  getEffectiveInkHex,
  getPaper,
  getRibbon,
  uid,
} from '@/lib/types';
import { stableJitter, stableNoise } from '@/lib/paper';
import { DiagramBlock } from './DiagramBlock';
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconCopy,
  IconMic,
  IconRotate,
  IconTrash,
} from '../Icons';

function InkedText({
  text,
  style,
  inkHex,
  struckIndices,
  revealCount,
  wetTail = false,
  seedOffset = 0,
}: {
  text: string;
  style: LetterStyle;
  inkHex: string;
  struckIndices?: number[];
  revealCount?: number;
  wetTail?: boolean;
  seedOffset?: number;
}) {
  const ribbon = getRibbon(style.ribbon);
  const struck = struckIndices?.length ? new Set(struckIndices) : null;
  const shown = typeof revealCount === 'number' ? text.slice(0, revealCount) : text;

  if (style.ribbon === 'clean' && !struck && typeof revealCount !== 'number' && !wetTail) {
    return <span style={{ color: inkHex }}>{shown}</span>;
  }

  const renderGlyph = (ch: string, idx: number, totalShown: number) => {
    const n = stableNoise(idx, seedOffset);
    const opacity = Math.max(0.45, Math.min(1, ribbon.base - ribbon.variation * n));
    const jitterY = style.ribbon === 'clean' ? 0 : stableJitter(idx, seedOffset);
    const isLastRevealed = typeof revealCount === 'number' && idx === totalShown - 1;
    const isWet =
      (typeof revealCount === 'number' && idx >= Math.max(0, totalShown - 3)) ||
      (wetTail && idx === totalShown - 1 && !/\s/.test(ch));
    const isStruck = struck?.has(idx) ?? false;
    const cls = isLastRevealed ? 'glyph-hit wet-ink-char' : isWet ? 'wet-ink-char' : undefined;
    return (
      <span
        key={isWet ? `${idx}-${totalShown}` : idx}
        className={cls}
        style={{
          color: inkHex,
          opacity,
          display: jitterY !== 0 ? 'inline-block' : undefined,
          transform: jitterY !== 0 ? `translateY(${jitterY}px)` : undefined,
          textDecoration: isStruck ? 'line-through' : undefined,
          textDecorationColor: isStruck ? `${inkHex}d9` : undefined,
        }}
      >
        {ch}
      </span>
    );
  };

  // Group non-whitespace characters into nowrap word runs so browsers never break mid-word.
  const chars = [...shown];
  const nodes: React.ReactNode[] = [];
  let i = 0;
  while (i < chars.length) {
    if (chars[i] === '\n') {
      nodes.push(<br key={`br-${i}`} />);
      i++;
      continue;
    }
    if (/\s/.test(chars[i])) {
      nodes.push(renderGlyph(chars[i], i, chars.length));
      i++;
      continue;
    }
    const start = i;
    const wordGlyphs: React.ReactNode[] = [];
    while (i < chars.length && !/\s/.test(chars[i])) {
      wordGlyphs.push(renderGlyph(chars[i], i, chars.length));
      i++;
    }
    nodes.push(
      <span key={`w-${start}`} style={{ whiteSpace: 'nowrap' }}>
        {wordGlyphs}
      </span>,
    );
  }
  return <>{nodes}</>;
}

function AutoTextarea({
  value,
  onChange,
  onBlur,
  onKeyDown,
  placeholder,
  className,
  style,
  autoFocus = true,
  ariaLabel,
}: {
  value: string;
  onChange: (val: string) => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  autoFocus?: boolean;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const sync = () => {
      const el = ref.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [value, style?.fontSize]);

  return (
    <textarea
      ref={ref}
      autoFocus={autoFocus}
      aria-label={ariaLabel}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      className={className}
      style={{
        width: '100%',
        background: 'transparent',
        border: 'none',
        outline: 'none',
        resize: 'none',
        overflow: 'hidden',
        padding: 0,
        margin: 0,
        display: 'block',
        ...style,
      }}
    />
  );
}

export function LetterBlockView({
  block,
  style,
  darkMode = false,
  fontSize,
  index,
  total,
  revealCount,
  canVoiceEdit,
  onUpdate,
  onDelete,
  onMove,
  onVoiceEdit,
  onTextEditCommit,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  block: LetterBlock;
  style: LetterStyle;
  darkMode?: boolean;
  fontSize: number;
  index: number;
  total: number;
  revealCount?: number;
  canVoiceEdit: boolean;
  onUpdate: (next: LetterBlock) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
  onVoiceEdit: (block: LetterBlock) => void;
  onTextEditCommit?: (before: string, after: string) => void;
  onDragStart?: (index: number) => void;
  onDragOver?: (e: React.DragEvent, index: number) => void;
  onDrop?: (index: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editStartText, setEditStartText] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const isDark = darkMode || getPaper(style.paper).dark;
  const effectiveStyle: LetterStyle = isDark ? { ...style, paper: 'obsidian' } : style;
  const redHex = isDark ? '#e0765a' : '#b84a32';
  const brassHex = isDark ? '#d4b473' : '#8a6b32';
  const inkHex = block.accent === 'red' ? redHex : getEffectiveInkHex(effectiveStyle);
  const paper = { dark: Boolean(isDark) };
  const isRevealing = typeof revealCount === 'number' && revealCount < block.text.length;
  const hasRawDiff =
    Boolean(block.rawTranscript?.trim()) &&
    block.rawTranscript!.trim() !== blockPlainText(block).trim();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(blockPlainText(block));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard blocked.
    }
  };

  const handleRevertRaw = () => {
    if (!block.rawTranscript) return;
    onUpdate({
      id: block.id,
      kind: 'text',
      text: block.rawTranscript,
      rawTranscript: block.rawTranscript,
      aiComposed: false,
    });
    setShowRaw(false);
  };

  const actionBtnStyle: React.CSSProperties = {
    background: 'none',
    border: 'none',
    padding: '3px 5px',
    borderRadius: 4,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    fontSize: 10.5,
    color: paper.dark ? 'rgba(237,228,211,0.78)' : 'rgba(42,40,37,0.72)',
  };

  return (
    <div
      className="block-row"
      draggable={!editing}
      onDragStart={() => onDragStart?.(index)}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
        onDragOver?.(e, index);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        onDrop?.(index);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        marginBottom: block.kind === 'title' ? fontSize * 1.15 : fontSize * 0.9,
        borderTop: dragOver ? `2px solid ${redHex}` : '2px solid transparent',
        paddingTop: dragOver ? 4 : 0,
      }}
    >
      {/* Drag grip handle on left margin */}
      {hovered && !editing && !isRevealing && (
        <span
          className="no-print drag-grip"
          title="Drag to reorder block"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: -22,
            top: 2,
            fontSize: 13,
            color: inkHex,
            opacity: 0.35,
            cursor: 'grab',
            userSelect: 'none',
          }}
        >
          ⋮⋮
        </span>
      )}
      {/* Subtle hover action pill */}
      {hovered && !isRevealing && (
        <div
          className="no-print fade-in-up"
          style={{
            position: 'absolute',
            top: -22,
            right: 0,
            zIndex: 10,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: '2px 6px',
            borderRadius: 999,
            background: paper.dark ? 'rgba(28,26,30,0.88)' : 'rgba(247,242,232,0.9)',
            border: `1px solid ${paper.dark ? 'rgba(255,255,255,0.14)' : 'rgba(42,40,37,0.12)'}`,
            backdropFilter: 'blur(8px)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}
        >
          {hasRawDiff && (
            <>
              <button
                type="button"
                className="tactile"
                style={{ ...actionBtnStyle, color: redHex, fontWeight: 700 }}
                onClick={() => setShowRaw((s) => !s)}
                title="Compare with raw speech transcript"
              >
                {showRaw ? 'Hide raw' : 'Carbon'}
              </button>
              <button
                type="button"
                className="tactile"
                style={actionBtnStyle}
                onClick={handleRevertRaw}
                title="Revert to raw spoken words"
              >
                <IconRotate size={12} />
              </button>
            </>
          )}
          <button
            type="button"
            className="tactile"
            style={{ ...actionBtnStyle, color: block.accent === 'red' ? redHex : brassHex }}
            onClick={() => onUpdate({ ...block, accent: block.accent === 'red' ? 'black' : 'red' })}
            title="Switch ribbon color (black / terracotta red)"
          >
            ●
          </button>
          {canVoiceEdit && (
            <button
              type="button"
              className="tactile"
              style={actionBtnStyle}
              onClick={() => onVoiceEdit(block)}
              title="Edit this block by voice"
            >
              <IconMic size={12} />
            </button>
          )}
          {index > 0 && (
            <button type="button" className="tactile" style={actionBtnStyle} onClick={() => onMove(-1)} title="Move up">
              <IconArrowUp size={12} />
            </button>
          )}
          {index < total - 1 && (
            <button type="button" className="tactile" style={actionBtnStyle} onClick={() => onMove(1)} title="Move down">
              <IconArrowDown size={12} />
            </button>
          )}
          <button type="button" className="tactile" style={actionBtnStyle} onClick={handleCopy} title="Copy block">
            {copied ? <span className="copy-pop"><IconCheck size={12} /></span> : <IconCopy size={12} />}
          </button>
          <button type="button" className="tactile" style={actionBtnStyle} onClick={onDelete} title="Delete block">
            <IconTrash size={12} />
          </button>
        </div>
      )}

      {/* Block content */}
      {block.kind === 'title' && (
        <div style={{ textAlign: 'center', paddingTop: fontSize * 0.45, paddingBottom: fontSize * 0.15 }}>
          {editing ? (
            <input
              autoFocus
              value={block.text}
              onChange={(e) => onUpdate({ ...block, text: e.target.value })}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditing(false);
              }}
              className="font-type"
              style={{
                width: '100%',
                textAlign: 'center',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: inkHex,
                fontSize: fontSize * 1.45,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
              }}
            />
          ) : (
            <h2
              onClick={() => setEditing(true)}
              className="font-type"
              style={{
                margin: 0,
                fontSize: fontSize * 1.45,
                fontWeight: 400,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: inkHex,
                opacity: 0.92,
                textShadow: style.ribbon === 'clean' ? 'none' : `0 0 0.6px ${inkHex}4d`,
                cursor: 'text',
              }}
            >
              {(typeof revealCount === 'number' ? block.text.slice(0, revealCount) : block.text).toUpperCase() || ' '}
            </h2>
          )}
          <div
            className="font-type"
            style={{
              fontSize: fontSize * 0.88,
              color: inkHex,
              opacity: isRevealing ? 0 : 0.52,
              transition: 'opacity 0.25s ease',
              marginTop: 2,
              userSelect: 'none',
            }}
          >
            {'–'.repeat(Math.max(4, Math.min((block.text.length || 4) + 2, 36)))}
          </div>
        </div>
      )}

      {block.kind === 'text' && (
        editing ? (
          <AutoTextarea
            value={block.text}
            onChange={(val) => onUpdate({ ...block, text: val, struckIndices: undefined })}
            onBlur={() => {
              setEditing(false);
              if (block.aiComposed && editStartText && editStartText !== block.text) {
                onTextEditCommit?.(editStartText, block.text);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setEditing(false);
                if (block.aiComposed && editStartText && editStartText !== block.text) {
                  onTextEditCommit?.(editStartText, block.text);
                }
              }
            }}
            className="font-type"
            style={{
              fontSize,
              lineHeight: 1.56,
              color: inkHex,
            }}
          />
        ) : (
          <p
            onClick={() => {
              setEditStartText(block.text);
              setEditing(true);
            }}
            className="font-type"
            style={{
              margin: 0,
              fontSize,
              lineHeight: 1.56,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'break-word',
              textShadow: style.ribbon === 'clean' ? 'none' : `0 0 0.55px ${inkHex}44`,
              cursor: 'text',
            }}
          >
            <InkedText
              text={block.text}
              style={effectiveStyle}
              inkHex={inkHex}
              struckIndices={block.struckIndices}
              revealCount={revealCount}
              wetTail={index === total - 1}
              seedOffset={index + 1}
            />
          </p>
        )
      )}

      {block.kind === 'quote' && (
        <blockquote
          style={{
            margin: 0,
            paddingLeft: fontSize * 1.1,
            borderLeft: `2px solid ${inkHex}55`,
          }}
        >
          {editing ? (
            <AutoTextarea
              value={block.text}
              onChange={(val) => onUpdate({ ...block, text: val })}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
              }}
              className="font-brand"
              style={{
                fontSize: fontSize * 1.12,
                fontStyle: 'italic',
                lineHeight: 1.55,
                color: inkHex,
              }}
            />
          ) : (
            <div
              onClick={() => setEditing(true)}
              className="font-brand"
              style={{
                fontSize: fontSize * 1.12,
                fontStyle: 'italic',
                lineHeight: 1.55,
                color: inkHex,
                opacity: 0.9,
                whiteSpace: 'pre-wrap',
                cursor: 'text',
              }}
            >
              {block.text}
            </div>
          )}
        </blockquote>
      )}

      {block.kind === 'code' && (
        <div
          style={{
            position: 'relative',
            borderLeft: `3px solid ${brassHex}`,
            background: paper.dark ? 'rgba(255,255,255,0.045)' : 'rgba(35,32,28,0.045)',
            borderRadius: '0 6px 6px 0',
            padding: '10px 14px',
          }}
        >
          <div
            className="no-print"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
              fontSize: 10.5,
              opacity: 0.65,
              color: inkHex,
            }}
          >
            <input
              value={block.language ?? 'text'}
              onChange={(e) => onUpdate({ ...block, language: e.target.value })}
              aria-label="Code language"
              className="font-ui"
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                fontSize: 10,
                fontWeight: 700,
                width: 90,
                color: inkHex,
              }}
            />
            <button
              type="button"
              className="tactile"
              onClick={handleCopy}
              style={{
                background: 'none',
                border: 'none',
                color: brassHex,
                fontSize: 10.5,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              {copied ? <span className="copy-pop"><IconCheck size={12} /></span> : <IconCopy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {editing ? (
            <AutoTextarea
              value={block.text}
              onChange={(val) => onUpdate({ ...block, text: val })}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const next = `${block.text.slice(0, start)}  ${block.text.slice(end)}`;
                  onUpdate({ ...block, text: next });
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = start + 2;
                  });
                }
              }}
              className="font-ui"
              style={{
                fontSize: fontSize * 0.88,
                lineHeight: 1.5,
                color: inkHex,
                whiteSpace: 'pre',
              }}
            />
          ) : (
            <pre
              onClick={() => setEditing(true)}
              className="font-ui"
              style={{
                margin: 0,
                fontSize: fontSize * 0.88,
                lineHeight: 1.5,
                color: inkHex,
                overflowX: 'auto',
                cursor: 'text',
              }}
            >
              {block.text || 'Click to write code…'}
            </pre>
          )}
        </div>
      )}

      {block.kind === 'table' && (() => {
        const cols = block.columns ?? ['Column'];
        const rows = block.rows ?? [];
        const updateHeader = (c: number, val: string) => {
          onUpdate({ ...block, columns: cols.map((h, i) => (i === c ? val : h)) });
        };
        const updateCell = (r: number, c: number, val: string) => {
          onUpdate({
            ...block,
            rows: rows.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row)),
          });
        };
        const addRow = () => onUpdate({ ...block, rows: [...rows, cols.map(() => '')] });
        const addCol = () =>
          onUpdate({
            ...block,
            columns: [...cols, `Col ${cols.length + 1}`],
            rows: rows.map((r) => [...r, '']),
          });
        const removeRow = (r: number) => onUpdate({ ...block, rows: rows.filter((_, ri) => ri !== r) });

        return (
          <div style={{ marginTop: 6, marginBottom: 4 }}>
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  borderTop: `1.3px solid ${inkHex}a8`,
                }}
              >
                <thead>
                  <tr className="row-in" style={{ borderBottom: `1.3px solid ${inkHex}a8` }}>
                    {cols.map((col, ci) => (
                      <th
                        key={ci}
                        style={{
                          padding: '7px 10px',
                          textAlign: 'left',
                          borderLeft: ci > 0 ? `0.8px solid ${inkHex}50` : undefined,
                        }}
                      >
                        <input
                          value={col}
                          onChange={(e) => updateHeader(ci, e.target.value)}
                          aria-label={`Column ${ci + 1}`}
                          className="font-ui"
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            color: inkHex,
                            fontSize: fontSize * 0.78,
                            fontWeight: 700,
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                          }}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr
                      key={ri}
                      className="row-in"
                      style={{
                        borderBottom: `0.7px solid ${inkHex}42`,
                        animationDelay: `${ri * 0.08}s`,
                      }}
                    >
                      {cols.map((_, ci) => (
                        <td
                          key={ci}
                          style={{
                            padding: '6px 10px',
                            borderLeft: ci > 0 ? `0.8px solid ${inkHex}48` : undefined,
                            position: 'relative',
                            verticalAlign: 'top',
                          }}
                        >
                          <AutoTextarea
                            autoFocus={false}
                            value={row[ci] ?? ''}
                            onChange={(val) => updateCell(ri, ci, val)}
                            ariaLabel={`Row ${ri + 1} column ${ci + 1}`}
                            className="font-type"
                            style={{
                              color: inkHex,
                              opacity: 0.88,
                              fontSize: fontSize * 0.88,
                              lineHeight: 1.4,
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'anywhere',
                            }}
                          />
                          {hovered && ci === cols.length - 1 && rows.length > 1 && (
                            <button
                              type="button"
                              className="no-print"
                              onClick={() => removeRow(ri)}
                              title="Remove row"
                              style={{
                                position: 'absolute',
                                right: 2,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                background: 'none',
                                border: 'none',
                                fontSize: 11,
                                opacity: 0.45,
                                color: inkHex,
                              }}
                            >
                              ×
                            </button>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hovered && (
              <div className="no-print" style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 11, opacity: 0.6 }}>
                <button type="button" onClick={addRow} style={{ background: 'none', border: 'none', color: inkHex, textDecoration: 'underline' }}>
                  + Row
                </button>
                <button type="button" onClick={addCol} style={{ background: 'none', border: 'none', color: inkHex, textDecoration: 'underline' }}>
                  + Column
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {block.kind === 'checklist' && (() => {
        const items = block.items ?? [];
        const updateItem = (id: string, patch: Partial<{ text: string; checked: boolean }>) => {
          onUpdate({ ...block, items: items.map((it) => (it.id === id ? { ...it, ...patch } : it)) });
        };
        const addAfter = (idx: number) => {
          const next = [...items];
          next.splice(idx + 1, 0, { id: uid(), text: '', checked: false });
          onUpdate({ ...block, items: next });
        };
        const removeItem = (id: string) => {
          if (items.length <= 1) return onDelete();
          onUpdate({ ...block, items: items.filter((it) => it.id !== id) });
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.map((item, idx) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => updateItem(item.id, { checked: !item.checked })}
                  className="font-ui tactile"
                  aria-label={item.checked ? 'Mark incomplete' : 'Mark complete'}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '2px 0 0',
                    fontSize: fontSize * 0.9,
                    fontWeight: 700,
                    lineHeight: 1.48,
                    color: item.checked ? (paper.dark ? '#7ca2f0' : '#1f338c') : `${inkHex}88`,
                    flexShrink: 0,
                  }}
                >
                  <span key={String(item.checked)} className="check-pop">
                    {item.checked ? '[x]' : '[ ]'}
                  </span>
                </button>
                <AutoTextarea
                  autoFocus={false}
                  value={item.text}
                  placeholder="Write an item…"
                  ariaLabel={`Checklist item ${idx + 1}`}
                  onChange={(val) => updateItem(item.id, { text: val })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      addAfter(idx);
                    } else if (e.key === 'Backspace' && item.text === '' && items.length > 1) {
                      e.preventDefault();
                      removeItem(item.id);
                    }
                  }}
                  className="font-type"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize,
                    lineHeight: 1.48,
                    color: inkHex,
                    opacity: item.checked ? 0.55 : 0.92,
                    textDecoration: item.checked ? 'line-through' : 'none',
                  }}
                />
              </div>
            ))}
          </div>
        );
      })()}

      {block.kind === 'diagram' && (
        <DiagramBlock
          block={block}
          inkHex={inkHex}
          fontSize={fontSize}
          onChange={onUpdate}
        />
      )}

      {/* Carbon copy raw transcript peek */}
      {showRaw && block.rawTranscript && (
        <div
          className="no-print fade-in-up"
          style={{
            marginTop: 6,
            padding: '8px 12px',
            borderRadius: 4,
            background: paper.dark ? 'rgba(92,118,176,0.12)' : 'rgba(65,92,148,0.08)',
            border: `1px dashed ${paper.dark ? 'rgba(136,162,216,0.35)' : 'rgba(65,92,148,0.3)'}`,
            fontSize: 12,
            color: paper.dark ? '#b9ccf2' : '#2d4575',
          }}
        >
          <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 3, fontWeight: 600 }}>
            Carbon copy · original speech
          </div>
          <div className="font-ui" style={{ opacity: 0.9 }}>{block.rawTranscript}</div>
        </div>
      )}
    </div>
  );
}
