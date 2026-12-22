'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  LetterBlock,
  UmbraLetter,
  UmbraSettings,
  createLetter,
  uid,
} from '@/lib/types';
import {
  deleteLetterRecord,
  loadLetters,
  loadSettings,
  saveLetterRecord,
  saveSettings,
} from '@/lib/store';
import { soundEngine } from '@/lib/audio';
import { decodeShareLetter } from '@/lib/share';
import { DeskBackdrop } from './PaperChrome';
import { InkSpreadEvent, InkSpreadOverlay } from './InkSpreadOverlay';
import { StudioView } from './StudioView';
import { LetterView } from './LetterView';
import { SharedSheetView } from './SharedSheetView';
import { MiniWidget } from './MiniWidget';
import { ShortcutSheet } from './ShortcutSheet';

type Screen = 'splash' | 'home' | 'desk' | 'letter';

function SplashView({ settings, onDone }: { settings: UmbraSettings; onDone: () => void }) {
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setLit(true), 80);
    const t2 = setTimeout(onDone, 1450);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <div onClick={onDone} role="button" tabIndex={0} onKeyDown={onDone} style={{ width: '100%', height: '100dvh', cursor: 'pointer' }}>
      <DeskBackdrop mat={settings.deskMat} darkMode={true} windowShadow={true}>
        <div
          style={{
            position: 'relative',
            zIndex: 5,
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            opacity: lit ? 1 : 0,
            transform: lit ? 'translateY(0)' : 'translateY(8px)',
            transition: 'opacity 0.65s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="18" fill="none" stroke="rgba(212,180,115,0.45)" strokeWidth="1" />
            <path d="M24 8a16 16 0 1 0 0 32 12 12 0 1 1 0-32z" fill="#d4b473" />
          </svg>
          <div className="font-brand" style={{ fontSize: 44, fontStyle: 'italic', color: '#f2ece0', letterSpacing: '-0.02em' }}>
            umbra
          </div>
          <div className="font-ui" style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: '#d4b473', opacity: 0.72 }}>
            Click anywhere to enter
          </div>
        </div>
      </DeskBackdrop>
    </div>
  );
}

