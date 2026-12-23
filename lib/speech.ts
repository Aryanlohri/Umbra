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

// Lazy singleton cache for on-device Whisper WebGPU/WASM pipeline (loaded ONLY when selected).
type LocalPipeline = (audio: Float32Array, options?: { language?: string }) => Promise<{ text?: string }>;
let localWhisperPipeline: LocalPipeline | null = null;

async function decodeBlobTo16kPCM(blob: Blob): Promise<Float32Array> {
  const buf = await blob.arrayBuffer();
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(buf);
    if (decoded.numberOfChannels === 1) return decoded.getChannelData(0).slice();
    const out = new Float32Array(decoded.length);
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < decoded.length; i++) out[i] += ch[i] / decoded.numberOfChannels;
    }
    return out;
  } finally {
    void ctx.close().catch(() => {});
  }
}

const TRANSFORMERS_CDNS = [
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0/dist/',
  'https://unpkg.com/@huggingface/transformers@3.4.0/dist/',
] as const;

type TransformersModule = {
  env?: {
    backends?: {
      onnx?: {
        wasm?: {
          wasmPaths?: string;
        };
      };
    };
  };
  pipeline: (
    task: string,
    model: string,
    opts?: { device?: string; progress_callback?: (info: { status?: string; progress?: number }) => void },
  ) => Promise<LocalPipeline>;
};

async function loadTransformersModule(onStatus?: (msg: string) => void): Promise<TransformersModule> {
  let lastErr: unknown;
  for (let i = 0; i < TRANSFORMERS_CDNS.length; i++) {
    const base = TRANSFORMERS_CDNS[i];
    const modUrl = `${base}transformers.min.js`;
    try {
      if (i > 0) onStatus?.('Primary CDN unavailable, trying fallback CDN…');
      // Runtime browser ESM import keeps bundle size zero when unused.
      const tf = (await import(/* webpackIgnore: true */ modUrl)) as TransformersModule;
      if (tf.env?.backends?.onnx?.wasm) {
        tf.env.backends.onnx.wasm.wasmPaths = base;
      }
      return tf;
    } catch (err) {
      lastErr = err;
    }
  }
  const detail = lastErr instanceof Error ? lastErr.message : String(lastErr ?? '');
  throw new Error(
    `Could not load local Whisper runtime (${detail || 'CDN blocked or unreachable'}). Check your internet/ad-blocker, or switch provider to Browser or Groq Whisper in Desk → Speech & AI.`,
  );
}

