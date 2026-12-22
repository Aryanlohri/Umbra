'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SpeechSettings } from './types';
import { WhisperSegment, isWhisperHallucination } from './transcript';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
const MAX_RESTARTS = 3;

export function validateApiBaseUrl(raw: string): string {
  const value = raw.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Use a valid HTTPS API base URL or a local HTTP URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTPS (or local HTTP) API URLs are supported.');
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('API base URL cannot contain credentials, query params, or fragments.');
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol === 'http:' && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') {
    throw new Error('Unencrypted HTTP is only allowed for localhost providers (Ollama / LM Studio).');
  }
  return value;
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function browserSpeechSupported(): boolean {
  return getSpeechCtor() !== null;
}

async function transcribeWithWhisper(audioBlob: Blob, settings: SpeechSettings): Promise<string> {
  if (audioBlob.size === 0) return '';
  if (audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Recording exceeded the 24 MB upload limit. Try a shorter clip.');
  }
  const baseUrl = validateApiBaseUrl(settings.baseUrl || 'https://api.groq.com/openai/v1');
  const model = (settings.transcriptionModel || 'whisper-large-v3').trim();
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1|::1)\b/i.test(baseUrl);
  if (!settings.apiKey.trim() && !isLocal) {
    throw new Error('Add your API key in Desk → Speech & AI, or switch provider to Browser.');
  }

  const form = new FormData();
  const ext = audioBlob.type.includes('mp4') ? 'm4a' : audioBlob.type.includes('ogg') ? 'ogg' : 'webm';
  form.append('file', audioBlob, `dictation.${ext}`);
  form.append('model', model);
  const useVerbose = /whisper-1|whisper-large-v3/i.test(model);
  form.append('response_format', useVerbose ? 'verbose_json' : 'json');
  const langCode = settings.language ? settings.language.split('-')[0].trim().toLowerCase() : '';
  if (/^[a-z]{2,3}$/.test(langCode)) {
    form.append('language', langCode);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (settings.apiKey.trim()) headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
    const res = await fetch(`${baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers,
      body: form,
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status === 401) throw new Error('Speech API key was rejected (401). Check Desk → Speech & AI.');
      if (res.status === 403) throw new Error('Access forbidden (403). Check model permissions or API key.');
      if (res.status === 429) throw new Error('Rate limit reached (429). Wait a moment and try again.');
      throw new Error(`Speech provider returned HTTP ${res.status}.`);
    }
    const payload = (await res.json()) as { text?: unknown; segments?: WhisperSegment[] };
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    if (!text) return '';
    if (isWhisperHallucination(text, payload.segments)) return '';
    return text;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Transcription timed out after 30 seconds.');
    }
    if (err instanceof Error) throw err;
    throw new Error('Could not reach speech provider.');
  } finally {
    clearTimeout(timer);
  }
}

export interface UseSpeechOptions {
  settings: SpeechSettings;
  onFinal: (text: string) => void;
  onInterim?: (text: string) => void;
}

export function useSpeech({ settings, onFinal, onInterim }: UseSpeechOptions) {
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [locked, setLocked] = useState(false);

  const settingsRef = useRef(settings);
  const onFinalRef = useRef(onFinal);
  const onInterimRef = useRef(onInterim);
  settingsRef.current = settings;
  onFinalRef.current = onFinal;
  onInterimRef.current = onInterim;

  // Browser Web Speech refs
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const heldRef = useRef(false);
  const interimRef = useRef('');
  const restartCountRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // MediaRecorder / Whisper refs
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const meterRafRef = useRef<number | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const cancelledRef = useRef(false);

  const updateInterim = useCallback((value: string) => {
    interimRef.current = value;
    setInterim(value);
    onInterimRef.current?.(value);
  }, []);

  const stopMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (meterCtxRef.current) {
      void meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startMeter = useCallback((stream: MediaStream) => {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      meterCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length / 255;
        setAudioLevel(Math.min(1, avg * 2.8));
        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Optional visual meter; ignore if blocked.
    }
  }, []);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    stopMeter();
  }, [stopMeter]);

  const beginBrowser = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      setError('This browser has no built-in speech API. Switch to Groq Whisper in Desk → Speech & AI, or use Chrome / Edge.');
      return;
    }

    const r = new Ctor();
    const lang = settingsRef.current.language.trim();
    if (lang) r.lang = lang;
    r.continuous = true;
    r.interimResults = true;

    r.onresult = (e: SpeechRecognitionEventLike) => {
      restartCountRef.current = 0;
      let draft = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const chunk = e.results[i][0]?.transcript ?? '';
        if (e.results[i].isFinal) {
          const clean = chunk.trim();
          if (clean) onFinalRef.current(clean);
        } else {
          draft += chunk;
        }
      }
      updateInterim(draft);
    };

    r.onerror = (e: SpeechRecognitionErrorEventLike) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('Allow microphone access in your browser, then try again.');
      } else if (e.error === 'network') {
        setError('Browser speech needs internet access. Check connection or switch provider.');
      } else {
        setError(`Speech recognition error: ${e.error}`);
      }
    };

    r.onend = () => {
      recRef.current = null;
      const pending = interimRef.current.trim();
      if (!heldRef.current) {
        if (pending) onFinalRef.current(pending);
        updateInterim('');
        setListening(false);
        return;
      }
      if (restartCountRef.current >= MAX_RESTARTS) {
        if (pending) onFinalRef.current(pending);
        updateInterim('');
        heldRef.current = false;
        setLocked(false);
        setListening(false);
        setError('Microphone stream stopped unexpectedly. Tap Talk to resume.');
        return;
      }
      const delay = 250 * 2 ** restartCountRef.current;
      restartCountRef.current += 1;
      restartTimerRef.current = setTimeout(() => {
        if (heldRef.current && !recRef.current) {
          beginBrowser();
        }
      }, delay);
    };

    try {
      recRef.current = r;
      r.start();
      setListening(true);
    } catch {
      recRef.current = null;
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      setError('Could not start speech recognition.');
    }
  }, [updateInterim]);

  const beginRecorder = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is unavailable in this browser.');
      heldRef.current = false;
      setLocked(false);
      return;
    }
    cancelledRef.current = false;
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!heldRef.current || cancelledRef.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      streamRef.current = stream;
      startMeter(stream);

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        recorderRef.current = null;
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        releaseStream();
        setListening(false);
        if (cancelledRef.current || blob.size < 800) return;

        setTranscribing(true);
        try {
          const text = await transcribeWithWhisper(blob, settingsRef.current);
          if (text) onFinalRef.current(text);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start(200);
      setListening(true);
    } catch {
      releaseStream();
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      setError('Allow microphone access to record audio.');
    }
  }, [releaseStream, startMeter]);

  const start = useCallback(
    (asToggle = false) => {
      setError('');
      if (heldRef.current) return;
      heldRef.current = true;
      restartCountRef.current = 0;
      if (asToggle) setLocked(true);
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      const mode = settingsRef.current.provider;
      if (mode === 'browser') {
        if (!recRef.current) beginBrowser();
      } else {
        if (!recorderRef.current) void beginRecorder();
      }
    },
    [beginBrowser, beginRecorder],
  );

  const stop = useCallback(() => {
    heldRef.current = false;
    setLocked(false);
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // Already stopping.
      }
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        releaseStream();
        setListening(false);
      }
    }
  }, [releaseStream]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    heldRef.current = false;
    setLocked(false);
    updateInterim('');
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recRef.current) {
      try {
        recRef.current.abort();
      } catch {
        // Ignore abort errors.
      }
      recRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        releaseStream();
      }
    } else {
      releaseStream();
    }
    setListening(false);
    setTranscribing(false);
  }, [releaseStream, updateInterim]);

  const toggle = useCallback(() => {
    if (heldRef.current || listening) stop();
    else start(true);
  }, [listening, start, stop]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      heldRef.current = false;
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      try {
        recRef.current?.abort();
      } catch {
        // Ignore cleanup abort.
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore.
        }
      }
      releaseStream();
    };
  }, [releaseStream]);

  return {
    interim,
    listening,
    transcribing,
    error,
    audioLevel,
    locked,
    start,
    stop,
    cancel,
    toggle,
    clearError: () => setError(''),
  };
}
