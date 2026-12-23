'use client';

import React, { useEffect, useState } from 'react';
import { RibbonInkMode } from '@/lib/types';

/**
 * Umbra's original physical typewriter platen assembly:
 * - Matte knurled rubber cylinder spanning the bottom edge of the cotton sheet
 * - Aged-brass collars & protruding fluted thumb knobs at both ends
 * - Exposed twin ribbon spools that rotate with every keystroke & live audio
 * - Visible woven two-tone Black / Terracotta-Red fabric ribbon that shifts vertically
 * - Precision matte-brass sighting guide sliding along the front track (kicks on strike!)
 * - Right-margin bell stop that emits a golden concentric chime ripple when rung
 */
export function PlatenMechanism({
  cursorXPercent,
  ribbonMode,
  strikeTick,
  bellTick,
  listening,
  audioLevel,
  darkMode,
  fullWidth = false,
  onToggleRibbon,
  onFeedLine,
}: {
  /** Normalized horizontal position [0..1] across the sheet width for the sighting guide. */
  cursorXPercent: number;
  ribbonMode: RibbonInkMode;
  strikeTick: number;
  bellTick: number;
  listening: boolean;
  audioLevel: number;
  darkMode: boolean;
  fullWidth?: boolean;
  onToggleRibbon: () => void;
  onFeedLine?: () => void;
}) {
  const [kick, setKick] = useState(false);
  const [bellRipple, setBellRipple] = useState(0);
  const [spoolAngle, setSpoolAngle] = useState(0);
  const [rollerShift, setRollerShift] = useState(0);
  const [sparkId, setSparkId] = useState(0);
  const [ribbonFlashId, setRibbonFlashId] = useState(0);
  const [glintId, setGlintId] = useState(0);
  const [returning, setReturning] = useState(false);
  const prevXRef = React.useRef(cursorXPercent);

  // Detect carriage return flyback for slightly silkier horizontal travel.
  useEffect(() => {
    const delta = cursorXPercent - prevXRef.current;
    prevXRef.current = cursorXPercent;
    if (delta < -0.18) {
      setReturning(true);
      const t = setTimeout(() => setReturning(false), 260);
      return () => clearTimeout(t);
    }
  }, [cursorXPercent]);

  // Subtle mechanical key-kick, golden strike spark, roller advance, and spool turn on strike.
  useEffect(() => {
    if (strikeTick === 0) return;
    setKick(true);
    setSpoolAngle((a) => (a + 14) % 360);
    setRollerShift((s) => (s + 2) % 24);
    setSparkId(strikeTick);
    const t = setTimeout(() => setKick(false), 72);
    return () => clearTimeout(t);
  }, [strikeTick]);

  // Silk sheen sweep whenever Black/Red ribbon shifts vertically.
  const prevRibbonRef = React.useRef(ribbonMode);
  useEffect(() => {
    if (prevRibbonRef.current !== ribbonMode) {
      prevRibbonRef.current = ribbonMode;
      setRibbonFlashId((id) => id + 1);
      setGlintId((id) => id + 1);
    }
  }, [ribbonMode]);

  // Double concentric golden brass chime ripple on right-margin bell.
  useEffect(() => {
    if (bellTick === 0) return;
    setBellRipple(bellTick);
    setGlintId((id) => id + 1);
    const t = setTimeout(() => setBellRipple(0), 1020);
    return () => clearTimeout(t);
  }, [bellTick]);

  const clampedX = Math.max(0.05, Math.min(0.95, cursorXPercent));
  const isRed = ribbonMode === 'red';
  const brassMain = darkMode ? '#d4b473' : '#b59352';
  const brassDark = darkMode ? '#8a6c34' : '#6e5526';
  const brassLight = darkMode ? '#f2dfa8' : '#e6cc93';

  return (
    <div
      className="no-print platen-assembly"
      style={{
        position: 'relative',
        width: '100%',
        userSelect: 'none',
        zIndex: 14,
      }}
    >
      {/* Curved paper-emergence shadow right above the roller */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: -20,
          height: 20,
          background: darkMode
            ? 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.52) 100%)'
            : 'linear-gradient(180deg, rgba(20,16,12,0) 0%, rgba(20,16,12,0.18) 65%, rgba(20,16,12,0.34) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Precision front brass & matte-rubber carriage frame */}
      <div
        style={{
          position: 'relative',
          height: fullWidth ? 32 : 36,
          borderRadius: fullWidth ? 0 : '0 0 6px 6px',
          background: 'linear-gradient(180deg, #1b1918 0%, #2b2724 22%, #191716 58%, #0e0d0c 100%)',
          boxShadow:
            '0 12px 28px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,244,218,0.14), inset 0 -1px 0 rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          overflow: 'visible',
        }}
      >
        {/* Subtle knurled rubber platen sheen & vertical tread lines */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: fullWidth ? 0 : 16,
            right: fullWidth ? 0 : 16,
            top: 0,
            height: 11,
            overflow: 'hidden',
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.036) 0px, rgba(255,255,255,0.036) 1px, transparent 1px, transparent 6px), linear-gradient(180deg, #0b0a09 0%, #3a3531 45%, #171514 100%)',
            backgroundPosition: `${rollerShift}px 0px, 0px 0px`,
            transition: 'background-position 0.14s ease-out',
            borderBottom: `1px solid ${brassDark}`,
          }}
        >
          {glintId > 0 && <span key={glintId} className="platen-glint" />}
        </div>

        {/* Left & right protruding fluted brass platen knobs (click to feed line!) */}
        {([-1, 1] as const).map((side) => (
          <button
            key={side}
            type="button"
            className="platen-knob"
            onClick={() => {
              setRollerShift((s) => (s + 8) % 24);
              setGlintId((id) => id + 1);
              onFeedLine?.();
            }}
            title={onFeedLine ? 'Advance paper one line' : 'Brass platen knob'}
            aria-label={side === -1 ? 'Left platen knob — advance paper line' : 'Right platen knob — advance paper line'}
            style={{
              position: 'absolute',
              [side === -1 ? 'left' : 'right']: fullWidth ? 0 : -20,
              top: fullWidth ? 5 : 4,
              width: fullWidth ? 12 : 22,
              height: 22,
              padding: '2px 0',
              border: 'none',
              borderRadius: fullWidth
                ? side === -1
                  ? '0 3px 3px 0'
                  : '3px 0 0 3px'
                : side === -1
                  ? '5px 2px 2px 5px'
                  : '2px 5px 5px 2px',
              background: `linear-gradient(180deg, ${brassDark} 0%, ${brassLight} 26%, ${brassMain} 55%, ${brassDark} 100%)`,
              boxShadow: '0 4px 10px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.45)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-evenly',
              zIndex: 6,
            }}
          >
            {[0, 1, 2, 3].map((ridge) => (
              <div key={ridge} style={{ width: '100%', height: 1, background: 'rgba(20,14,8,0.45)' }} />
            ))}
          </button>
        ))}

        {/* Exposed Left Twin Ink Spool */}
        <button
          type="button"
          className="spool-btn"
          onClick={onToggleRibbon}
          title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
          aria-label="Left ribbon spool — click to switch black or red ribbon"
          style={{
            position: 'absolute',
            left: 16,
            top: 5,
            width: 26,
            height: 26,
            padding: 0,
            background: 'none',
            border: 'none',
            borderRadius: '50%',
            zIndex: 5,
          }}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 28 28"
            className={listening ? 'spool-spinning' : undefined}
            style={{
              transform: listening ? undefined : `rotate(${spoolAngle}deg)`,
              transition: listening ? undefined : 'transform 0.14s ease-out',
              animationDuration: listening ? `${Math.max(0.65, 1.9 - audioLevel * 1.2)}s` : undefined,
            }}
          >
            <circle cx="14" cy="14" r="12.5" fill="#141211" stroke={brassMain} strokeWidth="1.5" />
            <circle cx="14" cy="14" r="9.2" fill="none" stroke={isRed ? '#a8422d' : '#3a3633'} strokeWidth="2.8" strokeDasharray="3 1" />
            <circle cx="14" cy="14" r="3" fill={brassLight} />
            <path d="M14 3.5v4.5M14 20v4.5M3.5 14h4.5M20 14h4.5" stroke={brassMain} strokeWidth="1.2" />
          </svg>
        </button>

        {/* Exposed Right Twin Ink Spool */}
        <button
          type="button"
          className="spool-btn"
          onClick={onToggleRibbon}
          title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
          aria-label="Right ribbon spool — click to switch black or red ribbon"
          style={{
            position: 'absolute',
            right: 16,
            top: 5,
            width: 26,
            height: 26,
            padding: 0,
            background: 'none',
            border: 'none',
            borderRadius: '50%',
            zIndex: 5,
          }}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 28 28"
            className={listening ? 'spool-spinning' : undefined}
            style={{
              transform: listening ? undefined : `rotate(${spoolAngle}deg)`,
              transition: listening ? undefined : 'transform 0.14s ease-out',
              animationDuration: listening ? `${Math.max(0.65, 1.9 - audioLevel * 1.2)}s` : undefined,
            }}
          >
            <circle cx="14" cy="14" r="12.5" fill="#141211" stroke={brassMain} strokeWidth="1.5" />
            <circle cx="14" cy="14" r="8.2" fill="none" stroke={isRed ? '#b84a32' : '#403b37'} strokeWidth="2.4" strokeDasharray="3 1" />
            <circle cx="14" cy="14" r="3" fill={brassLight} />
            <path d="M14 3.5v4.5M14 20v4.5M3.5 14h4.5M20 14h4.5" stroke={brassMain} strokeWidth="1.2" />
          </svg>
        </button>

        {/* Visible Two-Tone Woven Fabric Ribbon stretching spool-to-spool */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 42,
            right: 42,
            top: 13,
            height: 11,
            overflow: 'hidden',
            borderRadius: 2,
            border: '1px solid rgba(0,0,0,0.65)',
            boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.65)',
          }}
        >
          {/* Inner 2-band fabric tape shifts vertically when Black/Red lever flips! */}
          <div
            style={{
              width: '100%',
              height: 22,
              transform: isRed ? 'translateY(-11px)' : 'translateY(0px)',
              transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Top half: Iron-gall Black woven silk */}
            <div
              style={{
                height: 11,
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 3px), linear-gradient(180deg, #1b1918 0%, #2d2926 50%, #161413 100%)',
              }}
            />
            {/* Bottom half: Terracotta Red woven silk */}
            <div
              style={{
                height: 11,
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(255,240,225,0.07) 0 1px, transparent 1px 3px), linear-gradient(180deg, #963723 0%, #c8543b 50%, #7c2b1a 100%)',
              }}
            />
          </div>
          {ribbonFlashId > 0 && <span key={ribbonFlashId} className="ribbon-flash" />}
        </div>

        {/* Fine etched brass centimeter scale along bottom bevel */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 50,
            right: 50,
            bottom: 3,
            height: 5,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            opacity: 0.45,
          }}
        >
          {Array.from({ length: 33 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 1,
                height: i % 8 === 0 ? 5 : i % 4 === 0 ? 3.5 : 2,
                background: brassMain,
              }}
            />
          ))}
        </div>

        {/* Right-Margin Brass Bell Stop + concentric chime ripple */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: '11%',
            top: -5,
            zIndex: 7,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {bellRipple > 0 && (
            <React.Fragment key={bellRipple}>
              <span className="bell-ripple" />
              <span className="bell-ripple-outer" />
            </React.Fragment>
          )}
          <div
            style={{
              width: 6,
              height: 12,
              borderRadius: '2px 2px 1px 1px',
              background: `linear-gradient(90deg, ${brassDark}, ${brassLight}, ${brassDark})`,
              boxShadow: '0 2px 4px rgba(0,0,0,0.4)',
            }}
          />
        </div>

        {/* Sliding Matte-Brass Sighting Guide & Kicking Typebar Cursor Shoe */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `calc(50px + (100% - 100px) * ${clampedX})`,
            top: -15,
            transform: `translateX(-50%) translateY(${kick ? '-3.5px' : '0px'})`,
            transition: returning
              ? 'left 0.24s cubic-bezier(0.19, 1, 0.22, 1), transform 0.06s cubic-bezier(0.34, 1.56, 0.64, 1)'
              : 'left 0.12s cubic-bezier(0.22, 1, 0.36, 1), transform 0.06s cubic-bezier(0.34, 1.56, 0.64, 1)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            pointerEvents: 'none',
            zIndex: 9,
          }}
        >
          {/* Thin hairline sighting needle pointing directly at active line */}
          {sparkId > 0 && (
            <span
              key={sparkId}
              className="strike-spark"
              style={{
                background: isRed
                  ? 'radial-gradient(circle, rgba(255,190,170,0.95) 0%, rgba(224,118,90,0) 72%)'
                  : 'radial-gradient(circle, rgba(255,242,204,0.95) 0%, rgba(212,180,115,0) 72%)',
              }}
            />
          )}
          <div
            style={{
              width: 2,
              height: 14,
              borderRadius: 1,
              background: isRed ? '#e0765a' : brassLight,
              boxShadow: listening
                ? '0 0 10px rgba(224,118,90,0.9)'
                : isRed
                  ? '0 0 6px rgba(224,118,90,0.6)'
                  : '0 0 5px rgba(212,180,115,0.55)',
            }}
          />
          {/* Beveled brass sighting shoe riding on the track */}
          <div
            style={{
              width: 22,
              height: 8,
              borderRadius: 2,
              background: `linear-gradient(180deg, ${brassLight} 0%, ${brassMain} 48%, ${brassDark} 100%)`,
              boxShadow: '0 2px 6px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: 4,
                height: 4,
                borderRadius: '50%',
                background: listening ? '#ff7c57' : isRed ? '#b84a32' : '#23201c',
                boxShadow: listening
                  ? `0 0 ${6 + Math.round(audioLevel * 14)}px rgba(255, 124, 87, ${0.7 + audioLevel * 0.3})`
                  : kick
                    ? `0 0 8px ${isRed ? '#e0765a' : brassLight}`
                    : 'none',
                transition: 'box-shadow 0.08s ease-out, background-color 0.2s ease',
              }}
            />
          </div>
          {/* Tiny downward pointer triangle over the ribbon */}
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: '4px solid transparent',
              borderRight: '4px solid transparent',
              borderTop: `5px solid ${brassDark}`,
            }}
          />
        </div>
      </div>

      {/* Tiny embossed brass maker's bar beneath the platen */}
      {!fullWidth && (
        <div
          aria-hidden="true"
          style={{
            height: 10,
            margin: '0 24px',
            borderRadius: '0 0 4px 4px',
            background: 'linear-gradient(180deg, #100e0d 0%, #1c1917 100%)',
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            className="font-ui"
            style={{
              fontSize: 6.5,
              letterSpacing: '0.32em',
              color: darkMode ? 'rgba(212,180,115,0.42)' : 'rgba(181,147,82,0.38)',
            }}
          >
            UMBRA · PRECISION PLATEN
          </span>
        </div>
      )}
    </div>
  );
}
