export type MachineVoiceCommand =
  | { type: 'ribbon'; mode: 'red' | 'black' }
  | { type: 'darkMode'; targetDark: boolean }
  | { type: 'marginNote'; text: string }
  | { type: 'title'; text: string }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'newSheet' };

/**
 * Recognizes explicit spoken machine commands so users can drive the desk
 * hands-free without polluting their letter text.
 */
export function parseMachineVoiceCommand(raw: string): MachineVoiceCommand | null {
  const clean = raw.trim().replace(/[.!?]+$/, '').trim();
  const lower = clean.toLowerCase();
  if (!lower) return null;

  if (/^(?:switch to |flip to |use )?red ribbon$/.test(lower)) {
    return { type: 'ribbon', mode: 'red' };
  }
  if (/^(?:switch to |flip to |use )?black ribbon$/.test(lower)) {
    return { type: 'ribbon', mode: 'black' };
  }
  if (/^(?:drop ink|dark mode|eclipse mode|lights out|night mode)$/.test(lower)) {
    return { type: 'darkMode', targetDark: true };
  }
  if (/^(?:clear eclipse|dawn mode|light mode|day mode|lights on)$/.test(lower)) {
    return { type: 'darkMode', targetDark: false };
  }
  if (/^(?:undo that|undo last|undo)$/.test(lower)) {
    return { type: 'undo' };
  }
  if (/^(?:redo that|redo)$/.test(lower)) {
    return { type: 'redo' };
  }
  if (/^(?:new sheet|fresh sheet|roll fresh sheet|new letter)$/.test(lower)) {
    return { type: 'newSheet' };
  }

  const marginMatch = clean.match(/^(?:margin note|note in margin|side note)\s*[:,-]?\s+(.+)$/i);
  if (marginMatch && marginMatch[1].trim()) {
    return { type: 'marginNote', text: marginMatch[1].trim() };
  }

  const headingMatch = clean.match(/^(?:new heading|new title|add heading|add title)\s*[:,-]?\s+(.+)$/i);
  if (headingMatch && headingMatch[1].trim()) {
    return { type: 'title', text: headingMatch[1].trim() };
  }

  return null;
}

/**
 * Detects a single-word spelling correction between the original AI output
 * and the user's edited text so Umbra can offer one-click vocabulary learning.
 */
export function detectVocabularyCorrection(before: string, after: string): string | null {
  const bWords = before.trim().split(/\s+/).filter(Boolean);
  const aWords = after.trim().split(/\s+/).filter(Boolean);
  if (bWords.length !== aWords.length || bWords.length === 0) return null;

  let diffCount = 0;
  let candidate: string | null = null;
  for (let i = 0; i < bWords.length; i++) {
    const bw = bWords[i].replace(/^[^\p{L}\p{N}_-]+|[^\p{L}\p{N}_-]+$/gu, '');
    const aw = aWords[i].replace(/^[^\p{L}\p{N}_-]+|[^\p{L}\p{N}_-]+$/gu, '');
    if (bw !== aw && aw.length >= 3) {
      diffCount += 1;
      candidate = aw;
    }
    if (diffCount > 1) return null;
  }

  if (diffCount === 1 && candidate) {
    // Only suggest meaningful corrections (proper nouns, jargon, close spelling fixes)
    return candidate;
  }
  return null;
}
