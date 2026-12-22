'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FASTENERS,
  FIRST_LINES,
  LetterBlock,
  PAPER_RULINGS,
  PAPER_TONES,
  PURIST_CHAR_LIMIT,
  RIBBONS,
  UmbraLetter,
  UmbraSettings,
  blockPlainText,
  getEffectiveInkHex,
  getMargin,
  getScale,
  letterCharCount,
  letterPlainText,
  letterToMarkdown,
  uid,
} from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { useSpeech } from '@/lib/speech';
import { canUseLLM, composeTranscript, rewriteBlockWithVoice } from '@/lib/composer';
import { parseSlashBlock } from '@/lib/transcript';
import { copyText, downloadMarkdown, exportLetterPNG, printLetter } from '@/lib/export';
import {
  DeskBackdrop,
  EclipseButton,
  FastenerMark,
  FolioStamp,
  LampOverlay,
  PaperSurface,
  VerticalMarginRuler,
} from './PaperChrome';
import { PlatenMechanism } from './PlatenMechanism';
import { LetterBlockView } from './blocks/LetterBlockView';
import {
  IconArrowLeft,
  IconDoc,
  IconGrid,
  IconKeyboard,
  IconLamp,
  IconMic,
  IconPaperclip,
  IconRedo,
  IconShare,
  IconSparkle,
  IconStop,
  IconUndo,
} from './Icons';

interface SlashOption {
  cmd: string;
  label: string;
  desc: string;
  create: () => LetterBlock;
}

