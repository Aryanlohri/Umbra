'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LetterBlock, UmbraLetter, blockPlainText, letterTitle } from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { IconClose, IconSparkle } from './Icons';

interface ReplayLine {
  text: string;
  kind: LetterBlock['kind'];
  red: boolean;
}

const CANVAS_W = 720;
const CANVAS_H = 1280;

function wrapWords(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      if (!line) {
        line = w;
      } else if (line.length + 1 + w.length <= maxChars) {
        line += ` ${w}`;
      } else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function buildReplayLines(letter: UmbraLetter): ReplayLine[] {
  const lines: ReplayLine[] = [];
  for (const b of letter.blocks) {
    const red = b.accent === 'red';
    if (b.kind === 'title') {
      const wrapped = wrapWords((b.text || 'Untitled').toUpperCase(), 28);
      for (const t of wrapped) lines.push({ text: t, kind: 'title', red });
      lines.push({ text: '', kind: 'text', red: false });
    } else if (b.kind === 'quote') {
      const wrapped = wrapWords(`“${b.text}”`, 34);
      for (const t of wrapped) lines.push({ text: t, kind: 'quote', red });
      lines.push({ text: '', kind: 'text', red: false });
    } else if (b.kind === 'checklist') {
      for (const item of b.items ?? []) {
        const mark = item.checked ? '[x]' : '[ ]';
        const wrapped = wrapWords(`${mark} ${item.text}`, 36);
        for (const t of wrapped) lines.push({ text: t, kind: 'checklist', red });
      }
      lines.push({ text: '', kind: 'text', red: false });
    } else if (b.kind === 'table') {
      const cols = b.columns ?? [];
      if (cols.length) lines.push({ text: cols.join('  |  '), kind: 'table', red });
      if (cols.length) lines.push({ text: '—'.repeat(Math.min(34, cols.join(' | ').length + 4)), kind: 'table', red: false });
      for (const row of b.rows ?? []) {
        lines.push({ text: row.join('  |  '), kind: 'table', red });
      }
      lines.push({ text: '', kind: 'text', red: false });
    } else if (b.kind === 'code') {
      const head = `// ${b.language || 'code'}`;
      lines.push({ text: head, kind: 'code', red: false });
      for (const rawLine of (b.text || '').split('\n')) {
        for (const t of wrapWords(rawLine, 40)) lines.push({ text: t, kind: 'code', red: false });
      }
      lines.push({ text: '', kind: 'text', red: false });
    } else if (b.kind === 'diagram') {
      lines.push({ text: `◈ ${b.text || 'Diagram'}`, kind: 'diagram', red: true });
      const chain = (b.nodes ?? []).map((n) => (n.shape === 'diamond' ? `<${n.label}>` : `[${n.label}]`)).join(' → ');
      for (const t of wrapWords(chain, 36)) lines.push({ text: t, kind: 'diagram', red: false });
      lines.push({ text: '', kind: 'text', red: false });
    } else {
      const wrapped = wrapWords(blockPlainText(b), 38);
      for (const t of wrapped) lines.push({ text: t, kind: 'text', red });
      lines.push({ text: '', kind: 'text', red: false });
    }
  }
  while (lines.length && lines[lines.length - 1].text === '') lines.pop();
  if (!lines.length) {
    lines.push({ text: 'Speak into live graphite pencil.', kind: 'text', red: false });
    lines.push({ text: 'Strike cleanly into iron-gall ink.', kind: 'text', red: true });
  }
  return lines;
}

export function ReplayModal({
  letter,
  folioNo,
  darkMode,
  onClose,
}: {
  letter: UmbraLetter;
  folioNo: number;
  darkMode: boolean;
  onClose: () => void;
}) {
  const lines = useMemo(() => buildReplayLines(letter), [letter]);
  const totalChars = useMemo(() => Math.max(1, lines.reduce((sum, l) => sum + l.text.length + 1, 0)), [lines]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const spoolAngleRef = useRef(0);
  const bellWaveRef = useRef(0);
  const prevLineRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4 | 8>(2);
  const [soundOn, setSoundOn] = useState(true);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [recording, setRecording] = useState(false);
  const [exportNote, setExportNote] = useState('');

  const canRecordVideo = typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined';

  // Capture-phase Escape isolation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const drawFrame = useCallback(
    (charCount: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bgDesk = darkMode ? '#1e1814' : '#ede6d8';
      const paperBg = darkMode ? '#161419' : '#f4eee2';
      const ink = darkMode ? '#ede4d3' : '#23201c';
      const red = darkMode ? '#e0765a' : '#b84a32';
      const brass = darkMode ? '#d4b473' : '#9b7938';

      // Smoked walnut / linen backdrop
      ctx.fillStyle = bgDesk;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle woodgrain lines or light vignette
      ctx.strokeStyle = darkMode ? 'rgba(255,224,186,0.03)' : 'rgba(92,74,44,0.04)';
      ctx.lineWidth = 2;
      for (let x = 0; x < CANVAS_W; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 12, CANVAS_H);
        ctx.stroke();
      }

      // Soft warm lamp glow at top
      const lamp = ctx.createRadialGradient(CANVAS_W / 2, 160, 20, CANVAS_W / 2, 240, 560);
      lamp.addColorStop(0, darkMode ? 'rgba(212,180,115,0.2)' : 'rgba(255,250,235,0.6)');
      lamp.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Back shadow sheet
      ctx.save();
      ctx.translate(CANVAS_W / 2 + 8, 560);
      ctx.rotate(-0.022);
      ctx.fillStyle = darkMode ? '#100d12' : '#ddd4c3';
      ctx.fillRect(-306, -420, 612, 840);
      ctx.restore();

      // Main cotton sheet emerging above platen
      const sheetX = 56;
      const sheetW = CANVAS_W - 112;
      const platenY = 994;
      const sheetTop = 132;
      const sheetH = platenY - sheetTop;

      ctx.save();
      ctx.shadowColor = darkMode ? 'rgba(0,0,0,0.65)' : 'rgba(35,32,28,0.22)';
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = paperBg;
      ctx.fillRect(sheetX, sheetTop, sheetW, sheetH);
      ctx.restore();

      ctx.strokeStyle = darkMode ? 'rgba(212,180,115,0.2)' : 'rgba(35,32,28,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sheetX, sheetTop, sheetW, sheetH);

      // Subtle ruled ledger lines aligned cleanly 8px beneath each text baseline
      ctx.strokeStyle = darkMode ? 'rgba(212,180,115,0.065)' : 'rgba(64,88,112,0.085)';
      for (let y = sheetTop + 140; y < platenY - 12; y += 38) {
        ctx.beginPath();
        ctx.moveTo(sheetX + 18, y);
        ctx.lineTo(sheetX + sheetW - 18, y);
        ctx.stroke();
      }

      // Folio header inside sheet
      const dateStr = new Date(letter.updatedAt)
        .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })
        .replace(/\//g, '.');
      ctx.fillStyle = brass;
      ctx.font = '500 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(`NO. ${String(folioNo).padStart(2, '0')} · ${dateStr}`, sheetX + 42, sheetTop + 56);
      ctx.fillStyle = red;
      ctx.textAlign = 'right';
      ctx.fillText('● UMBRA REEL', sheetX + sheetW - 42, sheetTop + 56);
      ctx.textAlign = 'left';

      ctx.strokeStyle = darkMode ? 'rgba(212,180,115,0.18)' : 'rgba(35,32,28,0.12)';
      ctx.beginPath();
      ctx.moveTo(sheetX + 42, sheetTop + 74);
      ctx.lineTo(sheetX + sheetW - 42, sheetTop + 74);
      ctx.stroke();

      // Determine visible typed lines + active cursor
      let remaining = Math.floor(charCount);
      const visible: { line: ReplayLine; shown: string; globalStart: number }[] = [];
      let cursorCol = 0;
      let cursorLineIdx = 0;
      let cursorRed = false;
      let runningGlobal = 0;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (remaining <= 0) break;
        const take = Math.min(line.text.length, remaining);
        visible.push({ line, shown: line.text.slice(0, take), globalStart: runningGlobal });
        cursorCol = take;
        cursorLineIdx = i;
        cursorRed = line.red;
        remaining -= line.text.length + 1;
        runningGlobal += line.text.length + 1;
      }

      // Clip text area so sheet scrolls upward cleanly out of the platen
      ctx.save();
      ctx.beginPath();
      ctx.rect(sheetX + 20, sheetTop + 92, sheetW - 40, sheetH - 114);
      ctx.clip();

      const lineH = 38;
      const maxVisible = 18;
      const scrollRows = Math.max(0, visible.length - maxVisible);
      const startY = sheetTop + 132 - scrollRows * lineH;

      visible.forEach(({ line, shown, globalStart }, idx) => {
        const y = startY + idx * lineH;
        const x = sheetX + 44;
        const isTitle = line.kind === 'title';
        const isCode = line.kind === 'code';
        const isQuote = line.kind === 'quote';

        if (isQuote) {
          ctx.strokeStyle = red;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x - 14, y - 22);
          ctx.lineTo(x - 14, y + 6);
          ctx.stroke();
        }
        if (isCode && line.text) {
          ctx.fillStyle = darkMode ? 'rgba(0,0,0,0.28)' : 'rgba(35,32,28,0.06)';
          ctx.fillRect(x - 10, y - 26, sheetW - 68, 34);
        }

        ctx.font = isTitle
          ? 'italic 600 28px Georgia, serif'
          : isQuote
            ? 'italic 23px Georgia, serif'
            : isCode
              ? '18px "IBM Plex Mono", ui-monospace, monospace'
              : '22px "Courier Prime", "Courier New", monospace';

        // Draw settled prefix + wet glowing tail characters
        const totalEnd = Math.floor(charCount);
        const wetWindow = 4;
        const dryLen = Math.max(0, Math.min(shown.length, totalEnd - wetWindow - globalStart));
        const dryPart = shown.slice(0, dryLen);
        const wetPart = shown.slice(dryLen);
        const baseColor = line.red ? red : line.kind === 'diagram' ? brass : ink;

        ctx.fillStyle = baseColor;
        if (dryPart) ctx.fillText(dryPart, x, y);
        if (wetPart) {
          const offsetX = dryPart ? ctx.measureText(dryPart).width : 0;
          ctx.save();
          ctx.shadowColor = line.red ? 'rgba(224,118,90,0.65)' : 'rgba(212,180,115,0.65)';
          ctx.shadowBlur = 6;
          ctx.fillStyle = line.red ? '#f08a6f' : darkMode ? '#fff5df' : '#100d0a';
          ctx.fillText(wetPart, x + offsetX, y);
          ctx.restore();
        }
      });

      // Breathing caret right after last glyph
      const lastVisible = visible[visible.length - 1];
      if (lastVisible && charCount < totalChars) {
        const y = startY + (visible.length - 1) * lineH;
        const w = ctx.measureText(lastVisible.shown).width;
        ctx.fillStyle = red;
        ctx.fillRect(sheetX + 46 + w, y - 22, 3, 26);
      }
      ctx.restore();

      // Trigger bell chime visual ripple on line wraps
      if (cursorLineIdx > prevLineRef.current) {
        bellWaveRef.current = 1;
        prevLineRef.current = cursorLineIdx;
      }

      // Precision Brass Platen Roller
      const pX = 28;
      const pW = CANVAS_W - 56;
      const pH = 54;
      const platGrad = ctx.createLinearGradient(0, platenY, 0, platenY + pH);
      platGrad.addColorStop(0, '#322d2b');
      platGrad.addColorStop(0.5, '#121010');
      platGrad.addColorStop(1, '#070606');
      ctx.fillStyle = platGrad;
      ctx.beginPath();
      ctx.roundRect(pX, platenY, pW, pH, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212,180,115,0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Brass fluted end knobs
      const knobGrad = ctx.createLinearGradient(0, platenY + 8, 0, platenY + pH - 8);
      knobGrad.addColorStop(0, '#f3d896');
      knobGrad.addColorStop(0.55, '#b59352');
      knobGrad.addColorStop(1, '#755723');
      ctx.fillStyle = knobGrad;
      ctx.fillRect(pX - 18, platenY + 9, 20, pH - 18);
      ctx.fillRect(pX + pW - 2, platenY + 9, 20, pH - 18);

      // Two-tone Black / Terracotta-Red ribbon band
      ctx.fillStyle = '#252120';
      ctx.fillRect(pX + 54, platenY + 18, pW - 108, 8);
      ctx.fillStyle = '#b84a32';
      ctx.fillRect(pX + 54, platenY + 26, pW - 108, 8);

      // Twin spinning spools
      [pX + 34, pX + pW - 34].forEach((cx) => {
        ctx.save();
        ctx.translate(cx, platenY + 27);
        ctx.rotate(spoolAngleRef.current);
        ctx.strokeStyle = '#d4b473';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 10);
        ctx.stroke();
        ctx.restore();
      });

      // Moving brass sighting needle
      const ratio = Math.max(0.08, Math.min(0.92, 0.1 + (cursorCol / 38) * 0.8));
      const nx = sheetX + 24 + ratio * (sheetW - 48);
      ctx.fillStyle = cursorRed ? '#e0765a' : '#d4b473';
      ctx.fillRect(nx - 2, platenY - 14, 4, 24);
      ctx.fillStyle = '#f2d99a';
      ctx.fillRect(nx - 11, platenY + 4, 22, 8);

      // Golden bell chime ripple on right edge
      if (bellWaveRef.current > 0.02) {
        const bw = bellWaveRef.current;
        ctx.save();
        ctx.strokeStyle = `rgba(240,213,152,${bw * 0.72})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pX + pW - 34, platenY + 2, 10 + (1 - bw) * 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        bellWaveRef.current = Math.max(0, bw - 0.045);
      }

      // Elegant footer caption
      ctx.fillStyle = darkMode ? 'rgba(212,180,115,0.62)' : 'rgba(92,74,44,0.68)';
      ctx.font = 'italic 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('umbra', CANVAS_W / 2, 1138);
      ctx.font = '500 13px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText('DRAFTING DESK & VOICE TYPEWRITER', CANVAS_W / 2, 1166);
      ctx.textAlign = 'left';
    },
    [darkMode, folioNo, letter.updatedAt, lines, totalChars],
  );

  // Playback rAF loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let soundAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (playing && progressRef.current < totalChars) {
        const cps = 16 * speed;
        const next = Math.min(totalChars, progressRef.current + dt * cps);
        soundAccum += next - progressRef.current;
        progressRef.current = next;
        spoolAngleRef.current += dt * (2.6 + speed * 0.7);
        if (soundOn && !recording && soundAccum >= 1.6) {
          soundAccum = 0;
          soundEngine.play(Math.random() < 0.2 ? 'space' : 'key');
        }
        setDisplayProgress(next / totalChars);

        if (next >= totalChars) {
          if (soundOn && !recording) soundEngine.play('bell');
          bellWaveRef.current = 1;
          setPlaying(false);
          if (recorderRef.current && recorderRef.current.state === 'recording') {
            setTimeout(() => recorderRef.current?.stop(), 650);
          }
        }
      }

      drawFrame(progressRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrame, playing, recording, soundOn, speed, totalChars]);

  const handleRestart = () => {
    progressRef.current = 0;
    prevLineRef.current = 0;
    setDisplayProgress(0);
    setPlaying(true);
  };

  const handleExportVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || !canRecordVideo || typeof canvas.captureStream !== 'function') {
      setExportNote('Video export is unavailable in this browser.');
      return;
    }
    setExportNote('Recording 9:16 time-lapse reel…');
    chunksRef.current = [];
    const stream = canvas.captureStream(30);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
      MediaRecorder.isTypeSupported(m),
    );
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 3_500_000 } : undefined);
    recorderRef.current = rec;
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mime || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = letterTitle(letter).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'sheet';
      a.href = url;
      a.download = `umbra-replay-${slug}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setRecording(false);
      setExportNote('Saved .webm video reel!');
      recorderRef.current = null;
    };
    setRecording(true);
    setSpeed((s) => (s < 4 ? 4 : s));
    progressRef.current = 0;
    prevLineRef.current = 0;
    setDisplayProgress(0);
    setPlaying(true);
    rec.start(100);
  };

  return (
    <div
      className="no-print backdrop-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Time-lapse replay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(10,8,7,0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop"
        style={{
          width: 'min(420px, 94vw)',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: 16,
          borderRadius: 14,
          background: '#1a1513',
          border: '1px solid rgba(212,180,115,0.34)',
          boxShadow: '0 28px 68px rgba(0,0,0,0.68)',
          color: '#efe8db',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#d4b473', opacity: 0.85 }}>
              Time-lapse reel · 9:16
            </div>
            <div className="font-brand" style={{ fontSize: 21, fontStyle: 'italic', color: '#f5efe3' }}>
              Watch it type itself
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              recorderRef.current?.stop();
              onClose();
            }}
            aria-label="Close replay"
            className="tactile"
            style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.72, padding: 4 }}
          >
            <IconClose size={17} />
          </button>
        </div>

        {/* Live 9:16 Canvas */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '9 / 16',
            maxHeight: '60vh',
            margin: '0 auto',
            borderRadius: 8,
            overflow: 'hidden',
            border: '1px solid rgba(212,180,115,0.22)',
            background: '#161210',
          }}
        >
          <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>

        {/* Progress bar */}
        <div style={{ height: 3, borderRadius: 99, background: 'rgba(212,180,115,0.18)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${Math.round(displayProgress * 100)}%`, background: '#e0765a', transition: 'width 0.08s linear' }} />
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              type="button"
              onClick={() => {
                if (progressRef.current >= totalChars) handleRestart();
                else setPlaying((p) => !p);
              }}
              className="font-ui tactile"
              style={{ padding: '5px 12px', borderRadius: 999, border: '1px solid rgba(212,180,115,0.42)', background: 'rgba(212,180,115,0.14)', color: '#f2dfb0', fontSize: 11 }}
            >
              {playing ? 'Pause' : progressRef.current >= totalChars ? 'Replay' : 'Play'}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="font-ui tactile"
              style={{ padding: '5px 10px', borderRadius: 999, border: '1px solid rgba(239,232,219,0.2)', background: 'none', color: '#efe8db', fontSize: 11 }}
            >
              ↺
            </button>
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="font-ui tactile"
              style={{ padding: '5px 10px', borderRadius: 999, border: '1px solid rgba(239,232,219,0.2)', background: 'none', color: soundOn ? '#d4b473' : 'rgba(239,232,219,0.45)', fontSize: 11 }}
            >
              {soundOn ? 'SFX on' : 'SFX off'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {([1, 2, 4, 8] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className="font-ui tactile"
                style={{
                  padding: '4px 8px',
                  borderRadius: 999,
                  border: `1px solid ${speed === s ? '#d4b473' : 'rgba(239,232,219,0.16)'}`,
                  background: speed === s ? 'rgba(212,180,115,0.22)' : 'none',
                  color: speed === s ? '#f5e1b0' : 'rgba(239,232,219,0.6)',
                  fontSize: 10.5,
                }}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={recording || !canRecordVideo}
          onClick={handleExportVideo}
          className="font-ui tactile cta-luxury"
          style={{
            width: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '10px 16px',
            borderRadius: 999,
            border: '1px solid rgba(224,118,90,0.68)',
            background: 'linear-gradient(180deg, #c65339 0%, #a53d27 100%)',
            color: '#fff6ee',
            fontSize: 12,
            fontWeight: 500,
            opacity: recording || !canRecordVideo ? 0.65 : 1,
          }}
        >
          <IconSparkle size={13} />
          {recording ? 'Recording .webm reel…' : 'Export 9:16 Video (.webm)'}
        </button>

        {exportNote && (
          <div className="font-ui" style={{ fontSize: 10.5, textAlign: 'center', color: '#d4b473' }}>
            {exportNote}
          </div>
        )}
      </div>
    </div>
  );
}
