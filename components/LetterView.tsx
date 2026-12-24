'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FASTENERS,
  FIRST_LINES,
  LetterBlock,
  LetterSnapshot,
  MarginNote,
  PAPER_RULINGS,
  PAPER_TONES,
  PURIST_CHAR_LIMIT,
  RIBBONS,
  UmbraLetter,
  UmbraSettings,
  blockPlainText,
  formatReadTime,
  getEffectiveInkHex,
  getMargin,
  getScale,
  letterCharCount,
  letterPlainText,
  letterToMarkdown,
  letterWordCount,
  normalizeTag,
  uid,
} from '@/lib/types';
import { soundEngine } from '@/lib/audio';
import { useSpeech } from '@/lib/speech';
import { canUseLLM, composeTranscript, rewriteBlockWithVoice } from '@/lib/composer';
import { detectVocabularyCorrection, parseMachineVoiceCommand } from '@/lib/commands';
import { looksLikeMarkdown, parseMarkdownToBlocks } from '@/lib/markdown';
import { parseSlashBlock } from '@/lib/transcript';
import {
  VoiceMutation,
  applyVoiceMutation,
  buildBlockFromVoiceIntent,
  detectLiveVoiceIntent,
  parseSpokenStructuredBlock,
  parseVoiceMutation,
} from '@/lib/voiceIntent';
import { detectInlineMarginCalc, evaluateMarginMath } from '@/lib/marginCalc';
import { copyLetterPNG, copyText, downloadMarkdown, exportLetterPNG, printLetter } from '@/lib/export';
import { buildShareUrl } from '@/lib/share';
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
import { SlashMenu } from './SlashMenu';
import { HistoryDrawer } from './HistoryDrawer';
import { ReplayModal } from './ReplayModal';
import { LetterBlockView } from './blocks/LetterBlockView';
import { DiagramBlock } from './blocks/DiagramBlock';
import {
  IconArrowLeft,
  IconBell,
  IconClose,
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

type PopoverMenu = null | 'paper' | 'share';

export function LetterView({
  letter,
  folioNo,
  settings,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onNewSheet,
  onOpenShortcuts,
  onUpdateLetter,
  onUpdateSettings,
  onToggleDarkMode,
  onBack,
  disableHotkeys = false,
}: {
  letter: UmbraLetter;
  folioNo: number;
  settings: UmbraSettings;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onNewSheet: () => void;
  onOpenShortcuts: () => void;
  onUpdateLetter: (updater: (prev: UmbraLetter) => UmbraLetter, recordHistory?: boolean) => void;
  onUpdateSettings: (patch: Partial<UmbraSettings>) => void;
  onToggleDarkMode: (x: number, y: number, forcedTarget?: boolean) => void;
  onBack: () => void;
  disableHotkeys?: boolean;
}) {
  const [openMenu, setOpenMenu] = useState<PopoverMenu>(null);
  const [showSlash, setShowSlash] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [showMarginPanel, setShowMarginPanel] = useState(false);
  const [showTextDock, setShowTextDock] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [draftInput, setDraftInput] = useState('');
  const [newMarginNote, setNewMarginNote] = useState('');
  const [flash, setFlash] = useState<{ id: number; msg: string } | null>(null);
  const [vocabSuggestion, setVocabSuggestion] = useState<string | null>(null);
  const [strikeTick, setStrikeTick] = useState(0);
  const [bellTick, setBellTick] = useState(0);
  const [feedBump, setFeedBump] = useState(false);
  const [focusWriting, setFocusWriting] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [cursorXPercent, setCursorXPercent] = useState(0.14);
  const [composingAI, setComposingAI] = useState(false);
  const [wideViewport, setWideViewport] = useState(false);
  const [metricMode, setMetricMode] = useState<'chars' | 'words' | 'time'>('chars');
  const [activeReveal, setActiveReveal] = useState<{ blockId: string; count: number; total: number } | null>(null);

  const [voiceEditTarget, setVoiceEditTarget] = useState<LetterBlock | null>(null);
  const [voiceEditDiff, setVoiceEditDiff] = useState<{ before: LetterBlock; after: LetterBlock; command: string } | null>(null);

  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLSpanElement>(null);
  const dragFromRef = useRef<number | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashSeqRef = useRef(0);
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
  const wordCount = letterWordCount(letter);
  const readTimeLabel = formatReadTime(wordCount);
  const pageCountEstimate = Math.max(1, Math.ceil(Math.max(1, charCount) / 1800));
  const currentRibbon = settings.ribbonInkMode;
  const topBarInk = isFullPaper && !isDark ? '#23201c' : '#efe8db';
  const topBarMuted = isFullPaper && !isDark ? 'rgba(35,32,28,0.72)' : 'rgba(239,232,219,0.78)';
  const topBarDivider = isFullPaper && !isDark ? 'rgba(35,32,28,0.18)' : 'rgba(239,232,219,0.2)';
  const marginNotes = letter.marginNotes ?? [];

  const showFlash = useCallback((msg: string) => {
    flashSeqRef.current += 1;
    const id = flashSeqRef.current;
    setFlash({ id, msg });
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setFlash((cur) => (cur?.id === id ? null : cur));
    }, 2500);
  }, []);

  const saveSnapshot = useCallback(
    (reason: string, blocksOverride?: LetterBlock[]) => {
      onUpdateLetter((prev) => {
        const snap: LetterSnapshot = {
          id: uid(),
          savedAt: new Date().toISOString(),
          reason,
          blocks: blocksOverride ?? prev.blocks,
        };
        return { ...prev, snapshots: [...(prev.snapshots ?? []).slice(-29), snap] };
      }, false);
    },
    [onUpdateLetter],
  );

  const addMarginNote = useCallback(
    (text: string, color: 'red' | 'pencil' = 'red') => {
      const clean = text.trim();
      if (!clean) return;
      const note: MarginNote = { id: uid(), text: clean, createdAt: new Date().toISOString(), color };
      onUpdateLetter((prev) => ({ ...prev, marginNotes: [...(prev.marginNotes ?? []), note] }), false);
      soundEngine.play('clip');
      showFlash('Pinned margin note');
    },
    [onUpdateLetter, showFlash],
  );

  const deleteMarginNote = useCallback(
    (id: string) => {
      onUpdateLetter((prev) => ({ ...prev, marginNotes: (prev.marginNotes ?? []).filter((n) => n.id !== id) }), false);
    },
    [onUpdateLetter],
  );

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
    soundEngine.play('ribbon');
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

  useEffect(() => {
    soundEngine.play('feed');
  }, [letter.id]);

  useEffect(() => {
    const check = () => setWideViewport(window.innerWidth >= 1180);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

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
      if (char === '\n') {
        lastStrikeColRef.current = 0;
        triggerFeedBump();
        soundEngine.play('return');
      } else {
        lastStrikeColRef.current += 1;
        soundEngine.play(char === ' ' ? 'space' : 'key');
        if (settingsRef.current.bellEnabled && lastStrikeColRef.current === 55) ringMarginBell();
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
        if (nextText.length === 0) blocks.pop();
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

      // Hands-free machine voice commands!
      const cmd = parseMachineVoiceCommand(clean);
      if (cmd) {
        if (cmd.type === 'ribbon') {
          onUpdateSettings({ ribbonInkMode: cmd.mode });
          soundEngine.play('ribbon');
          showFlash(cmd.mode === 'red' ? 'Terracotta red ribbon engaged' : 'Iron-gall black ribbon engaged');
          return;
        }
        if (cmd.type === 'darkMode') {
          onToggleDarkMode(window.innerWidth - 110, 28, cmd.targetDark);
          return;
        }
        if (cmd.type === 'marginNote') {
          addMarginNote(cmd.text, 'red');
          return;
        }
        if (cmd.type === 'title') {
          appendBlocks([{ id: uid(), kind: 'title', text: cmd.text }], true);
          return;
        }
        if (cmd.type === 'undo') return onUndo();
        if (cmd.type === 'redo') return onRedo();
        if (cmd.type === 'newSheet') return onNewSheet();
      }

      if (/^\/(title|code|table|todo|checklist|quote|diagram)\b/i.test(clean)) {
        appendBlocks([parseSlashBlock(clean, clean)], false);
        return;
      }

      // Hands-free spoken mutations on existing table/checklist/diagram blocks
      const mutation: VoiceMutation | null = parseVoiceMutation(clean);
      if (mutation) {
        const applied = applyVoiceMutation(letterRef.current.blocks, mutation);
        if (applied) {
          saveSnapshot(`Before voice edit: ${clean}`, letterRef.current.blocks);
          onUpdateLetter((prev) => ({ ...prev, blocks: applied.blocks }), true);
          triggerFeedBump();
          triggerFocusPulse();
          setStrikeTick((t) => t + 1);
          soundEngine.play(applied.sound);
          showFlash(applied.message);
          return;
        }
      }

      // Spoken arithmetic helper ("calculate 15% of 4,200" / "what is 240 times 1.18")
      const spokenCalc = evaluateMarginMath(clean, true);
      if (spokenCalc) {
        appendBlocks([{ id: uid(), kind: 'text', text: `${spokenCalc.expression} = ${spokenCalc.formatted}`, rawTranscript: clean }], true);
        showFlash(`Calculated = ${spokenCalc.formatted}`);
        return;
      }

      const ribbonAccent: 'red' | undefined = settingsRef.current.ribbonInkMode === 'red' ? 'red' : undefined;
      const spokenStructured = parseSpokenStructuredBlock(clean);
      if (spokenStructured) {
        if (settingsRef.current.puristMode && letterCharCount(letterRef.current) >= PURIST_CHAR_LIMIT) {
          ringMarginBell();
          showFlash('Purist 3,000-character sheet is full.');
          return;
        }
        const initialBlock: LetterBlock = spokenStructured.accent ? spokenStructured : { ...spokenStructured, accent: ribbonAccent };
        if (!canUseLLM(settingsRef.current.speech)) {
          appendBlocks([initialBlock], false);
          return;
        }
        saveSnapshot('Before AI compose', letterRef.current.blocks);
        onUpdateLetter((prev) => ({ ...prev, blocks: [...prev.blocks, initialBlock] }), true);
        triggerFeedBump();
        triggerFocusPulse();
        setStrikeTick((t) => t + 1);
        soundEngine.play(initialBlock.kind === 'table' || initialBlock.kind === 'diagram' ? 'feed' : 'return');
        setComposingAI(true);
        const { blocks, usedAI, warning } = await composeTranscript(clean, settingsRef.current.speech);
        setComposingAI(false);
        if (warning) showFlash(warning);
        if (usedAI && blocks.length > 0) {
          const stamped: LetterBlock[] = blocks.map((b) => ({
            ...b,
            accent: b.accent ?? ribbonAccent,
            rawTranscript: b.rawTranscript ?? clean,
          }));
          onUpdateLetter((prev) => {
            const idx = prev.blocks.findIndex((b) => b.id === initialBlock.id);
            if (idx === -1) return prev;
            const next = [...prev.blocks];
            next.splice(idx, 1, ...stamped);
            return { ...prev, blocks: next };
          }, false);
          const last = stamped[stamped.length - 1];
          if (last.kind === 'table' || last.kind === 'diagram') soundEngine.play('feed');
        }
        return;
      }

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

      saveSnapshot('Before AI compose', letterRef.current.blocks);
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
    [
      addMarginNote,
      appendBlocks,
      onNewSheet,
      onRedo,
      onToggleDarkMode,
      onUndo,
      onUpdateLetter,
      onUpdateSettings,
      ringMarginBell,
      runVoiceEdit,
      saveSnapshot,
      showFlash,
      startReveal,
      stopReveal,
      triggerFeedBump,
      triggerFocusPulse,
      voiceEditTarget,
    ],
  );

  const speech = useSpeech({ settings: settings.speech, onFinal: handleFinalTranscript });
  const liveVoicePreview = useMemo(() => {
    if (!speech.interim) return null;
    const intent = detectLiveVoiceIntent(speech.interim);
    if (!intent) return null;
    const block = buildBlockFromVoiceIntent(intent, speech.interim);
    return { intent, block: { ...block, id: 'live-voice-preview' } };
  }, [speech.interim]);
  const liveCalc = useMemo(() => {
    const last = letter.blocks[letter.blocks.length - 1];
    if (!last || last.kind !== 'text') return null;
    const hit = detectInlineMarginCalc(last.text);
    return hit ? { blockId: last.id, ...hit } : null;
  }, [letter.blocks]);

  const listeningOrBusy = speech.listening || speech.transcribing || composingAI;
  const chromeDimmed =
    (focusWriting || speech.listening) &&
    !openMenu &&
    !showSlash &&
    !showTextDock &&
    !showHistory &&
    !showReplay &&
    !showMarginPanel &&
    !voiceEditTarget &&
    !voiceEditDiff;

  // Smart Markdown paste outside form controls
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const text = e.clipboardData?.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      if (looksLikeMarkdown(text)) {
        const parsed = parseMarkdownToBlocks(text);
        if (parsed.length > 0) {
          saveSnapshot('Before Markdown paste');
          appendBlocks(parsed, false);
          showFlash(`Pasted ${parsed.length} Markdown block${parsed.length === 1 ? '' : 's'}`);
          return;
        }
      }
      appendBlocks([{ id: uid(), kind: 'text', text: text.trim() }], false);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [appendBlocks, saveSnapshot, showFlash]);

  // Measure horizontal cursor ratio for the Brass Platen sighting guide
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (!endRef.current || !sheetRef.current) return;
      const sRect = sheetRef.current.getBoundingClientRect();
      const eRect = endRef.current.getBoundingClientRect();
      if (sRect.width > 0) {
        setCursorXPercent(Math.max(0.06, Math.min(0.92, (eRect.left - sRect.left) / sRect.width)));
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [letter.blocks, speech.interim, activeReveal?.count, strikeTick, isFullPaper]);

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
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const wake = () => {
      if (focusWriting && !speech.listening) setFocusWriting(false);
    };
    window.addEventListener('pointermove', wake);
    return () => window.removeEventListener('pointermove', wake);
  }, [focusWriting, speech.listening]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, button, [contenteditable="true"]'));

    const onKeyDown = (e: KeyboardEvent) => {
      if (disableHotkeys) return;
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
        if (showHistory) return setShowHistory(false);
        if (showMarginPanel) return setShowMarginPanel(false);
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

      if (e.metaKey || e.ctrlKey || e.altKey || e.key === '?') return;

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
  }, [
    activeReveal,
    disableHotkeys,
    handleDirectBackspace,
    onBack,
    onRedo,
    onUndo,
    openMenu,
    showHistory,
    showMarginPanel,
    showSlash,
    showTextDock,
    speech,
    stopReveal,
    toggleRibbon,
    triggerFocusPulse,
    typeDirectChar,
    voiceEditTarget,
  ]);

  const handleDockSubmit = () => {
    const raw = draftInput.trim();
    if (!raw) return;
    soundEngine.wake();
    setDraftInput('');
    if (voiceEditTarget) {
      void runVoiceEdit(voiceEditTarget, raw);
      return;
    }
    if (looksLikeMarkdown(raw)) {
      const blocks = parseMarkdownToBlocks(raw);
      if (blocks.length) {
        saveSnapshot('Before Markdown paste');
        appendBlocks(blocks, false);
        setShowTextDock(false);
        return;
      }
    }
    const block = parseSlashBlock(raw);
    appendBlocks([block], block.kind === 'text' || block.kind === 'title');
    if (block.kind !== 'text') setShowTextDock(false);
  };

  const updateBlock = (id: string, next: LetterBlock) => {
    onUpdateLetter((prev) => ({ ...prev, blocks: prev.blocks.map((b) => (b.id === id ? next : b)) }), false);
  };

  const handleTextEditCommit = (before: string, after: string) => {
    const word = detectVocabularyCorrection(before, after);
    if (!word) return;
    const existing = settingsRef.current.speech.vocabulary.toLowerCase();
    if (existing.includes(word.toLowerCase())) return;
    setVocabSuggestion(word);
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

  const handleDropBlock = (toIndex: number) => {
    const fromIndex = dragFromRef.current;
    dragFromRef.current = null;
    if (fromIndex === null || fromIndex === toIndex) return;
    onUpdateLetter((prev) => {
      const copy = [...prev.blocks];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return { ...prev, blocks: copy };
    }, true);
    soundEngine.play('feed');
  };

  const cycleRuling = () => {
    const ids = PAPER_RULINGS.map((r) => r.id);
    const next = ids[(ids.indexOf(settings.paperRuling) + 1) % ids.length];
    onUpdateSettings({ paperRuling: next });
    soundEngine.play('clip');
    showFlash(`Paper: ${PAPER_RULINGS.find((r) => r.id === next)?.label}`);
  };

  const cycleFastener = () => {
    const ids = FASTENERS.map((f) => f.id);
    const next = ids[(ids.indexOf(settings.fastener) + 1) % ids.length];
    onUpdateSettings({ fastener: next });
    soundEngine.play('clip');
    showFlash(`Fastener: ${FASTENERS.find((f) => f.id === next)?.label}`);
  };

  const handleKnobFeedLine = useCallback(() => {
    soundEngine.wake();
    soundEngine.play('feed');
    triggerFeedBump();
    triggerFocusPulse();
    setStrikeTick((t) => t + 1);
    onUpdateLetter((prev) => {
      const blocks = [...prev.blocks];
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'text') {
        blocks[blocks.length - 1] = { ...last, text: last.text + '\n' };
      } else {
        blocks.push({ id: uid(), kind: 'text', text: '\n' });
      }
      return { ...prev, blocks };
    }, false);
  }, [onUpdateLetter, triggerFeedBump, triggerFocusPulse]);

  const metricLabel =
    metricMode === 'chars'
      ? settings.puristMode
        ? `${charCount.toLocaleString()} / ${PURIST_CHAR_LIMIT}`
        : `${charCount.toLocaleString()} · p.${pageCountEstimate}`
      : metricMode === 'words'
        ? `${wordCount.toLocaleString()} ${wordCount === 1 ? 'word' : 'words'}`
        : readTimeLabel;

  const handleExportPNG = async (preset: 'sheet' | 'story' | 'card-4x5' | 'card-16x9') => {
    setOpenMenu(null);
    try {
      await exportLetterPNG(letter, { preset, includePlaten: preset !== 'sheet', darkMode: isDark });
      showFlash(`Saved ${preset} PNG`);
    } catch {
      showFlash('Could not render PNG.');
    }
  };

  const handleCopyPNG = async () => {
    setOpenMenu(null);
    const ok = await copyLetterPNG(letter, { preset: 'card-4x5', darkMode: isDark });
    showFlash(ok ? 'Copied PNG card to clipboard' : 'Clipboard image copy unavailable — try Save PNG');
  };

  const handleCopyShareLink = async () => {
    setOpenMenu(null);
    const { url, tooLong } = await buildShareUrl(letter);
    const ok = await copyText(url);
    if (!ok) return showFlash('Could not copy share link');
    showFlash(tooLong ? 'Copied link (long sheet — some apps may trim URLs)' : 'Copied zero-backend share link');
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

  const showGutter = isFullPaper && wideViewport && marginNotes.length > 0;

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

      {/* Slim top desk rail */}
      <header
        className={`no-print focus-fade letter-header ${chromeDimmed ? 'focus-dimmed' : ''}`}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 52,
          zIndex: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 22px',
          color: topBarInk,
          background: isFullPaper
            ? isDark
              ? 'linear-gradient(180deg, rgba(22,20,25,0.82) 0%, rgba(22,20,25,0.34) 68%, rgba(22,20,25,0) 100%)'
              : 'linear-gradient(180deg, rgba(241,235,224,0.84) 0%, rgba(241,235,224,0.32) 68%, rgba(241,235,224,0) 100%)'
            : undefined,
          transition: 'color 0.25s ease, opacity 0.6s ease, background 0.3s ease',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="font-ui tactile"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', fontSize: 11.5, letterSpacing: '0.08em', color: topBarMuted, padding: '4px 6px' }}
          title="Back to tray (Esc)"
        >
          <IconArrowLeft size={15} /> Tray
        </button>

        <div style={{ width: 1, height: 15, background: topBarDivider }} />

        <button type="button" className="tactile" onClick={onUndo} disabled={!canUndo} style={{ ...dockIconBtn, opacity: canUndo ? 0.88 : 0.36 }} title="Undo (Ctrl/Cmd + Z)">
          <IconUndo size={14} />
        </button>
        <button type="button" className="tactile" onClick={onRedo} disabled={!canRedo} style={{ ...dockIconBtn, opacity: canRedo ? 0.88 : 0.36 }} title="Redo (Ctrl/Cmd + Shift + Z)">
          <IconRedo size={14} />
        </button>

        <button
          type="button"
          onClick={() => setShowHistory(true)}
          className="font-ui tactile hide-xs"
          style={{ background: 'none', border: 'none', fontSize: 10.5, letterSpacing: '0.08em', color: topBarMuted, padding: '4px 6px' }}
          title="Revision timeline"
        >
          History{(letter.snapshots?.length ?? 0) > 0 ? ` (${letter.snapshots!.length})` : ''}
        </button>

        <span style={{ flex: 1 }} />

        {activeReveal && (
          <button
            type="button"
            onClick={stopReveal}
            className="font-ui tactile"
            style={{
              background: isFullPaper && !isDark ? 'rgba(35,32,28,0.08)' : 'rgba(212,180,115,0.16)',
              border: `1px solid ${isFullPaper && !isDark ? 'rgba(35,32,28,0.2)' : 'rgba(212,180,115,0.35)'}`,
              borderRadius: 999,
              padding: '3px 10px',
              fontSize: 10.5,
              color: topBarInk,
            }}
          >
            Skip
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMarginPanel((s) => !s)}
          className="font-ui tactile hide-xs"
          style={{ background: 'none', border: 'none', fontSize: 10.5, letterSpacing: '0.06em', color: marginNotes.length > 0 ? redHex : topBarMuted, padding: '4px 6px' }}
          title="Add or view margin notes"
        >
          Notes{marginNotes.length > 0 ? ` (${marginNotes.length})` : ''}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.play('clip');
            setMetricMode((m) => (m === 'chars' ? 'words' : m === 'words' ? 'time' : 'chars'));
          }}
          className="font-ui tactile"
          title="Click to cycle characters, word count & reading time"
          style={{
            background: 'none',
            border: 'none',
            padding: '3px 6px',
            fontSize: 11,
            opacity: 0.68,
            fontVariantNumeric: 'tabular-nums',
            color: topBarInk,
          }}
        >
          <span key={metricMode} className="copy-pop">
            {metricLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateSettings({ writingView: isFullPaper ? 'desk' : 'full' })}
          className="font-ui tactile hide-mobile"
          title={isFullPaper ? 'Zoom out to framed desk view' : 'Expand to full-bleed paper'}
          style={{
            background: !isFullPaper ? 'rgba(212,180,115,0.16)' : 'none',
            border: `1px solid ${!isFullPaper ? 'rgba(212,180,115,0.42)' : topBarDivider}`,
            borderRadius: 999,
            padding: '4px 10px',
            fontSize: 10.5,
            letterSpacing: '0.06em',
            color: !isFullPaper ? '#f2dfa8' : topBarMuted,
          }}
        >
          {isFullPaper ? 'Desk view' : 'Full paper'}
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="font-ui tactile hide-mobile"
          title="Keyboard & voice shortcuts (?)"
          style={{ background: 'none', border: `1px solid ${topBarDivider}`, borderRadius: '50%', width: 24, height: 24, fontSize: 11, color: topBarMuted, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
        >
          ?
        </button>

        <EclipseButton darkMode={isDark} onTrigger={onToggleDarkMode} onLightPaper={isFullPaper} />

        <div style={{ position: 'relative' }}>
          <button type="button" className="tactile" onClick={() => setOpenMenu((m) => (m === 'share' ? null : 'share'))} style={{ ...dockIconBtn, opacity: 0.88 }} title="Export sheet">
            <IconShare size={15} />
          </button>
          {openMenu === 'share' && (
            <div
              className="menu-pop"
              style={{
                position: 'absolute',
                right: 0,
                top: 34,
                minWidth: 250,
                borderRadius: 10,
                padding: 7,
                background: 'rgba(26,22,20,0.97)',
                border: '1px solid rgba(212,180,115,0.32)',
                boxShadow: '0 20px 44px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,244,218,0.08)',
                color: '#efe8db',
                zIndex: 35,
              }}
            >
              {[
                { label: 'Watch time-lapse replay (9:16 video)…', run: () => { setOpenMenu(null); setShowReplay(true); } },
                { label: 'Copy share link (#s=…)', run: () => void handleCopyShareLink() },
                { label: 'Copy plain text', run: async () => { const ok = await copyText(letterPlainText(letter)); showFlash(ok ? 'Copied text' : 'Copy blocked'); setOpenMenu(null); } },
                { label: 'Copy Markdown', run: async () => { const ok = await copyText(letterToMarkdown(letter)); showFlash(ok ? 'Copied Markdown' : 'Copy blocked'); setOpenMenu(null); } },
                { label: 'Download Markdown (.md)', run: () => { downloadMarkdown(letter); setOpenMenu(null); showFlash('Downloaded .md'); } },
                { label: 'Copy PNG Card (with Platen)', run: () => void handleCopyPNG() },
                { label: 'Save 4:5 Card PNG (with Platen)…', run: () => void handleExportPNG('card-4x5') },
                { label: 'Save 16:9 Card PNG (with Platen)…', run: () => void handleExportPNG('card-16x9') },
                { label: 'Save Story 9:16 PNG (with Platen)…', run: () => void handleExportPNG('story') },
                { label: 'Save full sheet PNG…', run: () => void handleExportPNG('sheet') },
                { label: 'Print / Save as PDF…', run: () => { setOpenMenu(null); printLetter(); } },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.run}
                  className="font-ui menu-item"
                  style={{ width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 5, background: 'none', border: 'none', fontSize: 11.5, color: '#efe8db' }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Click-outside dismissal scrim for floating popovers */}
      {(openMenu || showMarginPanel) && (
        <div
          className="no-print"
          aria-hidden="true"
          onClick={() => {
            setOpenMenu(null);
            setShowMarginPanel(false);
          }}
          style={{ position: 'fixed', inset: 0, zIndex: 22 }}
        />
      )}

      {/* Main Writing Stage */}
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
          transition: 'padding 0.42s cubic-bezier(0.19, 1, 0.22, 1)',
        }}
      >
        <div
          key={letter.id}
          className="sheet-roll-in"
          style={{ position: 'relative', width: '100%', maxWidth: isFullPaper ? '100%' : 816, height: '100%', display: 'flex', flexDirection: 'column', transition: 'max-width 0.44s cubic-bezier(0.19, 1, 0.22, 1)' }}
        >
          {!isFullPaper && (
            <>
              <div className="no-print" aria-hidden="true" style={{ position: 'absolute', inset: '6px -8px 26px -10px', borderRadius: 3, background: isDark ? '#1a171e' : '#cfc5b2', transform: 'rotate(-1.1deg)', boxShadow: '0 18px 36px rgba(0,0,0,0.44)', pointerEvents: 'none' }} />
              <div className="no-print" aria-hidden="true" style={{ position: 'absolute', inset: '4px 10px 26px 8px', borderRadius: 3, background: isDark ? '#211d26' : '#ddd4c3', transform: 'rotate(0.8deg)', boxShadow: '0 14px 28px rgba(0,0,0,0.34)', pointerEvents: 'none' }} />
            </>
          )}

          <div
            ref={sheetRef}
            className={isFullPaper ? '' : `drafting-sheet ${isDark ? 'dark-sheet' : ''}`}
            style={{
              position: 'relative',
              flex: 1,
              minHeight: 0,
              borderRadius: isFullPaper ? 0 : '3px 3px 0 0',
              overflow: 'visible',
              transition: 'border-radius 0.35s cubic-bezier(0.19, 1, 0.22, 1), box-shadow 0.35s ease',
            }}
          >
            {!isFullPaper && <FastenerMark fastener={settings.fastener} dark={isDark} />}

            <PaperSurface
              tone={letter.style.paper}
              darkMode={isDark}
              ruling={settings.paperRuling}
              style={{ position: 'relative', width: '100%', height: '100%', borderRadius: isFullPaper ? 0 : '3px 3px 0 0', overflow: 'hidden' }}
            >
              <VerticalMarginRuler progress={scrollProgress} dark={isDark} pageNum={pageCountEstimate} />

              {/* Right-gutter live Margin Notes on wide full-paper screens */}
              {showGutter && (
                <aside
                  className="no-print"
                  aria-label="Margin notes"
                  style={{
                    position: 'absolute',
                    right: 26,
                    top: 108,
                    width: 190,
                    zIndex: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  {marginNotes.map((n, i) => (
                    <div
                      key={n.id}
                      className="margin-note-card"
                      style={{
                        position: 'relative',
                        transform: `rotate(${i % 2 === 0 ? -1.4 : 1.1}deg)`,
                        borderLeft: `2px solid ${n.color === 'red' ? redHex : `${inkHex}55`}`,
                        color: n.color === 'red' ? redHex : inkHex,
                        opacity: n.color === 'red' ? 0.85 : 0.65,
                        fontSize: 11.5,
                        lineHeight: 1.45,
                      }}
                    >
                      <div className="font-brand" style={{ fontStyle: 'italic' }}>{n.text}</div>
                      <button
                        type="button"
                        onClick={() => deleteMarginNote(n.id)}
                        title="Remove margin note"
                        style={{ position: 'absolute', right: 0, top: -6, background: 'none', border: 'none', fontSize: 11, color: 'inherit', opacity: 0.45 }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </aside>
              )}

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
                  paddingRight: isFullPaper ? (showGutter ? 240 : 'clamp(28px, 6vw, 88px)') : Math.max(40, marginCfg.px * 0.65),
                  transform: feedBump ? 'translateY(-3px)' : 'translateY(0)',
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <div style={{ maxWidth: isFullPaper ? 760 : undefined, margin: isFullPaper ? '0 auto' : undefined }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 24 }}>
                    <div style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <FolioStamp date={letter.createdAt} folioNo={folioNo} dark={isDark} />
                      {(letter.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="font-ui no-print"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 9.5,
                            padding: '1.5px 7px',
                            borderRadius: 999,
                            background: isDark ? 'rgba(212,180,115,0.14)' : 'rgba(184,74,50,0.09)',
                            color: isDark ? '#ecd49c' : '#9c3a24',
                          }}
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateLetter((prev) => ({
                                ...prev,
                                tags: (prev.tags ?? []).filter((t) => t !== tag),
                              }));
                              soundEngine.play('clip');
                            }}
                            aria-label={`Remove tag ${tag}`}
                            style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', opacity: 0.7, fontSize: 10.5, lineHeight: 1 }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      {addingTag ? (
                        <input
                          autoFocus
                          value={tagDraft}
                          onChange={(e) => setTagDraft(e.target.value)}
                          onBlur={() => {
                            const cleaned = normalizeTag(tagDraft);
                            if (cleaned && !(letter.tags ?? []).includes(cleaned)) {
                              onUpdateLetter((prev) => ({ ...prev, tags: [...(prev.tags ?? []), cleaned] }));
                              soundEngine.play('clip');
                            }
                            setTagDraft('');
                            setAddingTag(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              e.currentTarget.blur();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setTagDraft('');
                              setAddingTag(false);
                            }
                          }}
                          placeholder="tag…"
                          className="font-ui no-print"
                          style={{
                            width: 78,
                            background: 'transparent',
                            border: 'none',
                            borderBottom: `1px dashed ${inkHex}66`,
                            outline: 'none',
                            fontSize: 10,
                            color: inkHex,
                            padding: '1px 2px',
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingTag(true)}
                          className="font-ui no-print tactile"
                          title="Add tag to organize this sheet on your Tray"
                          style={{
                            background: 'none',
                            border: `1px dashed ${inkHex}36`,
                            borderRadius: 999,
                            padding: '1px 7px',
                            fontSize: 9.5,
                            color: inkHex,
                            opacity: 0.56,
                          }}
                        >
                          + tag
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={toggleRibbon}
                      className="font-ui no-print"
                      style={{ background: 'none', border: 'none', fontSize: 9.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: currentRibbon === 'red' ? redHex : inkHex, opacity: 0.72 }}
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
                        className="font-brand no-print tactile"
                        style={{ background: 'none', border: 'none', fontSize: 18, fontStyle: 'italic', color: inkHex, opacity: 0.56, textDecoration: 'underline', textDecorationStyle: 'dotted' }}
                      >
                        Stuck? Borrow a first line
                      </button>
                      <div className="font-ui" style={{ marginTop: 22, fontSize: 12, color: inkHex, opacity: 0.4 }}>
                        Start typing, paste Markdown, press /, or hold Space to speak…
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
                          onTextEditCommit={handleTextEditCommit}
                          onDragStart={(from) => { dragFromRef.current = from; }}
                          onDrop={handleDropBlock}
                          onVoiceEdit={(target) => {
                            setVoiceEditTarget(target);
                            setShowTextDock(true);
                          }}
                        />
                      </React.Fragment>
                    ))
                  )}

                  {speech.interim && liveVoicePreview ? (
                    <div
                      aria-live="polite"
                      className="ink-fade-in"
                      style={{
                        margin: '12px 0 6px',
                        padding: '12px 14px',
                        borderRadius: 8,
                        border: `1px dashed ${isDark ? 'rgba(212,180,115,0.42)' : 'rgba(138,107,50,0.4)'}`,
                        background: isDark ? 'rgba(212,180,115,0.045)' : 'rgba(181,147,82,0.055)',
                      }}
                    >
                      <div
                        className="font-ui"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          marginBottom: 8,
                          fontSize: 9.5,
                          letterSpacing: '0.16em',
                          textTransform: 'uppercase',
                          color: isDark ? '#d4b473' : '#8a6b32',
                          opacity: 0.9,
                        }}
                      >
                        <span>
                          {liveVoicePreview.intent.kind === 'code'
                            ? `Setting live ${liveVoicePreview.intent.language || 'code'} code…`
                            : liveVoicePreview.intent.kind === 'diagram'
                              ? 'Sketching live diagram…'
                              : liveVoicePreview.intent.kind === 'table'
                                ? 'Drafting live table…'
                                : liveVoicePreview.intent.kind === 'checklist'
                                  ? 'Listing live checklist…'
                                  : liveVoicePreview.intent.kind === 'quote'
                                    ? 'Setting live quote…'
                                    : 'Setting live title…'}
                        </span>
                        <span style={{ opacity: 0.65, fontStyle: 'italic', textTransform: 'none', letterSpacing: '0.02em', fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '52%' }}>
                          “{speech.interim}”
                        </span>
                      </div>

                      {liveVoicePreview.block.kind === 'table' && (
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: Math.max(12, baseFontSize - 2), color: inkHex, opacity: 0.8 }}>
                            <thead>
                              <tr>
                                {(liveVoicePreview.block.columns ?? []).map((col, ci) => (
                                  <th
                                    key={ci}
                                    className="font-ui"
                                    style={{
                                      textAlign: 'left',
                                      padding: '6px 9px',
                                      fontSize: 10.5,
                                      letterSpacing: '0.09em',
                                      textTransform: 'uppercase',
                                      borderBottom: `1.5px solid ${inkHex}48`,
                                      borderRight: ci < (liveVoicePreview.block.columns?.length ?? 1) - 1 ? `1px solid ${inkHex}1f` : undefined,
                                    }}
                                  >
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {(liveVoicePreview.block.rows ?? []).map((row, ri) => (
                                <tr key={ri}>
                                  {(liveVoicePreview.block.columns ?? []).map((_, ci) => (
                                    <td
                                      key={ci}
                                      className="font-type"
                                      style={{
                                        padding: '7px 9px',
                                        borderBottom: `1px solid ${inkHex}22`,
                                        borderRight: ci < (liveVoicePreview.block.columns?.length ?? 1) - 1 ? `1px solid ${inkHex}18` : undefined,
                                        minHeight: 28,
                                      }}
                                    >
                                      {row[ci] || <span style={{ opacity: 0.25 }}>—</span>}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {liveVoicePreview.block.kind === 'code' && (
                        <div
                          style={{
                            borderRadius: 6,
                            padding: '10px 12px',
                            background: isDark ? 'rgba(0,0,0,0.32)' : 'rgba(35,32,28,0.055)',
                            border: `1px solid ${inkHex}1f`,
                          }}
                        >
                          <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.55, marginBottom: 5, color: inkHex }}>
                            {liveVoicePreview.block.language || 'text'}
                          </div>
                          <pre className="font-ui" style={{ margin: 0, fontSize: Math.max(11.5, baseFontSize - 2.5), lineHeight: 1.55, color: inkHex, opacity: 0.8, whiteSpace: 'pre-wrap' }}>
                            {liveVoicePreview.block.text || '// Waiting for code…'}
                            <span
                              className="cursor-nib"
                              style={{ display: 'inline-block', width: 2, height: '1em', marginLeft: 2, verticalAlign: '-2px', background: isDark ? '#d4b473' : '#b84a32' }}
                            />
                          </pre>
                        </div>
                      )}

                      {liveVoicePreview.block.kind === 'checklist' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, opacity: 0.78 }}>
                          {(liveVoicePreview.block.items ?? []).map((item, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 9, color: inkHex }}>
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 3,
                                  border: `1.5px solid ${inkHex}66`,
                                  flexShrink: 0,
                                }}
                              />
                              <span className="font-type" style={{ fontSize: baseFontSize, lineHeight: 1.45, fontStyle: item.text ? 'normal' : 'italic', opacity: item.text ? 0.92 : 0.45 }}>
                                {item.text || 'Say items separated by commas…'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {liveVoicePreview.block.kind === 'diagram' && (
                        <div style={{ opacity: 0.84, pointerEvents: 'none' }}>
                          <DiagramBlock
                            block={liveVoicePreview.block}
                            inkHex={inkHex}
                            fontSize={baseFontSize}
                            onChange={() => {}}
                            readOnly={true}
                          />
                        </div>
                      )}

                      {liveVoicePreview.block.kind === 'quote' && (
                        <blockquote
                          className="font-brand"
                          style={{
                            margin: 0,
                            paddingLeft: 14,
                            borderLeft: `2.5px solid ${currentRibbon === 'red' ? redHex : isDark ? '#d4b473' : '#b59352'}`,
                            fontSize: baseFontSize + 2,
                            fontStyle: 'italic',
                            color: inkHex,
                            opacity: liveVoicePreview.block.text ? 0.8 : 0.45,
                            lineHeight: 1.55,
                          }}
                        >
                          {liveVoicePreview.block.text || 'Speak quote text…'}
                        </blockquote>
                      )}

                      {liveVoicePreview.block.kind === 'title' && (
                        <div
                          className="font-brand"
                          style={{
                            textAlign: 'center',
                            padding: '6px 0 4px',
                            fontSize: baseFontSize + 8,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            color: inkHex,
                            opacity: liveVoicePreview.intent.body ? 0.82 : 0.42,
                            borderBottom: `1px solid ${inkHex}26`,
                          }}
                        >
                          {liveVoicePreview.block.text}
                        </div>
                      )}

                      <span ref={endRef} />
                    </div>
                  ) : speech.interim ? (
                    <p className="font-type" aria-live="polite" style={{ margin: '6px 0 0', fontSize: baseFontSize, lineHeight: 1.56, color: inkHex, opacity: 0.46, fontStyle: 'italic', whiteSpace: 'pre-wrap' }}>
                      {speech.interim}
                      <span ref={endRef} />
                    </p>
                  ) : null}

                  {!speech.interim && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 24, marginTop: 2 }}>
                      <span
                        ref={endRef}
                        className={listeningOrBusy ? undefined : 'cursor-nib'}
                        style={{ display: 'inline-block', width: 2, height: baseFontSize * 1.12, background: currentRibbon === 'red' ? redHex : isDark ? '#d4b473' : '#23201c', transition: 'background-color 0.25s ease' }}
                      />
                      {(listeningOrBusy || speech.statusNote) && (
                        <span className="font-ui no-print" aria-live="polite" style={{ fontSize: 11, letterSpacing: '0.08em', color: redHex }}>
                          {speech.statusNote || (speech.transcribing ? 'Transcribing…' : composingAI ? 'Setting type…' : 'Listening in graphite…')}
                        </span>
                      )}
                    </div>
                  )}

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
            onFeedLine={handleKnobFeedLine}
          />
        </div>
      </div>

      {/* Margin Notes editor popover */}
      {showMarginPanel && (
        <div
          className="no-print menu-pop"
          style={{
            position: 'fixed',
            right: 22,
            top: 60,
            width: 'min(320px, 90vw)',
            zIndex: 38,
            padding: 16,
            borderRadius: 10,
            background: '#1c1816',
            border: '1px solid rgba(212,180,115,0.34)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
            color: '#efe8db',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#d4b473' }}>
              Margin notes
            </span>
            <button type="button" onClick={() => setShowMarginPanel(false)} style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.7 }}>
              <IconClose size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <input
              autoFocus
              value={newMarginNote}
              onChange={(e) => setNewMarginNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newMarginNote.trim()) {
                  addMarginNote(newMarginNote, 'red');
                  setNewMarginNote('');
                }
              }}
              placeholder="Pin a side thought…"
              className="font-ui"
              style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(212,180,115,0.22)', borderRadius: 6, padding: '6px 8px', fontSize: 12, color: '#efe8db', outline: 'none' }}
            />
            <button
              type="button"
              onClick={() => {
                if (!newMarginNote.trim()) return;
                addMarginNote(newMarginNote, 'red');
                setNewMarginNote('');
              }}
              className="font-ui tactile"
              style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#b84a32', color: '#fff', fontSize: 11.5 }}
            >
              Pin
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
            {marginNotes.length === 0 ? (
              <div className="font-ui" style={{ fontSize: 11, opacity: 0.55 }}>Say &ldquo;margin note: …&rdquo; or add one above.</div>
            ) : (
              marginNotes.map((n) => (
                <div key={n.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', borderLeft: '2px solid #e0765a', paddingLeft: 8, fontSize: 12 }}>
                  <span className="font-brand" style={{ flex: 1, fontStyle: 'italic' }}>{n.text}</span>
                  <button type="button" onClick={() => deleteMarginNote(n.id)} style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.5, fontSize: 12 }}>×</button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Auto-learning vocabulary suggestion chip */}
      {vocabSuggestion && (
        <div
          className="no-print menu-pop font-ui"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: showTextDock ? 168 : 126,
            zIndex: 32,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 14px',
            borderRadius: 999,
            background: '#1c1816',
            border: '1px solid rgba(212,180,115,0.45)',
            color: '#efe8db',
            fontSize: 11.5,
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
          }}
        >
          <span>Always spell &ldquo;{vocabSuggestion}&rdquo;?</span>
          <button
            type="button"
            onClick={() => {
              const cur = settings.speech.vocabulary.trim();
              const next = cur ? `${cur}, ${vocabSuggestion}` : vocabSuggestion;
              onUpdateSettings({ speech: { ...settings.speech, vocabulary: next } });
              showFlash(`Added "${vocabSuggestion}" to vocabulary`);
              setVocabSuggestion(null);
            }}
            style={{ background: '#d4b473', color: '#1a1612', border: 'none', borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 600 }}
          >
            Add
          </button>
          <button type="button" onClick={() => setVocabSuggestion(null)} style={{ background: 'none', border: 'none', color: '#efe8db', opacity: 0.6 }}>×</button>
        </div>
      )}

      {/* Voice Edit diff preview */}
      {voiceEditDiff && (
        <div
          className="no-print menu-pop"
          style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 64, zIndex: 35, width: 'min(520px, 92vw)', padding: 16, borderRadius: 10, background: '#1c1816', border: '1px solid rgba(212,180,115,0.4)', boxShadow: '0 18px 40px rgba(0,0,0,0.55)', color: '#efe8db' }}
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
            <button
              type="button"
              onClick={() => {
                saveSnapshot(`Before voice edit: ${voiceEditDiff.command}`);
                onUpdateLetter((prev) => ({ ...prev, blocks: prev.blocks.map((b) => (b.id === voiceEditDiff.before.id ? voiceEditDiff.after : b)) }), true);
                setVoiceEditDiff(null);
                setVoiceEditTarget(null);
                showFlash('Applied voice edit');
              }}
              className="font-ui"
              style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#b84a32', color: '#fff', fontSize: 12 }}
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {voiceEditTarget && !voiceEditDiff && (
        <div
          className="no-print menu-pop"
          style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: showTextDock ? 168 : 126, zIndex: 28, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '6px 14px', borderRadius: 999, background: '#b84a32', color: '#fff6ee', fontSize: 11.5, boxShadow: '0 8px 20px rgba(0,0,0,0.4)' }}
        >
          <IconSparkle size={13} />
          <span className="font-ui">Speak or type how to rewrite this block…</span>
          <button type="button" onClick={() => setVoiceEditTarget(null)} style={{ background: 'none', border: 'none', color: '#fff', opacity: 0.78, fontSize: 12 }}>Cancel</button>
        </div>
      )}

      {/* Keyboard-navigable Slash Menu */}
      {showSlash && (
        <SlashMenu
          bottomPx={showTextDock ? 168 : 126}
          onSelect={(block) => appendBlocks([block], false)}
          onClose={() => setShowSlash(false)}
        />
      )}

      {/* Revision History Timeline Drawer */}
      {showHistory && (
        <HistoryDrawer
          snapshots={letter.snapshots ?? []}
          currentBlocks={letter.blocks}
          onSaveCheckpoint={(reason) => {
            saveSnapshot(reason);
            showFlash('Checkpoint saved');
          }}
          onRestore={(snap) => {
            saveSnapshot('Before restore');
            onUpdateLetter((prev) => ({ ...prev, blocks: snap.blocks }), true);
            setShowHistory(false);
            showFlash(`Restored "${snap.reason}"`);
          }}
          onClose={() => setShowHistory(false)}
        />
      )}

      {/* Time-Lapse Replay & 9:16 Video Reel Modal */}
      {showReplay && (
        <ReplayModal
          letter={letter}
          folioNo={folioNo}
          darkMode={isDark}
          onClose={() => setShowReplay(false)}
        />
      )}

      {/* Whispered Graphite Margin Calculator chip */}
      {liveCalc && (
        <button
          type="button"
          className="no-print menu-pop font-ui tactile"
          onClick={() => {
            soundEngine.wake();
            soundEngine.play('key');
            setStrikeTick((t) => t + 1);
            onUpdateLetter((prev) => ({
              ...prev,
              blocks: prev.blocks.map((b) =>
                b.id === liveCalc.blockId
                  ? { ...b, text: `${b.text.replace(/\s*$/, '')} ${liveCalc.formatted}` }
                  : b,
              ),
            }), true);
            showFlash(`Inked = ${liveCalc.formatted}`);
          }}
          title="Click to strike this calculation into permanent ink"
          style={{
            position: 'fixed',
            right: 'clamp(14px, 3vw, 28px)',
            bottom: showTextDock ? 174 : 134,
            zIndex: 28,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 14px',
            borderRadius: 999,
            border: `1px dashed ${isDark ? 'rgba(212,180,115,0.52)' : 'rgba(138,107,50,0.48)'}`,
            background: isDark ? 'rgba(22,20,25,0.92)' : 'rgba(244,238,226,0.94)',
            color: isDark ? '#f0d598' : '#23201c',
            fontSize: 12,
            boxShadow: '0 10px 26px rgba(0,0,0,0.36)',
          }}
        >
          <span style={{ opacity: 0.65, fontStyle: 'italic' }}>=</span>
          <strong style={{ fontWeight: 600 }}>{liveCalc.formatted}</strong>
          <span style={{ fontSize: 10, opacity: 0.62, letterSpacing: '0.06em' }}>strike ink</span>
        </button>
      )}

      {(flash || speech.error) && (
        <div
          key={speech.error ? `err-${speech.error}` : `fl-${flash?.id}`}
          className="no-print menu-pop font-ui"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: showTextDock ? 168 : 126,
            zIndex: 29,
            padding: '7px 16px 8px',
            borderRadius: 999,
            background: speech.error ? 'rgba(184,74,50,0.96)' : 'rgba(26,22,20,0.94)',
            color: '#f5eee0',
            border: '1px solid rgba(212,180,115,0.34)',
            boxShadow: '0 10px 26px rgba(0,0,0,0.42)',
            fontSize: 11.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            overflow: 'hidden',
          }}
        >
          <span>{speech.error || flash?.msg}</span>
          {speech.error && <button type="button" onClick={speech.clearError} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 12 }}>×</button>}
          {!speech.error && flash && <span key={flash.id} className="toast-progress" aria-hidden="true" />}
        </div>
      )}

      {showTextDock && (
        <div
          className="no-print menu-pop"
          style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 118, zIndex: 26, width: 'min(580px, 92vw)', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10, background: 'rgba(24,20,18,0.95)', border: '1px solid rgba(212,180,115,0.32)', boxShadow: '0 10px 28px rgba(0,0,0,0.45)', color: '#efe8db' }}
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
            placeholder={voiceEditTarget ? 'Type edit instruction…' : 'Paste Markdown or /title, /code, /table, /todo, /diagram…'}
            className="font-ui"
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: 12.5, color: '#efe8db' }}
          />
          <button
            type="button"
            onClick={handleDockSubmit}
            className="font-ui tactile"
            style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: currentRibbon === 'red' ? '#b84a32' : '#d4b473', color: currentRibbon === 'red' ? '#fff6ee' : '#1e1914', fontSize: 11.5, fontWeight: 600 }}
          >
            {voiceEditTarget ? 'Apply' : 'Strike'}
          </button>
        </div>
      )}

      {/* Anchored bottom dock + round beveled vintage Talk keycap */}
      <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 16, zIndex: 27, display: 'flex', alignItems: 'center', gap: 14 }} className="no-print letter-dock-wrap">
        <div className={`desk-dock focus-fade ${chromeDimmed ? 'focus-dimmed' : ''}`} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={toggleRibbon}
            title="Flip two-tone ribbon (Ctrl/Cmd + Shift + R)"
            className="font-ui tactile"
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

          <button type="button" className="dock-icon-btn" style={dockIconBtn} onClick={() => setShowSlash((s) => !s)} title="Insert block (/)">
            <span className="font-ui" style={{ fontSize: 14, fontWeight: 600 }}>/</span>
          </button>
          <button type="button" className="dock-icon-btn" style={dockIconBtn} onClick={() => setShowTextDock((s) => !s)} title="Toggle paste/command strip">
            <IconKeyboard size={15} />
          </button>
          <button type="button" className="dock-icon-btn hide-xs" style={dockIconBtn} onClick={cycleRuling} title="Cycle paper ruling">
            <IconGrid size={14} />
          </button>
          <button type="button" className="dock-icon-btn hide-xs" style={dockIconBtn} onClick={cycleFastener} title="Cycle sheet fastener">
            <IconPaperclip size={14} />
          </button>
          <button type="button" className="dock-icon-btn" style={dockIconBtn} onClick={() => setOpenMenu((m) => (m === 'paper' ? null : 'paper'))} title="Daylight paper & ribbon wear">
            <IconDoc size={14} />
          </button>
          <button
            type="button"
            className="dock-icon-btn"
            style={{ ...dockIconBtn, color: settings.soundEnabled ? 'inherit' : '#e0765a', opacity: settings.soundEnabled ? 0.78 : 0.92 }}
            onClick={() => {
              const next = !settings.soundEnabled;
              onUpdateSettings({ soundEnabled: next });
              if (next) {
                soundEngine.configure(true, settings.soundVolume, settings.soundProfile);
                soundEngine.play('clip', true);
              }
              showFlash(next ? 'Mechanical sound on' : 'Mechanical sound muted');
            }}
            title={settings.soundEnabled ? 'Mute typewriter sound' : 'Unmute typewriter sound'}
          >
            <IconBell size={14} muted={!settings.soundEnabled} />
          </button>
          <button
            type="button"
            className="dock-icon-btn"
            style={{ ...dockIconBtn, color: settings.lampOn ? '#f0daa6' : 'inherit', opacity: settings.lampOn ? 1 : 0.78 }}
            onClick={() => {
              soundEngine.play('clip');
              onUpdateSettings({ lampOn: !settings.lampOn });
            }}
            title="Toggle desk reading lamp"
          >
            <IconLamp size={15} filled={settings.lampOn} />
          </button>

          {openMenu === 'paper' && (
            <div className="menu-pop" style={{ position: 'absolute', right: 0, bottom: 50, minWidth: 204, borderRadius: 10, padding: 8, background: 'rgba(26,22,20,0.97)', border: '1px solid rgba(212,180,115,0.32)', boxShadow: '0 20px 44px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,244,218,0.08)', color: '#efe8db' }}>
              <div className="font-ui" style={{ fontSize: 9.5, letterSpacing: '0.14em', opacity: 0.55, padding: '2px 8px 4px', textTransform: 'uppercase' }}>Paper tone</div>
              {PAPER_TONES.filter((p) => p.id !== 'obsidian').map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { onUpdateLetter((prev) => ({ ...prev, style: { ...prev.style, paper: p.id } }), false); setOpenMenu(null); }}
                  className="font-ui menu-item"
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
                  className="font-ui menu-item"
                  style={{ width: '100%', textAlign: 'left', padding: '5px 8px', borderRadius: 5, background: letter.style.ribbon === r.id ? 'rgba(212,180,115,0.2)' : 'none', border: 'none', fontSize: 11.5, color: '#efe8db' }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.wake();
            speech.toggle();
          }}
          aria-label={speech.listening ? 'Stop dictation' : 'Start dictation'}
          title={speech.listening ? 'Stop recording' : 'Tap to talk (or hold Space)'}
          className={`talk-keycap ${speech.listening ? 'pressed live-ring' : ''}`}
          style={{
            ['--audio-scale' as string]: String(1 + Math.min(0.45, speech.audioLevel * 0.55)),
          }}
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
