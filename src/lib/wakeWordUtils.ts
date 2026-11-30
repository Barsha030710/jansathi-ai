const WAKE_PATTERNS: RegExp[] = [
  /\b(?:hey|he|hi|a|ok|okay)\s+(?:jan\s*)?(?:saa?th[iy]|saa?t[iy]|swaa?th[iy]|shaa?th[iy])\b[,!?\s]*/i,
  /\b(?:jan\s*)?(?:saa?th[iy]|saa?t[iy])\s+sun(?:o|iye)\b[,!?\s]*/i,
  /(?:हे|ऐ|हाय|अरे|ए)\s*(?:जन\s*)?(?:साथी|साठी|साथि|सती|सथी)[,!।?\s]*/u,
  /(?:जन\s*)?(?:साथी|सती)\s+सुन(?:ो|िए)[,!।?\s]*/u,
];

export interface WakeWordMatch {
  matched: boolean;
  trailingQuestion: string;
}

export function matchWakeWord(transcript: string): WakeWordMatch {
  const normalized = transcript.trim();
  if (!normalized) {
    return { matched: false, trailingQuestion: '' };
  }

  for (const pattern of WAKE_PATTERNS) {
    const match = pattern.exec(normalized);
    if (match) {
      const afterIndex = match.index + match[0].length;
      const trailing = normalized.slice(afterIndex).trim();
      return {
        matched: true,
        trailingQuestion: trailing,
      };
    }
  }

  return { matched: false, trailingQuestion: '' };
}

/**
 * Plays a gentle two-tone acoustic chime via Web Audio API when "Hey Saathi"
 * activates interactive voice mode.
 */
export function playActivationChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.12, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playNote(523.25, 0, 0.11); // C5
    playNote(659.25, 0.09, 0.16); // E5

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