export default function UmbraApp() {
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState<Screen>('splash');
  const [settings, setSettings] = useState<UmbraSettings>(DEFAULT_SETTINGS);
  const [letters, setLetters] = useState<UmbraLetter[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sharedLetter, setSharedLetter] = useState<UmbraLetter | null>(null);
  const [inkEvent, setInkEvent] = useState<InkSpreadEvent | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const inkSeqRef = useRef(0);

  const undoStackRef = useRef<LetterBlock[][]>([]);
  const redoStackRef = useRef<LetterBlock[][]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const saveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    soundEngine.configure(loadedSettings.soundEnabled, loadedSettings.soundVolume, loadedSettings.soundProfile);

    void loadLetters().then((loaded) => {
      setLetters(loaded);
      const firstActive = loaded.find((l) => !l.deletedAt);
      if (firstActive) setSelectedId(firstActive.id);
      setHydrated(true);
    });

    const inspectHash = () => {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#s=')) {
        void decodeShareLetter(hash).then((decoded) => {
          if (decoded) {
            setSharedLetter(decoded);
            setScreen('home');
          }
        });
      }
    };
    inspectHash();
    window.addEventListener('hashchange', inspectHash);

    // Register lightweight offline PWA service worker in production builds
    if (process.env.NODE_ENV === 'production' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      window.removeEventListener('hashchange', inspectHash);
      for (const timer of saveTimersRef.current.values()) clearTimeout(timer);
      soundEngine.dispose();
    };
  }, []);

  const scheduleSaveLetter = useCallback((letter: UmbraLetter) => {
    const existing = saveTimersRef.current.get(letter.id);
    if (existing) clearTimeout(existing);
    const t = setTimeout(() => {
      saveTimersRef.current.delete(letter.id);
      void saveLetterRecord(letter);
    }, 280);
    saveTimersRef.current.set(letter.id, t);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<UmbraSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      soundEngine.configure(next.soundEnabled, next.soundVolume, next.soundProfile);
      return next;
    });
  }, []);

  // Signature full-canvas liquid ink-spread dark mode flow
  const handleTriggerInkDarkMode = useCallback(
    (x: number, y: number, forcedTarget?: boolean) => {
      if (inkEvent) return;
      const targetDark = typeof forcedTarget === 'boolean' ? forcedTarget : !settings.darkMode;
      if (targetDark === settings.darkMode) return;
      soundEngine.wake();
      soundEngine.play('ink');
      inkSeqRef.current += 1;
      setInkEvent({ id: inkSeqRef.current, x, y, targetDark });
    },
    [inkEvent, settings.darkMode],
  );

  const handleInkSwap = useCallback(
    (targetDark: boolean) => {
      handleUpdateSettings({ darkMode: targetDark });
    },
    [handleUpdateSettings],
  );

  const resetHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryVersion((v) => v + 1);
  }, []);

  const handleNewLetter = useCallback(() => {
    const fresh = createLetter(settings.defaultStyle);
    setLetters((prev) => [fresh, ...prev]);
    setSelectedId(fresh.id);
    resetHistory();
    void saveLetterRecord(fresh);
    soundEngine.play('page');
    setScreen('letter');
  }, [resetHistory, settings.defaultStyle]);

  const handleOpenLetter = useCallback(
    (id: string) => {
      setSelectedId(id);
      resetHistory();
      soundEngine.play('page');
      setScreen('letter');
    },
    [resetHistory],
  );

  const handleUpdateLetter = useCallback(
    (updater: (prev: UmbraLetter) => UmbraLetter, recordHistory = false) => {
      if (!selectedId) return;
      if (recordHistory) {
        const snapshot = letters.find((l) => l.id === selectedId)?.blocks;
        if (snapshot) {
          undoStackRef.current = [...undoStackRef.current.slice(-39), snapshot];
          redoStackRef.current = [];
          setHistoryVersion((v) => v + 1);
        }
      }
      setLetters((prev) => {
        const idx = prev.findIndex((l) => l.id === selectedId);
        if (idx === -1) return prev;
        const current = prev[idx];
        const updated: UmbraLetter = {
          ...updater(current),
          updatedAt: new Date().toISOString(),
        };
        scheduleSaveLetter(updated);
        const next = [...prev];
        next[idx] = updated;
        return next;
      });
    },
    [letters, scheduleSaveLetter, selectedId],
  );

  const handleUndo = useCallback(() => {
    if (!selectedId || undoStackRef.current.length === 0) return;
    const current = letters.find((l) => l.id === selectedId);
    if (!current) return;
    const previousBlocks = undoStackRef.current.pop()!;
    redoStackRef.current.push(current.blocks);
    setHistoryVersion((v) => v + 1);
    const updated = { ...current, blocks: previousBlocks, updatedAt: new Date().toISOString() };
    scheduleSaveLetter(updated);
    setLetters((prev) => prev.map((l) => (l.id === selectedId ? updated : l)));
  }, [letters, scheduleSaveLetter, selectedId]);

  const handleRedo = useCallback(() => {
    if (!selectedId || redoStackRef.current.length === 0) return;
    const current = letters.find((l) => l.id === selectedId);
    if (!current) return;
    const nextBlocks = redoStackRef.current.pop()!;
    undoStackRef.current.push(current.blocks);
    setHistoryVersion((v) => v + 1);
    const updated = { ...current, blocks: nextBlocks, updatedAt: new Date().toISOString() };
    scheduleSaveLetter(updated);
    setLetters((prev) => prev.map((l) => (l.id === selectedId ? updated : l)));
  }, [letters, scheduleSaveLetter, selectedId]);

  const handleDeleteLetter = useCallback(
    (id: string) => {
      setLetters((prev) =>
        prev.map((l) => {
          if (l.id !== id) return l;
          const updated = { ...l, deletedAt: new Date().toISOString() };
          void saveLetterRecord(updated);
          return updated;
        }),
      );
      if (selectedId === id) {
        setScreen('home');
        setSelectedId(null);
      }
    },
    [selectedId],
  );

  const handleRestoreLetter = useCallback((id: string) => {
    setLetters((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const updated = { ...l, deletedAt: null };
        void saveLetterRecord(updated);
        return updated;
      }),
    );
  }, []);

  const handleDeleteForever = useCallback((id: string) => {
    setLetters((prev) => prev.filter((l) => l.id !== id));
    void deleteLetterRecord(id);
  }, []);

  const handleTogglePin = useCallback((id: string) => {
    setLetters((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const updated = { ...l, pinned: !l.pinned };
        void saveLetterRecord(updated);
        return updated;
      }),
    );
  }, []);

  const handleImportLetters = useCallback((imported: UmbraLetter[]) => {
    for (const l of imported) void saveLetterRecord(l);
    setLetters((prev) => [...imported, ...prev]);
  }, []);

  const clearShareHash = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#s=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleSaveSharedCopy = useCallback(() => {
    if (!sharedLetter) return;
    const now = new Date().toISOString();
    const saved: UmbraLetter = {
      ...sharedLetter,
      id: uid(),
      createdAt: sharedLetter.createdAt || now,
      updatedAt: now,
      deletedAt: null,
    };
    setLetters((prev) => [saved, ...prev]);
    setSelectedId(saved.id);
    resetHistory();
    void saveLetterRecord(saved);
    soundEngine.play('page');
    clearShareHash();
    setSharedLetter(null);
    setScreen('letter');
  }, [clearShareHash, resetHistory, sharedLetter]);

  const handleDismissShared = useCallback(() => {
    clearShareHash();
    setSharedLetter(null);
    setScreen('home');
  }, [clearShareHash]);

  const handleWidgetAppend = useCallback(
    (text: string) => {
      const target = letters.find((l) => !l.deletedAt);
      if (!target) {
        const fresh = createLetter(settings.defaultStyle);
        fresh.blocks = [{ id: uid(), kind: 'text', text }];
        setLetters([fresh]);
        setSelectedId(fresh.id);
        void saveLetterRecord(fresh);
        return;
      }
      setLetters((prev) =>
        prev.map((l) => {
          if (l.id !== target.id) return l;
          const updated = {
            ...l,
            blocks: [...l.blocks, { id: uid(), kind: 'text' as const, text }],
            updatedAt: new Date().toISOString(),
          };
          void saveLetterRecord(updated);
          return updated;
        }),
      );
    },
    [letters, settings.defaultStyle],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inInput = e.target instanceof HTMLElement && Boolean(e.target.closest('input, textarea, select, [contenteditable="true"]'));
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewLetter();
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleTriggerInkDarkMode(window.innerWidth - 130, 28);
      } else if (!inInput && e.key === '?') {
        e.preventDefault();
        setShowShortcuts((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNewLetter, handleTriggerInkDarkMode]);

  const activeLetters = letters.filter((l) => !l.deletedAt);
  const activeLetter = activeLetters.find((l) => l.id === selectedId) ?? null;
  const activeFolioNo = activeLetter ? activeLetters.length - activeLetters.indexOf(activeLetter) : 1;
  const widgetLetter = activeLetter ?? activeLetters[0] ?? createLetter(settings.defaultStyle);

  useEffect(() => {
    const enabled = activeLetter ? settings.soundEnabled && activeLetter.soundOn : settings.soundEnabled;
    soundEngine.configure(enabled, settings.soundVolume, settings.soundProfile);
  }, [activeLetter, settings.soundEnabled, settings.soundProfile, settings.soundVolume]);

  const finishSplash = useCallback(() => {
    setScreen((cur) => (cur === 'splash' ? 'home' : cur));
  }, []);

  if (!hydrated) {
    return (
      <DeskBackdrop mat="walnut" darkMode={true} windowShadow={false}>
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span className="font-brand" style={{ fontSize: 38, fontStyle: 'italic', color: 'rgba(212,180,115,0.45)' }}>
            umbra
          </span>
        </div>
      </DeskBackdrop>
    );
  }

  const canUndo = historyVersion >= 0 && undoStackRef.current.length > 0;
  const canRedo = historyVersion >= 0 && redoStackRef.current.length > 0;

  return (
    <>
      {sharedLetter ? (
        <SharedSheetView
          letter={sharedLetter}
          settings={settings}
          onSaveCopy={handleSaveSharedCopy}
          onDismiss={handleDismissShared}
          onToggleDarkMode={(x, y) => handleTriggerInkDarkMode(x, y)}
        />
      ) : (
        <>
          {screen === 'splash' && <SplashView settings={settings} onDone={finishSplash} />}

          {(screen === 'home' || screen === 'desk') && (
            <StudioView
              tab={screen}
              setTab={(t) => setScreen(t)}
              letters={letters}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onToggleDarkMode={(x, y) => handleTriggerInkDarkMode(x, y)}
              onOpenLetter={handleOpenLetter}
              onNewLetter={handleNewLetter}
              onDeleteLetter={handleDeleteLetter}
              onRestoreLetter={handleRestoreLetter}
              onDeleteForever={handleDeleteForever}
              onTogglePin={handleTogglePin}
              onImportLetters={handleImportLetters}
            />
          )}

          {screen === 'letter' && activeLetter && (
            <LetterView
              letter={activeLetter}
              folioNo={activeFolioNo}
              settings={settings}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onNewSheet={handleNewLetter}
              onOpenShortcuts={() => setShowShortcuts(true)}
              onUpdateLetter={handleUpdateLetter}
              onUpdateSettings={handleUpdateSettings}
              onToggleDarkMode={handleTriggerInkDarkMode}
              onBack={() => {
                soundEngine.play('page');
                setScreen('home');
              }}
            />
          )}

          {settings.showWidget && screen !== 'splash' && screen !== 'letter' && (
            <MiniWidget
              letter={widgetLetter}
              settings={settings}
              onAppendText={handleWidgetAppend}
              onOpenFull={() => handleOpenLetter(widgetLetter.id)}
              onClose={() => handleUpdateSettings({ showWidget: false })}
            />
          )}
        </>
      )}

      {showShortcuts && <ShortcutSheet onClose={() => setShowShortcuts(false)} />}

      <InkSpreadOverlay
        event={inkEvent}
        onSwapTheme={handleInkSwap}
        onComplete={() => setInkEvent(null)}
      />
    </>
  );
}
