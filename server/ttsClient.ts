import { GoogleGenAI } from '@google/genai';
import type { Language, VoiceTone } from '../src/types/chat.ts';
import {
  classifyGeminiError,
  GeminiServiceError,
} from './geminiClient.ts';

export const GEMINI_TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
] as const;

const VOICE_MAP: Record<VoiceTone, string> = {
  deep: 'Charon',
  warm: 'Kore',
};

const MAX_CACHE_ENTRIES = 40;
const QUOTA_COOLDOWN_MS = 10 * 60 * 1000;

const ttsChunkCache = new Map<string, string[]>();
const modelCooldownUntil = new Map<string, number>();

function createTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'MISSING_API_KEY',
      'Gemini API key is not configured on the server.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1alpha',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getCachedChunks(key: string): string[] | undefined {
  const existing = ttsChunkCache.get(key);
  if (!existing) return undefined;
  ttsChunkCache.delete(key);
  ttsChunkCache.set(key, existing);
  return existing;
}

function setCachedChunks(key: string, chunks: string[]): void {
  if (chunks.length === 0) return;
  if (ttsChunkCache.has(key)) {
    ttsChunkCache.delete(key);
  } else if (ttsChunkCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsChunkCache.keys().next().value;
    if (oldestKey) ttsChunkCache.delete(oldestKey);
  }
  ttsChunkCache.set(key, chunks);
}

function isModelInCooldown(model: string): boolean {
  const until = modelCooldownUntil.get(model) ?? 0;
  return Date.now() < until;
}

function buildSpeechStyle(language: Language, tone: VoiceTone): string {
  const timbre =
    tone === 'deep'
      ? 'rich, grounded, calm human baritone voice'
      : 'warm, friendly, empathetic human voice';

  if (language === 'hi') {
    return `Speak in a ${timbre} using natural everyday Indian Hindi conversational cadence, gentle warmth, clear pronunciation, and smooth human pauses — never robotic, rushed, or monotone.`;
  }

  return `Speak in a ${timbre} using natural Indian English conversational cadence, gentle warmth, clear articulation, and smooth human pauses — never robotic, rushed, or stiff.`;
}

export async function streamJanSathiSpeech(options: {
  text: string;
  language: Language;
  voiceTone?: VoiceTone;
  signal?: AbortSignal;
  onAudioChunk: (base64Pcm: string) => void;
  onDone: () => void;
  onFallback?: (reason: string) => void;
}): Promise<void> {
  const cleanText = options.text.trim();
  if (!cleanText) {
    throw new GeminiServiceError('UPSTREAM_ERROR', 'Speech text cannot be empty.', 400);
  }

  const tone: VoiceTone = options.voiceTone === 'warm' ? 'warm' : 'deep';
  const voiceName = VOICE_MAP[tone];
  const cacheKey = `${options.language}:${voiceName}:${cleanText}`;

  const cached = getCachedChunks(cacheKey);
  if (cached) {
    for (const chunk of cached) {
      if (options.signal?.aborted) return;
      options.onAudioChunk(chunk);
    }
    options.onDone();
    return;
  }

  const ai = createTtsClient();
  const style = buildSpeechStyle(options.language, tone);

  let lastReason = 'UPSTREAM_ERROR';

  for (const model of GEMINI_TTS_MODELS) {
    if (options.signal?.aborted) return;
    if (isModelInCooldown(model)) {
      lastReason = 'QUOTA_EXCEEDED';
      continue;
    }

    try {
      const responseStream = await ai.models.generateContentStream({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const recordedChunks: string[] = [];

      for await (const chunk of responseStream) {
        if (options.signal?.aborted) return;

        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const part of parts) {
          const data = part.inlineData?.data;
          if (data) {
            recordedChunks.push(data);
            options.onAudioChunk(data);
          }
        }
      }

      if (recordedChunks.length > 0) {
        if (cleanText.length <= 1400) {
          setCachedChunks(cacheKey, recordedChunks);
        }
        options.onDone();
        return;
      }
    } catch (err) {
      if (options.signal?.aborted) return;

      const classified = classifyGeminiError(err);
      if (classified.code === 'MISSING_API_KEY' || classified.code === 'INVALID_API_KEY') {
        throw classified;
      }

      lastReason = classified.code;
      if (classified.code === 'QUOTA_EXCEEDED') {
        if (!isModelInCooldown(model)) {
          console.info(`Neural TTS model ${model} quota reached; switching smoothly to backup/fallback.`);
        }
        modelCooldownUntil.set(model, Date.now() + QUOTA_COOLDOWN_MS);
        continue;
      }

      // Transient non-quota error: try next TTS model once
      continue;
    }
  }

  // All neural TTS models unavailable/quota-limited: signal client to use natural browser fallback silently
  if (options.onFallback) {
    options.onFallback(lastReason);
    return;
  }

  throw new GeminiServiceError(
    lastReason === 'QUOTA_EXCEEDED' ? 'QUOTA_EXCEEDED' : 'UPSTREAM_ERROR',
    'Neural speech synthesis is temporarily unavailable.',
    lastReason === 'QUOTA_EXCEEDED' ? 429 : 502
  );
}
