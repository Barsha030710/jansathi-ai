import { useCallback, useEffect, useRef, useState } from 'react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../types/chat.ts';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface UseSpeechRecognitionOptions {
  language: Language;
  onTranscriptUpdate: (text: string) => void;
  onFinalTranscript?: (text: string) => void;
  existingText: string;
}

export function useSpeechRecognition({
  language,
  onTranscriptUpdate,
  onFinalTranscript,
  existingText,
}: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSupported = Boolean(getSpeechRecognitionCtor());

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseTextRef = useRef<string>('');
  const latestMergedRef = useRef<string>('');
  const hasSpokenRef = useRef<boolean>(false);
  const suppressedRef = useRef<boolean>(false);
  const silentOnNoSpeechRef = useRef<boolean>(false);
  const latestLanguageRef = useRef<Language>(language);
  const onTranscriptUpdateRef = useRef(onTranscriptUpdate);
  const onFinalTranscriptRef = useRef(onFinalTranscript);

  useEffect(() => {
    latestLanguageRef.current = language;
  }, [language]);

  useEffect(() => {
    onTranscriptUpdateRef.current = onTranscriptUpdate;
  }, [onTranscriptUpdate]);

  useEffect(() => {
    onFinalTranscriptRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when already inactive
      }
    }
    setIsListening(false);
  }, []);

  const cancelListening = useCallback(() => {
    suppressedRef.current = true;
    hasSpokenRef.current = false;
    latestMergedRef.current = '';
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const startListening = useCallback(
    (options?: { silentNoSpeech?: boolean; clearExisting?: boolean }) => {
      const Ctor = getSpeechRecognitionCtor();
      const copy = UI_COPY[latestLanguageRef.current];

      if (!Ctor) {
        setError(copy.micUnsupported);
        return;
      }

      // Abort any previous active recognition instance without triggering auto-send
      if (recognitionRef.current) {
        suppressedRef.current = true;
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
      }

      setError(null);
      if (options?.clearExisting) {
        baseTextRef.current = '';
        onTranscriptUpdateRef.current('');
      } else {
        baseTextRef.current = existingText.trim();
      }
      latestMergedRef.current = baseTextRef.current;
      hasSpokenRef.current = false;
      suppressedRef.current = false;
      silentOnNoSpeechRef.current = Boolean(options?.silentNoSpeech);

      const recognition = new Ctor();
      recognition.lang = latestLanguageRef.current === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript?.trim();
          if (piece) parts.push(piece);
        }
        const spoken = parts.join(' ').trim();
        if (spoken) {
          hasSpokenRef.current = true;
        }
        const prefix = baseTextRef.current;
        const merged = prefix ? `${prefix} ${spoken}`.trim() : spoken;
        latestMergedRef.current = merged;
        onTranscriptUpdateRef.current(merged);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const activeCopy = UI_COPY[latestLanguageRef.current];
        suppressedRef.current = true;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError(activeCopy.micDenied);
        } else if (event.error === 'no-speech') {
          if (!silentOnNoSpeechRef.current) {
            setError(activeCopy.micNoSpeech);
          }
        } else if (event.error === 'aborted') {
          // User stopped/cancelled manually; no error banner needed
        } else {
          setError(activeCopy.micErrorGeneric);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;

        const finalText = latestMergedRef.current.trim();
        const shouldAutoSend = !suppressedRef.current && hasSpokenRef.current && finalText.length > 0;
        hasSpokenRef.current = false;
        latestMergedRef.current = '';

        if (shouldAutoSend && onFinalTranscriptRef.current) {
          onFinalTranscriptRef.current(finalText);
        }
      };

      recognitionRef.current = recognition;

      const tryStart = (allowRetry: boolean) => {
        try {
          recognition.start();
        } catch {
          if (allowRetry) {
            window.setTimeout(() => {
              if (recognitionRef.current === recognition && !suppressedRef.current) {
                tryStart(false);
              }
            }, 250);
          } else {
            recognitionRef.current = null;
            setError(copy.micErrorGeneric);
            setIsListening(false);
          }
        }
      };

      tryStart(true);
    },
    [existingText]
  );

  useEffect(() => {
    return () => {
      suppressedRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    error,
    startListening,
    stopListening,
    cancelListening,
    clearError,
  };
}
