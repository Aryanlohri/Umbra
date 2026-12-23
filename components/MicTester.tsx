'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Compact live microphone & RMS signal test widget for Desk -> Speech & AI.
 */
export function MicTester({ dark }: { dark: boolean }) {
  const [active, setActive] = useState(false);
  const [level, setLevel] = useState(0);
  const [peak, setPeak] = useState(0);
  const [error, setError] = useState('');

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stop = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setActive(false);
    setLevel(0);
  };

  useEffect(() => stop, []);

  const start = async () => {
    setError('');
    setPeak(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      setActive(true);
      const tick = () => {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const norm = Math.min(1, (sum / buf.length / 255) * 3.0);
        setLevel(norm);
        setPeak((p) => Math.max(p, norm));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setError('Microphone permission denied or unavailable.');
    }
  };

  return (
    <div
      style={{
        padding: '10px 12px',
        borderRadius: 8,
        border: `1px solid ${dark ? 'rgba(212,180,115,0.22)' : 'rgba(35,32,28,0.14)'}`,
        background: dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.45)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span className="font-ui" style={{ fontSize: 11, opacity: 0.78 }}>
          Mic signal check {active ? `· Peak ${Math.round(peak * 100)}%` : ''}
        </span>
        <button
          type="button"
          onClick={active ? stop : () => void start()}
          className="font-ui tactile"
          style={{
            padding: '4px 11px',
            borderRadius: 999,
            border: 'none',
            background: active ? '#b84a32' : dark ? '#d4b473' : '#23201c',
            color: active ? '#fff' : dark ? '#1a1612' : '#f4eee2',
            fontSize: 11,
          }}
        >
          {active ? 'Stop mic test' : 'Test microphone'}
        </button>
      </div>
      {/* Segmented analog brass / amber / terracotta VU meter with peak hold */}
      <div style={{ display: 'flex', gap: 3, alignItems: 'center', height: 10 }}>
        {Array.from({ length: 18 }, (_, i) => {
          const threshold = (i + 1) / 18;
          const lit = level >= threshold - 0.04;
          const isPeak = active && peak > 0.05 && Math.abs(peak - threshold) < 0.055;
          const color = i >= 14 ? '#e0765a' : i >= 10 ? '#e6b158' : dark ? '#d4b473' : '#8a6b32';
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: isPeak ? 10 : lit ? 8 : 5,
                borderRadius: 1.5,
                background: lit || isPeak ? color : dark ? 'rgba(255,255,255,0.09)' : 'rgba(35,32,28,0.12)',
                boxShadow: lit ? `0 0 6px ${i >= 14 ? 'rgba(224,118,90,0.45)' : 'rgba(212,180,115,0.32)'}` : 'none',
                transition: 'background-color 0.07s ease-out, height 0.08s ease-out',
              }}
            />
          );
        })}
      </div>
      {error && <div className="font-ui" style={{ fontSize: 11, color: '#b84a32' }}>{error}</div>}
    </div>
  );
}
