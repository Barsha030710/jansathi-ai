import type { Language } from '../types/chat.ts';

/**
 * Strips Markdown symbols, list markers, raw URLs, and normalizes currency/acronyms
 * so spoken output sounds natural and human in both Hindi and Indian English.
 */
export function cleanTextForSpeech(raw: string, languageHint: Language = 'en'): string {
  const rupeeWord = languageHint === 'hi' ? ' रुपये' : ' rupees';

  return raw
    // Convert markdown links [Title](url) -> Title
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    // Remove bare URLs
    .replace(/https?:\/\/\S+/gi, '')
    // Remove markdown headings (#, ##, ###)
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold/italic/code markers
    .replace(/(\*\*|__|\*|_|`)/g, '')
    // Normalize Indian rupee symbol for natural pronunciation (e.g. ₹6,000 -> 6,000 rupees / रुपये)
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, `$1${rupeeWord}`)
    // Clean common hyphenated scheme terms for smoother cadence
    .replace(/\bPM-KISAN\b/gi, 'PM Kisan')
    .replace(/\be-KYC\b/gi, 'e KYC')
    // Clean bullet points at line starts
    .replace(/^\s*[-•*]\s+/gm, '')
    // Clean numbered list markers like "1. " -> "1, "
    .replace(/^\s*(\d+)\.\s+/gm, '$1, ')
    // Replace slashes/pipes between words with natural pauses
    .replace(/\s+\|\s+/g, ', ')
    .replace(/(\S)\/(\S)/g, '$1, $2')
    // Collapse multiple newlines into sentence pauses
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    // Collapse extra spaces and duplicate punctuation
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Detects whether text should be spoken with a Hindi or Indian English voice.
 */
export function detectSpeechLocale(text: string, fallback: Language): 'hi-IN' | 'en-IN' {
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi-IN';
  }
  if (/[a-zA-Z]{2,}/.test(text)) {
    return 'en-IN';
  }
  return fallback === 'hi' ? 'hi-IN' : 'en-IN';
}

/**
 * Splits long text into natural sentence chunks under ~200 chars so fallback browser
 * SpeechSynthesis remains reliable without cutting off mid-paragraph.
 */
export function splitIntoSpeechChunks(text: string, maxChunkLength = 200): string[] {
  if (!text) return [];
  const sentences = text
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxChunkLength) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      const subParts = sentence.split(/(?<=[,;])\s+/);
      let subCurrent = '';
      for (const part of subParts) {
        if ((subCurrent + ' ' + part).trim().length <= maxChunkLength) {
          subCurrent = (subCurrent + ' ' + part).trim();
        } else {
          if (subCurrent) chunks.push(subCurrent);
          subCurrent = part;
        }
      }
      if (subCurrent) chunks.push(subCurrent);
      continue;
    }

    if ((current + ' ' + sentence).trim().length <= maxChunkLength) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      current = sentence;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

/**
 * Decodes a base64 chunk of 16-bit signed little-endian PCM into normalized Float32 samples,
 * carrying over any odd trailing byte cleanly across streaming boundaries.
 */
export function decodeBase64PcmChunk(
  base64: string,
  prevLeftoverByte: number | null
): { samples: Float32Array; nextLeftoverByte: number | null } {
  const binary = atob(base64);
  const offset = prevLeftoverByte !== null ? 1 : 0;
  const totalBytes = binary.length + offset;
  const bytes = new Uint8Array(totalBytes);

  if (prevLeftoverByte !== null) {
    bytes[0] = prevLeftoverByte;
  }
  for (let i = 0; i < binary.length; i++) {
    bytes[i + offset] = binary.charCodeAt(i);
  }

  const usableBytes = totalBytes - (totalBytes % 2);
  const nextLeftoverByte = totalBytes % 2 === 1 ? bytes[totalBytes - 1] : null;

  const sampleCount = usableBytes / 2;
  const samples = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, usableBytes);

  for (let i = 0; i < sampleCount; i++) {
    const int16 = view.getInt16(i * 2, true);
    samples[i] = int16 / 32768;
  }

  return { samples, nextLeftoverByte };
}

/**
 * Selects the clearest, most natural-sounding available browser voice for hi-IN or en-IN
 * (used only when falling back to browser SpeechSynthesis).
 */
export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLocale: 'hi-IN' | 'en-IN'
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const langPrefix = targetLocale.split('-')[0].toLowerCase();

  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    const vLang = voice.lang.toLowerCase();
    const vName = voice.name.toLowerCase();
    let score = 0;

    if (vLang === targetLocale.toLowerCase()) score += 50;
    else if (vLang.startsWith(langPrefix)) score += 30;
    else if (targetLocale === 'en-IN' && vLang.startsWith('en')) score += 15;
    else return -1;

    if (vName.includes('natural') || vName.includes('neural')) score += 25;
    if (vName.includes('swara') || vName.includes('madhur')) score += 22;
    if (vName.includes('neerja') || vName.includes('prabhat')) score += 22;
    if (vName.includes('google')) score += 18;
    if (vName.includes('lekha') || vName.includes('rishi') || vName.includes('veena')) score += 15;
    if (vName.includes('india')) score += 10;
    if (!voice.localService) score += 5;

    return score;
  };

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}
