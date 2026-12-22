import {
  DEFAULT_SETTINGS,
  DEFAULT_SPEECH_SETTINGS,
  DEFAULT_STYLE,
  UmbraLetter,
  UmbraSettings,
  createWelcomeLetter,
} from './types';

const DB_NAME = 'umbra-db';
const DB_VERSION = 1;
const STORE_NAME = 'letters';
const LETTERS_FALLBACK_KEY = 'umbra_letters_v1';
const SETTINGS_KEY = 'umbra_settings_v1';
const SEEDED_KEY = 'umbra_seeded_v1';
const TRASH_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function purgeOldDeleted(letters: UmbraLetter[]): { kept: UmbraLetter[]; purgedIds: string[] } {
  const cutoff = Date.now() - TRASH_MAX_AGE_MS;
  const kept: UmbraLetter[] = [];
  const purgedIds: string[] = [];
  for (const letter of letters) {
    if (letter.deletedAt && new Date(letter.deletedAt).getTime() < cutoff) {
      purgedIds.push(letter.id);
    } else {
      kept.push(letter);
    }
  }
  return { kept, purgedIds };
}

function sortLetters(letters: UmbraLetter[]): UmbraLetter[] {
  return [...letters].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

function readFallbackLetters(): UmbraLetter[] {
  try {
    const raw = localStorage.getItem(LETTERS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackLetters(letters: UmbraLetter[]) {
  try {
    localStorage.setItem(LETTERS_FALLBACK_KEY, JSON.stringify(letters));
  } catch {
    // Quota exceeded or disabled storage.
  }
}

export async function loadLetters(): Promise<UmbraLetter[]> {
  let letters: UmbraLetter[] = [];
  let usedIDB = false;

  try {
    const db = await openDB();
    usedIDB = true;
    letters = await new Promise<UmbraLetter[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as UmbraLetter[]) ?? []);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    letters = readFallbackLetters();
  }

  const { kept, purgedIds } = purgeOldDeleted(letters);
  if (purgedIds.length > 0) {
    for (const id of purgedIds) {
      void deleteLetterRecord(id);
    }
  }

  if (kept.length === 0 && typeof localStorage !== 'undefined' && !localStorage.getItem(SEEDED_KEY)) {
    const welcome = createWelcomeLetter(loadSettings().defaultStyle);
    localStorage.setItem(SEEDED_KEY, '1');
    await saveLetterRecord(welcome);
    return [welcome];
  }

  if (!usedIDB && kept.length !== letters.length) {
    writeFallbackLetters(kept);
  }
  return sortLetters(kept);
}

export async function saveLetterRecord(letter: UmbraLetter): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(letter);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    const current = readFallbackLetters();
    const idx = current.findIndex((l) => l.id === letter.id);
    if (idx >= 0) current[idx] = letter;
    else current.unshift(letter);
    writeFallbackLetters(current);
  }
}

export async function deleteLetterRecord(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    writeFallbackLetters(readFallbackLetters().filter((l) => l.id !== id));
  }
}

export function loadSettings(): UmbraSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UmbraSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultStyle: {
        ...DEFAULT_STYLE,
        ...(parsed.defaultStyle ?? {}),
      },
      speech: {
        ...DEFAULT_SPEECH_SETTINGS,
        ...(parsed.speech ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UmbraSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors.
  }
}
