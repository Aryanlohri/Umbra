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
          className="font-ui"
          style={{
            padding: '4px 10px',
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
      <div style={{ height: 6, borderRadius: 99, overflow: 'hidden', background: dark ? 'rgba(255,255,255,0.08)' : 'rgba(35,32,28,0.12)' }}>
        <div
          style={{
            height: '100%',
            width: `${Math.round(level * 100)}%`,
            background: level > 0.78 ? '#b84a32' : dark ? '#d4b473' : '#8a6b32',
            transition: 'width 0.06s linear',
          }}
        />
      </div>
      {error && <div className="font-ui" style={{ fontSize: 11, color: '#b84a32' }}>{error}</div>}
    </div>
  );
}