async function transcribeWithLocalWhisper(
  blob: Blob,
  settings: SpeechSettings,
  onStatus?: (msg: string) => void,
): Promise<string> {
  if (!localWhisperPipeline) {
    onStatus?.('Loading local Whisper model (first run downloads ~40 MB)…');
    const tf = await loadTransformersModule(onStatus);
    const modelName = settings.transcriptionModel?.includes('/') ? settings.transcriptionModel : 'onnx-community/whisper-tiny.en';
    const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
    try {
      localWhisperPipeline = await tf.pipeline('automatic-speech-recognition', modelName, {
        device: hasWebGPU ? 'webgpu' : 'wasm',
        progress_callback: (info) => {
          if (typeof info.progress === 'number') {
            onStatus?.(`Downloading Whisper: ${Math.round(info.progress)}%`);
          }
        },
      });
    } catch (webgpuOrInitErr) {
      try {
        localWhisperPipeline = await tf.pipeline('automatic-speech-recognition', modelName, { device: 'wasm' });
      } catch (wasmErr) {
        localWhisperPipeline = null;
        const raw = wasmErr instanceof Error ? wasmErr.message : webgpuOrInitErr instanceof Error ? webgpuOrInitErr.message : '';
        if (/dynamically imported module|failed to fetch|network/i.test(raw)) {
          throw new Error(
            `Could not download local Whisper runtime (${raw}). Check your internet/ad-blocker, or switch provider to Browser or Groq Whisper in Desk → Speech & AI.`,
          );
        }
        throw wasmErr;
      }
    }
  }
  onStatus?.('Transcribing on-device…');
  const pcm = await decodeBlobTo16kPCM(blob);
  const langCode = settings.language ? settings.language.split('-')[0].trim().toLowerCase() : undefined;
  const result = await localWhisperPipeline(pcm, langCode ? { language: langCode } : undefined);
  return (result?.text ?? '').trim();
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
  const [statusNote, setStatusNote] = useState('');
  const [error, setError] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [locked, setLocked] = useState(false);

  const settingsRef = useRef(settings);
  const onFinalRef = useRef(onFinal);
  const onInterimRef = useRef(onInterim);
  settingsRef.current = settings;
  onFinalRef.current = onFinal;
  onInterimRef.current = onInterim;

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const heldRef = useRef(false);
  const interimRef = useRef('');
  const restartCountRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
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
        setAudioLevel(Math.min(1, (sum / buf.length / 255) * 2.8));
        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Optional meter.
    }
  }, []);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'CloseStream' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore close errors.
      }
      wsRef.current = null;
    }
    stopMeter();
  }, [stopMeter]);

  const beginBrowser = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      setError('This browser lacks built-in speech recognition. Switch to Deepgram, Groq Whisper, or Local Whisper in Desk → Speech & AI.');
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
      setError(
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'Allow microphone access in your browser, then try again.'
          : e.error === 'network'
            ? 'Browser speech needs internet. Switch to Local Whisper for offline use.'
            : `Speech recognition error: ${e.error}`,
      );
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
        if (heldRef.current && !recRef.current) beginBrowser();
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

  const beginDeepgramStream = useCallback(async () => {
    const apiKey = settingsRef.current.apiKey.trim();
    if (!apiKey) {
      setError('Add your Deepgram API key in Desk → Speech & AI.');
      heldRef.current = false;
      setLocked(false);
      return;
    }
    cancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!heldRef.current || cancelledRef.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      streamRef.current = stream;
      startMeter(stream);

      const params = new URLSearchParams({
        model: 'nova-2',
        smart_format: 'true',
        interim_results: 'true',
        punctuate: 'true',
      });
      const lang = settingsRef.current.language.trim();
      if (lang) params.set('language', lang.split('-')[0]);

      const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params.toString()}`, ['token', apiKey]);
      wsRef.current = ws;

      ws.onopen = () => {
        const mime = ['audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m));
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(ev.data);
          }
        };
        recorder.onstop = () => {
          recorderRef.current = null;
          releaseStream();
          setListening(false);
          updateInterim('');
        };
        recorder.start(220);
        setListening(true);
      };

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as {
            is_final?: boolean;
            channel?: { alternatives?: { transcript?: string }[] };
          };
          const transcript = data.channel?.alternatives?.[0]?.transcript ?? '';
          if (!transcript) return;
          if (data.is_final) {
            updateInterim('');
            onFinalRef.current(transcript.trim());
          } else {
            updateInterim(transcript);
          }
        } catch {
          // Ignore malformed control frame.
        }
      };

      ws.onerror = () => {
        setError('Deepgram WebSocket failed. Verify your API key and network.');
        releaseStream();
        setListening(false);
      };
    } catch {
      releaseStream();
      heldRef.current = false;
      setLocked(false);
      setListening(false);
      setError('Allow microphone access for streaming dictation.');
    }
  }, [releaseStream, startMeter, updateInterim]);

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

      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m),
      );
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
          const text =
            settingsRef.current.provider === 'local-whisper'
              ? await transcribeWithLocalWhisper(blob, settingsRef.current, setStatusNote)
              : await transcribeWithWhisper(blob, settingsRef.current);
          if (text) onFinalRef.current(text);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setStatusNote('');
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
      } else if (mode === 'deepgram') {
        if (!recorderRef.current) void beginDeepgramStream();
      } else {
        if (!recorderRef.current) void beginRecorder();
      }
    },
    [beginBrowser, beginDeepgramStream, beginRecorder],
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
        // Ignore.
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
    try {
      recRef.current?.abort();
    } catch {
      // Ignore.
    }
    recRef.current = null;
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
    setStatusNote('');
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
        // Ignore.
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
    statusNote,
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