const SLASH_OPTIONS: SlashOption[] = [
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

type PopoverMenu = null | 'paper' | 'share';

export function LetterView({
  letter,
  folioNo,
  settings,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdateLetter,
  onUpdateSettings,
  onToggleDarkMode,
  onBack,
}: {
  letter: UmbraLetter;
  folioNo: number;
  settings: UmbraSettings;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateLetter: (updater: (prev: UmbraLetter) => UmbraLetter, recordHistory?: boolean) => void;
  onUpdateSettings: (patch: Partial<UmbraSettings>) => void;
  onToggleDarkMode: (x: number, y: number) => void;
  onBack: () => void;
}) {
  const [openMenu, setOpenMenu] = useState<PopoverMenu>(null);
  const [showSlash, setShowSlash] = useState(false);
  const [showTextDock, setShowTextDock] = useState(false);
  const [draftInput, setDraftInput] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const [strikeTick, setStrikeTick] = useState(0);
  const [bellTick, setBellTick] = useState(0);
  const [feedBump, setFeedBump] = useState(false);
  const [focusWriting, setFocusWriting] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [cursorXPercent, setCursorXPercent] = useState(0.14);
  const [composingAI, setComposingAI] = useState(false);
  const [activeReveal, setActiveReveal] = useState<{ blockId: string; count: number; total: number } | null>(null);

  const [voiceEditTarget, setVoiceEditTarget] = useState<LetterBlock | null>(null);
  const [voiceEditDiff, setVoiceEditDiff] = useState<{ before: LetterBlock; after: LetterBlock; command: string } | null>(null);

  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLSpanElement>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTargetRef = useRef<{ blockId: string; text: string; pos: number } | null>(null);
  const lastStrikeColRef = useRef(0);
  const spaceDownForTalkRef = useRef(false);

  const letterRef = useRef(letter);
  letterRef.current = letter;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isDark = settings.darkMode;
  const isFullPaper = settings.writingView !== 'desk';
  const effectiveStyle = isDark ? { ...letter.style, paper: 'obsidian' as const } : letter.style;
  const inkHex = getEffectiveInkHex(effectiveStyle);
  const redHex = isDark ? '#e0765a' : '#b84a32';
  const scaleCfg = getScale(letter.style.scale);
  const marginCfg = getMargin(letter.style.margin);
  const baseFontSize = Math.round(15.5 * scaleCfg.factor);
  const charCount = letterCharCount(letter);
  const pageCountEstimate = Math.max(1, Math.ceil(Math.max(1, charCount) / 1800));
  const currentRibbon = settings.ribbonInkMode;
  const topBarInk = isFullPaper && !isDark ? '#23201c' : '#efe8db';
  const topBarMuted = isFullPaper && !isDark ? 'rgba(35,32,28,0.72)' : 'rgba(239,232,219,0.78)';
  const topBarDivider = isFullPaper && !isDark ? 'rgba(35,32,28,0.18)' : 'rgba(239,232,219,0.2)';

  const showFlash = useCallback((msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const triggerFocusPulse = useCallback(() => {
    setFocusWriting(true);
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => setFocusWriting(false), 2600);
  }, []);

  const triggerFeedBump = useCallback(() => {
    setFeedBump(true);
    if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
    bumpTimerRef.current = setTimeout(() => setFeedBump(false), 160);
  }, []);

  const toggleRibbon = useCallback(() => {
    const next = settingsRef.current.ribbonInkMode === 'red' ? 'black' : 'red';
    onUpdateSettings({ ribbonInkMode: next });
    soundEngine.play('key');
    showFlash(next === 'red' ? 'Terracotta red ribbon engaged' : 'Iron-gall black ribbon engaged');
  }, [onUpdateSettings, showFlash]);

  const ringMarginBell = useCallback(() => {
    soundEngine.play('bell');
    setBellTick((t) => t + 1);
  }, []);

  const stopReveal = useCallback(() => {
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    revealTargetRef.current = null;
    setActiveReveal(null);
  }, []);

  const startReveal = useCallback(
    (block: LetterBlock) => {
      stopReveal();
      if (block.kind !== 'text' && block.kind !== 'title') return;
      if (!block.text.length) return;
      revealTargetRef.current = { blockId: block.id, text: block.text, pos: 0 };
      setActiveReveal({ blockId: block.id, count: 0, total: block.text.length });

      const approxCols = 62;
      const step = () => {
        const cur = revealTargetRef.current;
        if (!cur) return;
        const nextPos = cur.pos + 1;
        cur.pos = nextPos;
        setActiveReveal({ blockId: cur.blockId, count: nextPos, total: cur.text.length });
        const ch = cur.text[nextPos - 1];
        if (ch === '\n') {
          lastStrikeColRef.current = 0;
          triggerFeedBump();
          soundEngine.play('return');
        } else {
          lastStrikeColRef.current += 1;
          if (nextPos % 2 === 1) soundEngine.play(ch === ' ' ? 'space' : 'key');
          if (settingsRef.current.bellEnabled && lastStrikeColRef.current === approxCols - 7) {
            ringMarginBell();
          }
          if (lastStrikeColRef.current >= approxCols) {
            lastStrikeColRef.current = 0;
            triggerFeedBump();
          }
        }
        setStrikeTick((t) => t + 1);
        triggerFocusPulse();

        if (nextPos < cur.text.length) {
          const remaining = cur.text.length - nextPos;
          const baseDelay = remaining > 160 ? 9 : remaining > 50 ? 17 : 24;
          revealTimerRef.current = setTimeout(step, baseDelay + Math.random() * baseDelay * 0.5);
        } else {
          revealTargetRef.current = null;
          setActiveReveal(null);
        }
      };
      revealTimerRef.current = setTimeout(step, 20);
    },
    [ringMarginBell, stopReveal, triggerFeedBump, triggerFocusPulse],
  );

  // Subtle sheet feed sound on mount
  useEffect(() => {
    soundEngine.play('feed');
  }, [letter.id]);

  // Direct on-paper single-character typing (no typing strip needed!)
  const typeDirectChar = useCallback(
    (char: string) => {
      if (settingsRef.current.puristMode && letterCharCount(letterRef.current) >= PURIST_CHAR_LIMIT) {
        ringMarginBell();
        showFlash('Purist 3,000-character sheet is full.');
        return;
      }
      soundEngine.wake();
      stopReveal();
      triggerFocusPulse();
      setStrikeTick((t) => t + 1);

      const ribbonAccent: 'red' | undefined = settingsRef.current.ribbonInkMode === 'red' ? 'red' : undefined;
      const isNewline = char === '\n';
      if (isNewline) {
        lastStrikeColRef.current = 0;
        triggerFeedBump();
        soundEngine.play('return');
      } else {
        lastStrikeColRef.current += 1;
        soundEngine.play(char === ' ' ? 'space' : 'key');
        if (settingsRef.current.bellEnabled && lastStrikeColRef.current === 55) {
          ringMarginBell();
        }
        if (lastStrikeColRef.current >= 62) {
          lastStrikeColRef.current = 0;
          triggerFeedBump();
        }
      }

      onUpdateLetter((prev) => {
        const blocks = [...prev.blocks];
        const last = blocks[blocks.length - 1];
        if (last && last.kind === 'text' && last.accent === ribbonAccent) {
          blocks[blocks.length - 1] = { ...last, text: last.text + char };
        } else {
          blocks.push({ id: uid(), kind: 'text', accent: ribbonAccent, text: char });
        }
        return { ...prev, blocks };
      }, false);
    },
    [onUpdateLetter, ringMarginBell, showFlash, stopReveal, triggerFeedBump, triggerFocusPulse],
  );

  const handleDirectBackspace = useCallback(() => {
    stopReveal();
    triggerFocusPulse();
    setStrikeTick((t) => t + 1);
    const mode = settingsRef.current.correctionMode;
    soundEngine.play('backspace');
    if (lastStrikeColRef.current > 0) lastStrikeColRef.current -= 1;

    onUpdateLetter((prev) => {
      const blocks = [...prev.blocks];
      const last = blocks[blocks.length - 1];
      if (!last || last.kind !== 'text') return prev;
      if (last.text.length === 0) {
        blocks.pop();
        return { ...prev, blocks };
      }
      if (mode === 'strike') {
        const chars = [...last.text];
        const struck = new Set(last.struckIndices ?? []);
        let targetIdx = -1;
        for (let i = chars.length - 1; i >= 0; i--) {
          if (!struck.has(i) && chars[i] !== '\n') {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx === -1) return prev;
        if (chars[targetIdx] === ' ') {
          chars.splice(targetIdx, 1);
          blocks[blocks.length - 1] = { ...last, text: chars.join('') };
        } else {
          struck.add(targetIdx);
          blocks[blocks.length - 1] = { ...last, struckIndices: [...struck] };
        }
      } else {
        const nextText = last.text.slice(0, -1);
        if (nextText.length === 0 && blocks.length > 0) blocks.pop();
        else blocks[blocks.length - 1] = { ...last, text: nextText, struckIndices: undefined };
      }
      return { ...prev, blocks };
    }, false);
  }, [onUpdateLetter, stopReveal, triggerFocusPulse]);

  const appendBlocks = useCallback(
    (newBlocks: LetterBlock[], animateLast = true) => {
      if (!newBlocks.length) return;
      if (settingsRef.current.puristMode && letterCharCount(letterRef.current) >= PURIST_CHAR_LIMIT) {
        ringMarginBell();
        showFlash('Purist 3,000-character sheet is full.');
        return;
      }
      const ribbonAccent: 'red' | undefined = settingsRef.current.ribbonInkMode === 'red' ? 'red' : undefined;
      const stamped: LetterBlock[] = newBlocks.map((b) => (b.accent ? b : { ...b, accent: ribbonAccent }));
      onUpdateLetter((prev) => ({ ...prev, blocks: [...prev.blocks, ...stamped] }), true);
      triggerFeedBump();
      triggerFocusPulse();
      setStrikeTick((t) => t + 1);
      const last = stamped[stamped.length - 1];
      if (animateLast && (last.kind === 'text' || last.kind === 'title') && last.text.length <= 600) {
        startReveal(last);
      } else if (last.kind === 'table' || last.kind === 'diagram') {
        soundEngine.play('feed');
      } else {
        soundEngine.play('return');
      }
    },
    [onUpdateLetter, ringMarginBell, showFlash, startReveal, triggerFeedBump, triggerFocusPulse],
  );

  const runVoiceEdit = useCallback(
    async (target: LetterBlock, command: string) => {
      setComposingAI(true);
      try {
        const after = await rewriteBlockWithVoice(target, command, settingsRef.current.speech);
        setVoiceEditDiff({ before: target, after, command });
      } catch (err) {
        showFlash(err instanceof Error ? err.message : 'Voice edit failed.');
      } finally {
        setComposingAI(false);
      }
    },
    [showFlash],
  );

  const handleFinalTranscript = useCallback(
    async (spoken: string) => {
      const clean = spoken.trim();
      if (!clean) return;
      if (voiceEditTarget) {
        await runVoiceEdit(voiceEditTarget, clean);
        return;
      }
      if (/^\/(title|code|table|todo|checklist|quote|diagram)\b/i.test(clean)) {
        appendBlocks([parseSlashBlock(clean, clean)], false);
        return;
      }

      const ribbonAccent: 'red' | undefined = settingsRef.current.ribbonInkMode === 'red' ? 'red' : undefined;
      const placeholderId = uid();
      const rawBlock: LetterBlock = {
        id: placeholderId,
        kind: 'text',
        accent: ribbonAccent,
        text: settingsRef.current.speech.devSyntax ? parseSlashBlock(clean, clean).text : clean,
        rawTranscript: clean,
        aiComposed: false,
      };

      if (!canUseLLM(settingsRef.current.speech)) {
        const composed = await composeTranscript(clean, settingsRef.current.speech);
        appendBlocks(composed.blocks, true);
        return;
      }

      onUpdateLetter((prev) => ({ ...prev, blocks: [...prev.blocks, rawBlock] }), true);
      triggerFeedBump();
      triggerFocusPulse();
      startReveal(rawBlock);
      setComposingAI(true);
      const { blocks, usedAI, warning } = await composeTranscript(clean, settingsRef.current.speech);
      setComposingAI(false);
      if (warning) showFlash(warning);
      if (usedAI && blocks.length > 0) {
        stopReveal();
        const stamped: LetterBlock[] = blocks.map((b) => (b.accent ? b : { ...b, accent: ribbonAccent }));
        onUpdateLetter((prev) => {
          const idx = prev.blocks.findIndex((b) => b.id === placeholderId);
          if (idx === -1) return prev;
          const next = [...prev.blocks];
          next.splice(idx, 1, ...stamped);
          return { ...prev, blocks: next };
        }, false);
        const last = stamped[stamped.length - 1];
        if (last.kind === 'table' || last.kind === 'diagram') soundEngine.play('feed');
      }
    },
    [appendBlocks, onUpdateLetter, runVoiceEdit, showFlash, startReveal, stopReveal, triggerFeedBump, triggerFocusPulse, voiceEditTarget],
  );

  const speech = useSpeech({
    settings: settings.speech,
    onFinal: handleFinalTranscript,
  });

  const listeningOrBusy = speech.listening || speech.transcribing || composingAI;
  const chromeDimmed = (focusWriting || speech.listening) && !openMenu && !showSlash && !showTextDock && !voiceEditTarget && !voiceEditDiff;

  // Measure horizontal cursor ratio for the Brass Platen Sighting Guide!
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (!endRef.current || !sheetRef.current) return;
      const sRect = sheetRef.current.getBoundingClientRect();
      const eRect = endRef.current.getBoundingClientRect();
      if (sRect.width > 0) {
        const pct = (eRect.left - sRect.left) / sRect.width;
        setCursorXPercent(Math.max(0.06, Math.min(0.92, pct)));
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [letter.blocks, speech.interim, activeReveal?.count, strikeTick]);

  // Keep active line anchored nicely above the platen roller
  useEffect(() => {
    if (endRef.current && (speech.interim || activeReveal || strikeTick > 0)) {
      endRef.current.scrollIntoView({ block: 'end', behavior: 'auto' });
    }
  }, [speech.interim, activeReveal?.count, strikeTick]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setScrollProgress(max > 8 ? el.scrollTop / max : 0);
  }, []);

  useEffect(() => {
    handleScroll();
  }, [letter.blocks.length, handleScroll]);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, []);

  // Wake dimmed chrome whenever the pointer moves
  useEffect(() => {
    const wake = () => {
      if (focusWriting && !speech.listening) setFocusWriting(false);
    };
    window.addEventListener('pointermove', wake);
    return () => window.removeEventListener('pointermove', wake);
  }, [focusWriting, speech.listening]);

  // Unified keyboard engine: Space push-to-talk, direct-on-paper typing, slash palette, ribbon flip!
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, button, [contenteditable="true"]'));

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        toggleRibbon();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (!isTypingTarget(e.target)) {
          e.preventDefault();
          if (e.shiftKey) onRedo();
          else onUndo();
        }
        return;
      }
      if (e.key === 'Escape') {
        if (openMenu) return setOpenMenu(null);
        if (showSlash) return setShowSlash(false);
        if (voiceEditTarget) return setVoiceEditTarget(null);
        if (showTextDock) return setShowTextDock(false);
        if (activeReveal) return stopReveal();
        onBack();
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          spaceDownForTalkRef.current = true;
          soundEngine.wake();
          speech.start(false);
          triggerFocusPulse();
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setShowSlash((s) => !s);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleDirectBackspace();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        typeDirectChar('\n');
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        typeDirectChar(e.key);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceDownForTalkRef.current) {
        spaceDownForTalkRef.current = false;
        speech.stop();
      }
    };

    const onBlur = () => {
      if (spaceDownForTalkRef.current) {
        spaceDownForTalkRef.current = false;
        speech.stop();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeReveal, handleDirectBackspace, onBack, onRedo, onUndo, openMenu, showSlash, showTextDock, speech, stopReveal, toggleRibbon, triggerFocusPulse, typeDirectChar, voiceEditTarget]);

  const handleDockSubmit = () => {
    const raw = draftInput.trim();
    if (!raw) return;
    soundEngine.wake();
    setDraftInput('');
    if (voiceEditTarget) {
      void runVoiceEdit(voiceEditTarget, raw);
      return;
    }
    const block = parseSlashBlock(raw);
    appendBlocks([block], block.kind === 'text' || block.kind === 'title');
    if (block.kind !== 'text') setShowTextDock(false);
  };

  const updateBlock = (id: string, next: LetterBlock) => {
    onUpdateLetter((prev) => ({ ...prev, blocks: prev.blocks.map((b) => (b.id === id ? next : b)) }), false);
  };

  const deleteBlock = (id: string) => {
    soundEngine.play('backspace');
    onUpdateLetter((prev) => ({ ...prev, blocks: prev.blocks.filter((b) => b.id !== id) }), true);
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    onUpdateLetter((prev) => {
      if (target < 0 || target >= prev.blocks.length) return prev;
      const copy = [...prev.blocks];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return { ...prev, blocks: copy };
    }, true);
  };

  const cycleRuling = () => {
    const ids = PAPER_RULINGS.map((r) => r.id);
    const next = ids[(ids.indexOf(settings.paperRuling) + 1) % ids.length];
    onUpdateSettings({ paperRuling: next });
    showFlash(`Paper: ${PAPER_RULINGS.find((r) => r.id === next)?.label}`);
  };

  const cycleFastener = () => {
    const ids = FASTENERS.map((f) => f.id);
    const next = ids[(ids.indexOf(settings.fastener) + 1) % ids.length];
    onUpdateSettings({ fastener: next });
    showFlash(`Fastener: ${FASTENERS.find((f) => f.id === next)?.label}`);
  };

  const handleExportPNG = async (stories: boolean) => {
    setOpenMenu(null);
    try {
      await exportLetterPNG(isDark ? { ...letter, style: effectiveStyle } : letter, { stories });
      showFlash(stories ? 'Saved Story PNG (1080×1920)' : 'Saved PNG');
    } catch {
      showFlash('Could not render PNG.');
    }
  };

  const dockIconBtn: React.CSSProperties = {
    background: 'none',
    border: 'none',
    padding: 5,
    borderRadius: 6,
    color: 'inherit',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  };

  return (
    <DeskBackdrop mat={settings.deskMat} darkMode={isDark} windowShadow={settings.windowShadow}>
      {settings.lampOn && (
        <LampOverlay
          apexX={typeof window !== 'undefined' ? window.innerWidth / 2 : 512}
          apexY={typeof window !== 'undefined' ? window.innerHeight * 0.56 : 420}
          warmth={settings.lampWarmth}
          intensity={settings.lampIntensity}
          beam={settings.lampBeam}
        />
      )}

      {/* Slim top desk rail (adaptive ink over full light paper, auto-dims gently while writing!) */}
      <header
        className={`no-print focus-fade ${chromeDimmed ? 'focus-dimmed' : ''}`}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 52,
          zIndex: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 22px',
          color: topBarInk,
          transition: 'color 0.25s ease, opacity 0.6s ease',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="font-ui"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'none',
            border: 'none',
            fontSize: 11.5,
            letterSpacing: '0.08em',
            color: topBarMuted,
            padding: '4px 6px',
          }}
          title="Back to tray (Esc)"
        >
          <IconArrowLeft size={15} /> Tray
        </button>

        <div style={{ width: 1, height: 15, background: topBarDivider }} />

        <button type="button" onClick={onUndo} disabled={!canUndo} style={{ ...dockIconBtn, opacity: canUndo ? 0.85 : 0.25 }} title="Undo (Ctrl/Cmd + Z)">
          <IconUndo size={14} />
        </button>
        <button type="button" onClick={onRedo} disabled={!canRedo} style={{ ...dockIconBtn, opacity: canRedo ? 0.85 : 0.25 }} title="Redo (Ctrl/Cmd + Shift + Z)">
          <IconRedo size={14} />
        </button>

        <span style={{ flex: 1 }} />

        {activeReveal && (
          <button
            type="button"
            onClick={stopReveal}
            className="font-ui"
            style={{
              background: isFullPaper && !isDark ? 'rgba(35,32,28,0.08)' : 'rgba(212,180,115,0.16)',
              border: `1px solid ${isFullPaper && !isDark ? 'rgba(35,32,28,0.2)' : 'rgba(212,180,115,0.35)'}`,
              borderRadius: 999,
              padding: '3px 10px',
              fontSize: 10.5,
              color: isFullPaper && !isDark ? '#23201c' : '#f0daa6',
            }}
          >
            Skip
          </button>
        )}

        <span className="font-ui" style={{ fontSize: 11, opacity: 0.62, fontVariantNumeric: 'tabular-nums' }}>
          {charCount.toLocaleString()}
          {settings.puristMode ? ` / ${PURIST_CHAR_LIMIT}` : ` · p.${pageCountEstimate}`}
        </span>

        {/* Toggle between spacious Full Paper and Framed Desk view */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ writingView: isFullPaper ? 'desk' : 'full' })}
          className="font-ui"
          title={isFullPaper ? 'Zoom out to framed desk view' : 'Expand to full-bleed paper'}
          style={{
            background: 'none',
            border: `1px solid ${topBarDivider}`,
            borderRadius: 999,
            padding: '4px 10px',
            fontSize: 10.5,
            letterSpacing: '0.06em',
            color: topBarMuted,
          }}
        >
          {isFullPaper ? 'Desk view' : 'Full paper'}
        </button>

        <EclipseButton darkMode={isDark} onTrigger={onToggleDarkMode} onLightPaper={isFullPaper} />

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'share' ? null : 'share'))}
            style={{ ...dockIconBtn, opacity: 0.88 }}
            title="Export sheet"
          >
            <IconShare size={15} />
          </button>
          {openMenu === 'share' && (
            <div
              className="fade-in-up"
              style={{
                position: 'absolute',
                right: 0,
                top: 34,
                minWidth: 215,
                borderRadius: 8,
                padding: 6,
                background: 'rgba(26,22,20,0.96)',
                border: '1px solid rgba(212,180,115,0.28)',
                boxShadow: '0 14px 32px rgba(0,0,0,0.5)',
                color: '#efe8db',
              }}
            >
              {[
                { label: 'Copy plain text', run: async () => { const ok = await copyText(letterPlainText(letter)); showFlash(ok ? 'Copied text' : 'Copy blocked'); setOpenMenu(null); } },
                { label: 'Copy Markdown', run: async () => { const ok = await copyText(letterToMarkdown(letter)); showFlash(ok ? 'Copied Markdown' : 'Copy blocked'); setOpenMenu(null); } },
                { label: 'Download Markdown (.md)', run: () => { downloadMarkdown(letter); setOpenMenu(null); showFlash('Downloaded .md'); } },
                { label: 'Save as Image (PNG)…', run: () => void handleExportPNG(false) },
                { label: 'Save for Stories (1080×1920)…', run: () => void handleExportPNG(true) },
                { label: 'Print / Save as PDF…', run: () => { setOpenMenu(null); printLetter(); } },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.run}
                  className="font-ui"
                  style={{ width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 5, background: 'none', border: 'none', fontSize: 11.5, color: '#efe8db' }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Drafting Machine Stage: full-bleed paper (default) or framed sheet on walnut desk */}
      <div
        style={{
          position: 'relative',
          zIndex: 6,
          height: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingTop: isFullPaper ? 0 : 58,
          paddingLeft: isFullPaper ? 0 : 28,
          paddingRight: isFullPaper ? 0 : 28,
          paddingBottom: isFullPaper ? 82 : 94,
        }}
      >
        <div
          key={letter.id}
          className="sheet-roll-in"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: isFullPaper ? '100%' : 816,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Backing finished sheets (framed Desk view only) */}
          {!isFullPaper && (
            <>
              <div
                className="no-print"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '6px -8px 26px -10px',
                  borderRadius: 3,
                  background: isDark ? '#1a171e' : '#cfc5b2',
                  transform: 'rotate(-1.1deg)',
                  boxShadow: '0 18px 36px rgba(0,0,0,0.44)',
                  pointerEvents: 'none',
                }}
              />
              <div
                className="no-print"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '4px 10px 26px 8px',
                  borderRadius: 3,
                  background: isDark ? '#211d26' : '#ddd4c3',
                  transform: 'rotate(0.8deg)',
                  boxShadow: '0 14px 28px rgba(0,0,0,0.34)',
                  pointerEvents: 'none',
                }}
              />
            </>
          )}

          {/* Cotton Sheet viewport (threads directly into the Brass Platen below!) */}
          <div
            ref={sheetRef}
            className={isFullPaper ? '' : `drafting-sheet ${isDark ? 'dark-sheet' : ''}`}
            style={{
              position: 'relative',
              flex: 1,
              minHeight: 0,
              borderRadius: isFullPaper ? 0 : '3px 3px 0 0',
              overflow: 'visible',
            }}
          >
            {!isFullPaper && <FastenerMark fastener={settings.fastener} dark={isDark} />}

            <PaperSurface
              tone={letter.style.paper}
              darkMode={isDark}
              ruling={settings.paperRuling}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: isFullPaper ? 0 : '3px 3px 0 0',
                overflow: 'hidden',
              }}
            >
              <VerticalMarginRuler progress={scrollProgress} dark={isDark} pageNum={pageCountEstimate} />

              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className={`paper-scroll ${isDark ? 'dark' : ''} platen-sheet-mask`}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  overflowY: 'auto',
                  paddingTop: isFullPaper ? 74 : 44,
                  paddingBottom: 64,
                  paddingLeft: isFullPaper ? 'clamp(52px, 8vw, 112px)' : Math.max(58, marginCfg.px * 0.82),
                  paddingRight: isFullPaper ? 'clamp(28px, 6vw, 88px)' : Math.max(40, marginCfg.px * 0.65),
                  transform: feedBump ? 'translateY(-3px)' : 'translateY(0)',
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <div style={{ maxWidth: isFullPaper ? 780 : undefined, margin: isFullPaper ? '0 auto' : undefined }}>
                  {/* Folio Stamp Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                    <FolioStamp date={letter.createdAt} folioNo={folioNo} dark={isDark} />
                    <button
                      type="button"
                      onClick={toggleRibbon}
                      className="font-ui no-print"
                      style={{
                        background: 'none',
                        border: 'none',
                        fontSize: 9.5,
                        letterSpacing: '0.16em',
                        textTransform: 'uppercase',
                        color: currentRibbon === 'red' ? redHex : inkHex,
                        opacity: 0.72,
                      }}
                      title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
                    >
                      {currentRibbon === 'red' ? '● Red ribbon' : '● Black ribbon'}
                    </button>
                  </div>

                  {letter.blocks.length === 0 && !speech.interim ? (
                    <div style={{ paddingTop: 64, textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.wake();
                          const line = FIRST_LINES[Math.floor(Math.random() * FIRST_LINES.length)];
                          appendBlocks([{ id: uid(), kind: 'text', text: line }], true);
                        }}
                        className="font-brand no-print"
                        style={{
                          background: 'none',
                          border: 'none',
                          fontSize: 18,
                          fontStyle: 'italic',
                          color: inkHex,
                          opacity: 0.56,
                          textDecoration: 'underline',
                          textDecorationStyle: 'dotted',
                        }}
                      >
                        Stuck? Borrow a first line
                      </button>
                      <div className="font-ui" style={{ marginTop: 22, fontSize: 12, color: inkHex, opacity: 0.4 }}>
                        Just start typing anywhere, or hold Space to speak…
                      </div>
                    </div>
                  ) : (
                    letter.blocks.map((block, idx) => (
                      <React.Fragment key={block.id}>
                        {settings.softPageBreaks && idx > 0 && idx % 6 === 0 && (
                          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '24px 0', opacity: 0.34 }}>
                            <div style={{ flex: 1, borderTop: `1px dashed ${inkHex}` }} />
                            <span className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.16em', color: inkHex }}>
                              FOLIO {Math.floor(idx / 6) + 1}
                            </span>
                            <div style={{ flex: 1, borderTop: `1px dashed ${inkHex}` }} />
                          </div>
                        )}
                        <LetterBlockView
                          block={block}
                          style={letter.style}
                          darkMode={isDark}
                          fontSize={baseFontSize}
                          index={idx}
                          total={letter.blocks.length}
                          revealCount={activeReveal?.blockId === block.id ? activeReveal.count : undefined}
                          canVoiceEdit={canUseLLM(settings.speech)}
                          onUpdate={(next) => updateBlock(block.id, next)}
                          onDelete={() => deleteBlock(block.id)}
                          onMove={(dir) => moveBlock(idx, dir)}
                          onVoiceEdit={(target) => {
                            setVoiceEditTarget(target);
                            setShowTextDock(true);
                          }}
                        />
                      </React.Fragment>
                    ))
                  )}

                  {/* Live graphite "pencil" draft */}
                  {speech.interim && (
                    <p
                      className="font-type"
                      aria-live="polite"
                      style={{
                        margin: '6px 0 0',
                        fontSize: baseFontSize,
                        lineHeight: 1.56,
                        color: inkHex,
                        opacity: 0.46,
                        fontStyle: 'italic',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {speech.interim}
                      <span ref={endRef} />
                    </p>
                  )}

                  {/* Active cursor anchor tracked by the brass sighting shoe on the platen */}
                  {!speech.interim && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 24, marginTop: 2 }}>
                      <span
                        ref={endRef}
                        className={listeningOrBusy ? undefined : 'cursor-blink'}
                        style={{
                          display: 'inline-block',
                          width: 2,
                          height: baseFontSize * 1.12,
                          background: currentRibbon === 'red' ? redHex : isDark ? '#d4b473' : '#23201c',
                        }}
                      />
                      {listeningOrBusy && (
                        <span className="font-ui no-print" aria-live="polite" style={{ fontSize: 11, letterSpacing: '0.08em', color: redHex }}>
                          {speech.transcribing ? 'Transcribing…' : composingAI ? 'Setting type…' : 'Listening in graphite…'}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Blind-embossed crescent watermark */}
                  <div style={{ marginTop: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, pointerEvents: 'none', userSelect: 'none' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" className={`embossed-mark ${isDark ? 'dark' : ''}`} aria-hidden="true">
                      <path d="M12 3a9 9 0 1 0 0 18 6.8 6.8 0 1 1 0-18z" fill="currentColor" />
                    </svg>
                    <span className={`font-brand embossed-mark ${isDark ? 'dark' : ''}`} style={{ fontSize: 13.5, fontStyle: 'italic' }}>
                      umbra
                    </span>
                  </div>
                </div>
              </div>
            </PaperSurface>
          </div>

          {/* THE HERO MACHINE: Precision Brass Platen, Twin Spools, Visible Woven Two-Tone Ribbon & Sliding Guide */}
          <PlatenMechanism
            cursorXPercent={cursorXPercent}
            ribbonMode={currentRibbon}
            strikeTick={strikeTick}
            bellTick={bellTick}
            listening={listeningOrBusy}
            audioLevel={speech.audioLevel}
            darkMode={isDark}
            fullWidth={isFullPaper}
            onToggleRibbon={toggleRibbon}
          />
        </div>
      </div>

      {/* Voice Edit diff preview */}
      {voiceEditDiff && (
        <div
          className="no-print fade-in-up"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            top: 64,
            zIndex: 35,
            width: 'min(520px, 92vw)',
            padding: 16,
            borderRadius: 10,
            background: '#1c1816',
            border: '1px solid rgba(212,180,115,0.4)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
            color: '#efe8db',
          }}
        >
          <div className="font-ui" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.14em', color: '#e0765a', marginBottom: 8 }}>
            Voice Edit · &ldquo;{voiceEditDiff.command}&rdquo;
          </div>
          <div className="font-ui" style={{ fontSize: 11.5, opacity: 0.55, textDecoration: 'line-through', marginBottom: 6, maxHeight: 54, overflow: 'hidden' }}>
            {blockPlainText(voiceEditDiff.before)}
          </div>
          <div className="font-type" style={{ fontSize: 13.5, marginBottom: 12, maxHeight: 96, overflowY: 'auto' }}>
            {blockPlainText(voiceEditDiff.after)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => { setVoiceEditDiff(null); setVoiceEditTarget(null); }} className="font-ui" style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid rgba(239,232,219,0.2)', background: 'none', fontSize: 12 }}>Discard</button>
            <button type="button" onClick={() => { onUpdateLetter((prev) => ({ ...prev, blocks: prev.blocks.map((b) => (b.id === voiceEditDiff.before.id ? voiceEditDiff.after : b)) }), true); setVoiceEditDiff(null); setVoiceEditTarget(null); showFlash('Applied voice edit'); }} className="font-ui" style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#b84a32', color: '#fff', fontSize: 12 }}>Accept</button>
          </div>
        </div>
      )}

      {/* Voice edit active banner */}
      {voiceEditTarget && !voiceEditDiff && (
        <div
          className="no-print fade-in-up"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: showTextDock ? 148 : 92,
            zIndex: 28,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 14px',
            borderRadius: 999,
            background: '#b84a32',
            color: '#fff6ee',
            fontSize: 11.5,
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
          }}
        >
          <IconSparkle size={13} />
          <span className="font-ui">Speak or type how to rewrite this block…</span>
          <button type="button" onClick={() => setVoiceEditTarget(null)} style={{ background: 'none', border: 'none', color: '#fff', opacity: 0.78, fontSize: 12 }}>Cancel</button>
        </div>
      )}

      {/* Slash block palette */}
      {showSlash && (
        <div
          className="no-print fade-in-up"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: showTextDock ? 148 : 92,
            zIndex: 30,
            width: 'min(360px, 92vw)',
            padding: 8,
            borderRadius: 10,
            background: 'rgba(26,22,20,0.96)',
            border: '1px solid rgba(212,180,115,0.32)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.52)',
            color: '#efe8db',
          }}
        >
          {SLASH_OPTIONS.map((opt) => (
            <button
              key={opt.cmd}
              type="button"
              onClick={() => {
                appendBlocks([opt.create()], false);
                setShowSlash(false);
              }}
              style={{ width: '100%', display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 10px', borderRadius: 6, background: 'none', border: 'none', textAlign: 'left', color: '#efe8db' }}
            >
              <span className="font-ui" style={{ fontSize: 11.5, fontWeight: 600, color: '#e0765a', width: 68 }}>{opt.cmd}</span>
              <span className="font-type" style={{ fontSize: 13.5 }}>{opt.label}</span>
              <span className="font-ui" style={{ fontSize: 10.5, opacity: 0.55, marginLeft: 'auto' }}>{opt.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* Flash & error toast */}
      {(flash || speech.error) && (
        <div
          className="no-print fade-in-up font-ui"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: showTextDock ? 146 : 90,
            zIndex: 29,
            padding: '5px 14px',
            borderRadius: 999,
            background: speech.error ? 'rgba(184,74,50,0.96)' : 'rgba(26,22,20,0.92)',
            color: '#f5eee0',
            border: '1px solid rgba(212,180,115,0.28)',
            fontSize: 11.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>{speech.error || flash}</span>
          {speech.error && <button type="button" onClick={speech.clearError} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 12 }}>×</button>}
        </div>
      )}

      {/* Optional typing strip (for slash commands / multiline paste / voice edit) */}
      {showTextDock && (
        <div
          className="no-print fade-in-up"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: 88,
            zIndex: 26,
            width: 'min(580px, 92vw)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 10,
            background: 'rgba(24,20,18,0.95)',
            border: '1px solid rgba(212,180,115,0.32)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
            color: '#efe8db',
          }}
        >
          <textarea
            rows={1}
            value={draftInput}
            onChange={(e) => { setDraftInput(e.target.value); soundEngine.wake(); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleDockSubmit();
              }
            }}
            placeholder={voiceEditTarget ? 'Type edit instruction…' : 'Paste paragraph or /title, /code, /table, /todo, /diagram…'}
            className="font-ui"
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: 12.5, color: '#efe8db' }}
          />
          <button
            type="button"
            onClick={handleDockSubmit}
            className="font-ui"
            style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: currentRibbon === 'red' ? '#b84a32' : '#d4b473', color: currentRibbon === 'red' ? '#fff6ee' : '#1e1914', fontSize: 11.5, fontWeight: 600 }}
          >
            {voiceEditTarget ? 'Apply' : 'Strike'}
          </button>
        </div>
      )}

      {/* Anchored desk-edge mechanical dock + vintage round Talk keycap */}
      <div
        className="no-print"
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          bottom: 16,
          zIndex: 27,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div
          className={`desk-dock focus-fade ${chromeDimmed ? 'focus-dimmed' : ''}`}
          style={{ position: 'relative' }}
        >
          {/* Two-tone Ribbon Lever */}
          <button
            type="button"
            onClick={toggleRibbon}
            title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
            className="font-ui"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 10.5,
              letterSpacing: '0.08em',
              background: currentRibbon === 'red' ? 'rgba(184,74,50,0.28)' : 'rgba(255,255,255,0.07)',
              border: `1px solid ${currentRibbon === 'red' ? 'rgba(224,118,90,0.6)' : 'rgba(239,232,219,0.18)'}`,
              color: currentRibbon === 'red' ? '#f5b09f' : '#e6dfd1',
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: currentRibbon === 'red' ? '#e0765a' : '#23201c', border: '1px solid rgba(255,255,255,0.4)' }} />
            {currentRibbon === 'red' ? 'RED' : 'BLK'}
          </button>

          <div style={{ width: 1, height: 18, background: 'rgba(212,180,115,0.22)' }} />

          <button type="button" style={dockIconBtn} onClick={() => setShowSlash((s) => !s)} title="Insert block (/)">
            <span className="font-ui" style={{ fontSize: 14, fontWeight: 600 }}>/</span>
          </button>
          <button type="button" style={dockIconBtn} onClick={() => setShowTextDock((s) => !s)} title="Toggle paste/command strip">
            <IconKeyboard size={15} />
          </button>
          <button type="button" style={dockIconBtn} onClick={cycleRuling} title="Cycle paper ruling">
            <IconGrid size={14} />
          </button>
          <button type="button" style={dockIconBtn} onClick={cycleFastener} title="Cycle sheet fastener">
            <IconPaperclip size={14} />
          </button>
          <button
            type="button"
            style={dockIconBtn}
            onClick={() => setOpenMenu((m) => (m === 'paper' ? null : 'paper'))}
            title="Daylight paper & ribbon wear"
          >
            <IconDoc size={14} />
          </button>
          <button
            type="button"
            style={{ ...dockIconBtn, color: settings.lampOn ? '#f0daa6' : 'inherit', opacity: settings.lampOn ? 1 : 0.78 }}
            onClick={() => onUpdateSettings({ lampOn: !settings.lampOn })}
            title="Toggle desk reading lamp"
          >
            <IconLamp size={15} filled={settings.lampOn} />
          </button>

          {openMenu === 'paper' && (
            <div
              className="fade-in-up"
              style={{
                position: 'absolute',
                right: 0,
                bottom: 50,
                minWidth: 196,
                borderRadius: 8,
                padding: 8,
                background: 'rgba(26,22,20,0.96)',
                border: '1px solid rgba(212,180,115,0.32)',
                boxShadow: '0 14px 32px rgba(0,0,0,0.52)',
                color: '#efe8db',
              }}
            >
              <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.14em', opacity: 0.55, padding: '2px 8px 4px', textTransform: 'uppercase' }}>Paper tone</div>
              {PAPER_TONES.filter((p) => p.id !== 'obsidian').map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { onUpdateLetter((prev) => ({ ...prev, style: { ...prev.style, paper: p.id } }), false); setOpenMenu(null); }}
                  className="font-ui"
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', borderRadius: 5, background: letter.style.paper === p.id ? 'rgba(212,180,115,0.2)' : 'none', border: 'none', fontSize: 11.5, color: '#efe8db' }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: p.bg, border: '1px solid rgba(255,255,255,0.25)' }} />
                  {p.label}
                </button>
              ))}
              <div style={{ height: 1, background: 'rgba(212,180,115,0.2)', margin: '6px 4px' }} />
              <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.14em', opacity: 0.55, padding: '2px 8px 4px', textTransform: 'uppercase' }}>Ribbon wear</div>
              {RIBBONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => { onUpdateLetter((prev) => ({ ...prev, style: { ...prev.style, ribbon: r.id } }), false); setOpenMenu(null); }}
                  className="font-ui"
                  style={{ width: '100%', textAlign: 'left', padding: '5px 8px', borderRadius: 5, background: letter.style.ribbon === r.id ? 'rgba(212,180,115,0.2)' : 'none', border: 'none', fontSize: 11.5, color: '#efe8db' }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Physical round vintage typewriter keycap (always crisp even when focus mode dims!) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.wake();
            speech.toggle();
          }}
          aria-label={speech.listening ? 'Stop dictation' : 'Start dictation'}
          title={speech.listening ? 'Stop recording' : 'Tap to talk (or hold Space)'}
          className={`talk-keycap ${speech.listening ? 'pressed live-ring' : ''}`}
        >
          {speech.listening ? <IconStop size={15} /> : <IconMic size={16} />}
          <span className="font-ui" style={{ fontSize: 7.5, letterSpacing: '0.1em', fontWeight: 600 }}>
            {speech.listening ? 'STOP' : 'TALK'}
          </span>
        </button>
      </div>
    </DeskBackdrop>
  );
}
