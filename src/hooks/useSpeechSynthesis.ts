import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cleanTextForSpeech,
  decodeBase64PcmChunk,
  detectSpeechLocale,
  pickBestVoice,
  splitIntoSpeechChunks,
} from '../lib/speechUtils.ts';
import { streamSpeechAudio } from '../services/chatService.ts';
import type { Language, VoiceTone } from '../types/chat.ts';

const PCM_SAMPLE_RATE = 24000;
const MAX_CLIENT_CACHE = 30;

export function useSpeechSynthesis(defaultLanguage: Language, voiceTone: VoiceTone = 'deep') {
  const hasAudioContext =
    typeof window !== 'undefined' &&
    Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  const hasBrowserTts = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const isSupported = hasAudioContext || hasBrowserTts;

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const activeAbortRef = useRef<AbortController | null>(null);
  const nextPlayTimeRef = useRef(0);
  const pcmCacheRef = useRef<Map<string, Float32Array[]>>(new Map());

  const playbackTokenRef = useRef(0);
  const segmentQueueRef = useRef<Array<{ text: string; lang: Language }>>([]);
  const rawBufferRef = useRef('');
  const pendingPhraseRef = useRef('');
  const hasQueuedFirstRef = useRef(false);
  const streamEndedRef = useRef(false);
  const workerRunningRef = useRef(false);
  const streamMessageIdRef = useRef<string | null>(null);
  const streamLangHintRef = useRef<Language>(defaultLanguage);
  const voiceToneRef = useRef<VoiceTone>(voiceTone);
  const onAllFinishedRef = useRef<(() => void) | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const neuralCooldownUntilRef = useRef(0);

  useEffect(() => {
    voiceToneRef.current = voiceTone;
  }, [voiceTone]);

  useEffect(() => {
    if (!hasBrowserTts) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setBrowserVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [hasBrowserTts]);

  const getOrCreateAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      return audioCtxRef.current;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    try {
      audioCtxRef.current = new Ctor({ sampleRate: PCM_SAMPLE_RATE });
    } catch {
      audioCtxRef.current = new Ctor();
    }
    return audioCtxRef.current;
  }, []);

  const stopSpeaking = useCallback(() => {
    playbackTokenRef.current += 1;

    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }

    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }

    for (const source of activeSourcesRef.current) {
      try {
        source.onended = null;
        source.stop();
      } catch {
        // Ignore already-stopped source errors
      }
    }
    activeSourcesRef.current.clear();

    segmentQueueRef.current = [];
    rawBufferRef.current = '';
    pendingPhraseRef.current = '';
    hasQueuedFirstRef.current = false;
    streamEndedRef.current = true;
    workerRunningRef.current = false;
    streamMessageIdRef.current = null;
    nextPlayTimeRef.current = 0;
    onAllFinishedRef.current = null;

    if (hasBrowserTts) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, [hasBrowserTts]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopSpeaking]);

  const unlockSpeech = useCallback(() => {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (hasBrowserTts) {
      try {
        if (!window.speechSynthesis.speaking) {
          const primer = new SpeechSynthesisUtterance('');
          primer.volume = 0;
          window.speechSynthesis.speak(primer);
        }
      } catch {
        // Ignore browser primer restrictions
      }
    }
  }, [getOrCreateAudioContext, hasBrowserTts]);

  const schedulePcmSamples = useCallback(
    (ctx: AudioContext, samples: Float32Array) => {
      if (samples.length === 0) return;
      const buffer = ctx.createBuffer(1, samples.length, PCM_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime + 0.025, nextPlayTimeRef.current);
      nextPlayTimeRef.current = startAt + buffer.duration;

      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
      };
      source.start(startAt);
    },
    []
  );

  const speakWithBrowserFallback = useCallback(
    (cleanedText: string, langHint: Language, token: number): Promise<void> => {
      return new Promise((resolve) => {
        if (!hasBrowserTts || playbackTokenRef.current !== token) {
          resolve();
          return;
        }

        const chunks = splitIntoSpeechChunks(cleanedText, 190);
        if (chunks.length === 0) {
          resolve();
          return;
        }

        const latestVoices =
          browserVoices.length > 0 ? browserVoices : window.speechSynthesis.getVoices();
        let idx = 0;

        const speakNext = () => {
          if (playbackTokenRef.current !== token || idx >= chunks.length) {
            resolve();
            return;
          }
          const chunk = chunks[idx++];
          const targetLocale = detectSpeechLocale(chunk, langHint);
          const selectedVoice = pickBestVoice(latestVoices, targetLocale);

          const utterance = new SpeechSynthesisUtterance(chunk);
          utterance.lang = selectedVoice?.lang || targetLocale;
          if (selectedVoice) utterance.voice = selectedVoice;
          utterance.rate = 0.98;
          utterance.pitch = 1.0;

          utterance.onend = speakNext;
          utterance.onerror = speakNext;
          window.speechSynthesis.speak(utterance);
        };

        speakNext();
      });
    },
    [browserVoices, hasBrowserTts]
  );

  const finalizeTurnWhenAudioEnds = useCallback(
    (token: number) => {
      if (playbackTokenRef.current !== token) return;

      const ctx = audioCtxRef.current;
      const remainingSeconds =
        ctx && nextPlayTimeRef.current > ctx.currentTime
          ? nextPlayTimeRef.current - ctx.currentTime
          : 0;

      const finishNow = () => {
        if (playbackTokenRef.current !== token) return;
        if (activeSourcesRef.current.size > 0 && ctx && nextPlayTimeRef.current > ctx.currentTime + 0.05) {
          const extraMs = Math.ceil((nextPlayTimeRef.current - ctx.currentTime) * 1000) + 60;
          finishTimerRef.current = window.setTimeout(finishNow, extraMs);
          return;
        }
        streamMessageIdRef.current = null;
        nextPlayTimeRef.current = 0;
        setSpeakingMessageId(null);
        const doneCb = onAllFinishedRef.current;
        onAllFinishedRef.current = null;
        doneCb?.();
      };

      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
      finishTimerRef.current = window.setTimeout(
        finishNow,
        Math.max(80, Math.ceil(remainingSeconds * 1000) + 90)
      );
    },
    []
  );

  const processSegmentQueue = useCallback(
    async (token: number) => {
      if (workerRunningRef.current || playbackTokenRef.current !== token) return;
      workerRunningRef.current = true;

      try {
        while (playbackTokenRef.current === token) {
          const next = segmentQueueRef.current.shift();
          if (!next) {
            if (streamEndedRef.current) {
              finalizeTurnWhenAudioEnds(token);
            }
            break;
          }

          const locale = detectSpeechLocale(next.text, next.lang);
          const effectiveLang: Language = locale === 'hi-IN' ? 'hi' : 'en';
          const cleaned = cleanTextForSpeech(next.text, effectiveLang);
          if (!cleaned) continue;

          const tone = voiceToneRef.current;
          const cacheKey = `${effectiveLang}:${tone}:${cleaned}`;
          const ctx = getOrCreateAudioContext();
          const useNeuralTts = Boolean(ctx) && Date.now() >= neuralCooldownUntilRef.current;

          if (ctx && useNeuralTts) {
            if (ctx.state === 'suspended') {
              await ctx.resume().catch(() => {});
            }

            const cached = pcmCacheRef.current.get(cacheKey);
            if (cached && playbackTokenRef.current === token) {
              for (const samples of cached) {
                schedulePcmSamples(ctx, samples);
              }
              continue;
            }

            const controller = new AbortController();
            activeAbortRef.current = controller;
            let leftoverByte: number | null = null;
            const recordedSamples: Float32Array[] = [];

            try {
              const result = await streamSpeechAudio({
                text: cleaned,
                language: effectiveLang,
                voiceTone: tone,
                signal: controller.signal,
                onAudioChunk: (base64Pcm) => {
                  if (playbackTokenRef.current !== token) return;
                  const decoded = decodeBase64PcmChunk(base64Pcm, leftoverByte);
                  leftoverByte = decoded.nextLeftoverByte;
                  if (decoded.samples.length > 0) {
                    recordedSamples.push(decoded.samples);
                    schedulePcmSamples(ctx, decoded.samples);
                  }
                },
              });

              if (result.fallbackReason && recordedSamples.length === 0) {
                if (result.fallbackReason === 'QUOTA_EXCEEDED') {
                  neuralCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
                }
                await speakWithBrowserFallback(cleaned, effectiveLang, token);
                continue;
              }

              if (playbackTokenRef.current === token && recordedSamples.length > 0 && cleaned.length <= 1200) {
                if (pcmCacheRef.current.size >= MAX_CLIENT_CACHE) {
                  const oldest = pcmCacheRef.current.keys().next().value;
                  if (oldest) pcmCacheRef.current.delete(oldest);
                }
                pcmCacheRef.current.set(cacheKey, recordedSamples);
              }
              continue;
            } catch (err) {
              if (controller.signal.aborted || playbackTokenRef.current !== token) {
                break;
              }
              await speakWithBrowserFallback(cleaned, effectiveLang, token);
            } finally {
              if (activeAbortRef.current === controller) {
                activeAbortRef.current = null;
              }
            }
          } else {
            await speakWithBrowserFallback(cleaned, effectiveLang, token);
          }
        }
      } finally {
        workerRunningRef.current = false;
        if (
          playbackTokenRef.current === token &&
          segmentQueueRef.current.length > 0
        ) {
          void processSegmentQueue(token);
        } else if (
          playbackTokenRef.current === token &&
          segmentQueueRef.current.length === 0 &&
          streamEndedRef.current
        ) {
          finalizeTurnWhenAudioEnds(token);
        }
      }
    },
    [finalizeTurnWhenAudioEnds, getOrCreateAudioContext, schedulePcmSamples, speakWithBrowserFallback]
  );

  const startStreamingSpeech = useCallback(
    (messageId: string, langHint: Language, onAllFinished?: () => void) => {
      if (!isSupported) return;

      stopSpeaking();
      const token = playbackTokenRef.current;

      const ctx = getOrCreateAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        nextPlayTimeRef.current = ctx.currentTime + 0.04;
      }

      segmentQueueRef.current = [];
      rawBufferRef.current = '';
      pendingPhraseRef.current = '';
      hasQueuedFirstRef.current = false;
      streamEndedRef.current = false;
      streamMessageIdRef.current = messageId;
      streamLangHintRef.current = langHint;
      onAllFinishedRef.current = onAllFinished ?? null;
      setSpeakingMessageId(messageId);

      void token;
    },
    [getOrCreateAudioContext, isSupported, stopSpeaking]
  );

  const pushStreamingText = useCallback(
    (delta: string, langHint?: Language) => {
      if (!isSupported || !streamMessageIdRef.current) return;
      if (langHint) {
        streamLangHintRef.current = langHint;
      }

      rawBufferRef.current += delta;
      const sentenceBoundary = /([\s\S]*?(?:[।.!?](?:\s+|$)|\n+))([\s\S]*)/;
      let match: RegExpExecArray | null;

      while ((match = sentenceBoundary.exec(rawBufferRef.current)) !== null) {
        const sentence = match[1].trim();
        rawBufferRef.current = match[2];
        if (!sentence) continue;

        const combined = pendingPhraseRef.current
          ? `${pendingPhraseRef.current} ${sentence}`
          : sentence;

        if (!hasQueuedFirstRef.current) {
          if (combined.length >= 60) {
            hasQueuedFirstRef.current = true;
            pendingPhraseRef.current = '';
            segmentQueueRef.current.push({
              text: combined,
              lang: streamLangHintRef.current,
            });
            void processSegmentQueue(playbackTokenRef.current);
          } else {
            pendingPhraseRef.current = combined;
          }
        } else if (combined.length >= 750) {
          pendingPhraseRef.current = '';
          segmentQueueRef.current.push({
            text: combined,
            lang: streamLangHintRef.current,
          });
          void processSegmentQueue(playbackTokenRef.current);
        } else {
          pendingPhraseRef.current = combined;
        }
      }
    },
    [isSupported, processSegmentQueue]
  );

  const finishStreamingSpeech = useCallback(() => {
    if (!isSupported || !streamMessageIdRef.current) return;

    const remaining = [pendingPhraseRef.current.trim(), rawBufferRef.current.trim()]
      .filter(Boolean)
      .join(' ')
      .trim();

    pendingPhraseRef.current = '';
    rawBufferRef.current = '';

    if (remaining) {
      segmentQueueRef.current.push({
        text: remaining,
        lang: streamLangHintRef.current,
      });
    }

    streamEndedRef.current = true;
    void processSegmentQueue(playbackTokenRef.current);
  }, [isSupported, processSegmentQueue]);

  const speakMessage = useCallback(
    (messageId: string, rawText: string, onAllFinished?: () => void) => {
      if (!isSupported) {
        onAllFinished?.();
        return;
      }

      const detectedLang: Language =
        detectSpeechLocale(rawText, defaultLanguage) === 'hi-IN' ? 'hi' : 'en';
      const cleaned = cleanTextForSpeech(rawText, detectedLang);
      if (!cleaned) {
        setSpeakingMessageId(null);
        onAllFinished?.();
        return;
      }

      stopSpeaking();
      const token = playbackTokenRef.current;

      const ctx = getOrCreateAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        nextPlayTimeRef.current = ctx.currentTime + 0.04;
      }

      const chunks = splitIntoSpeechChunks(cleaned, 1200);
      segmentQueueRef.current = chunks.map((chunk) => ({
        text: chunk,
        lang: detectedLang,
      }));
      streamEndedRef.current = true;
      streamMessageIdRef.current = messageId;
      streamLangHintRef.current = detectedLang;
      onAllFinishedRef.current = onAllFinished ?? null;
      setSpeakingMessageId(messageId);

      void processSegmentQueue(token);
    },
    [defaultLanguage, getOrCreateAudioContext, isSupported, processSegmentQueue, stopSpeaking]
  );

  const speakQuickAcknowledgement = useCallback(
    (text: string, lang: Language, onFinished?: () => void) => {
      if (!isSupported) {
        onFinished?.();
        return;
      }

      let finished = false;
      const safeFinish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(safetyTimer);
        onFinished?.();
      };
      const safetyTimer = window.setTimeout(safeFinish, 5500);

      speakMessage('__wake_ack__', text, safeFinish);
    },
    [isSupported, speakMessage]
  );

  return {
    isSupported,
    speakingMessageId,
    speakMessage,
    speakQuickAcknowledgement,
    startStreamingSpeech,
    pushStreamingText,
    finishStreamingSpeech,
    stopSpeaking,
    unlockSpeech,
  };
}
