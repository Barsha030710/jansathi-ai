import { useCallback, useEffect, useRef, useState } from 'react';
import { matchWakeWord, playActivationChime } from '../lib/wakeWordUtils.ts';
import type { Language } from '../types/chat.ts';

interface WakeSpeechRecognitionAlternative {
  transcript: string;
}

interface WakeSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: WakeSpeechRecognitionAlternative;
}

interface WakeSpeechRecognitionResultList {
  length: number;
  [index: number]: WakeSpeechRecognitionResult;
}

interface WakeSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: WakeSpeechRecognitionResultList;
}

interface WakeSpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface WakeSpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: WakeSpeechRecognitionEvent) => void) | null;
  onerror: ((event: WakeSpeechRecognitionErrorEvent) => void) | null;
}

type WakeSpeechRecognitionCtor = new () => WakeSpeechRecognitionInstance;

function getSpeechRecognitionCtor(): WakeSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: WakeSpeechRecognitionCtor;
    webkitSpeechRecognition?: WakeSpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface UseWakeWordOptions {
  language: Language;
  paused: boolean;
  onWakeDetected: (trailingQuestion: string) => void;
}

/**
 * Quietly listens in the background for "Hey Saathi" / "हे साथी" without
 * displaying any visible wake-word status UI on the page.
 * Starts automatically when mic permission is already granted, or right after
 * the user's first interaction on the page.
 */
export function useWakeWord({
  language,
  paused,
  onWakeDetected,
}: UseWakeWordOptions) {
  const isSupported = Boolean(getSpeechRecognitionCtor());
  const [hasPermissionOrGesture, setHasPermissionOrGesture] = useState(false);

  const recognitionRef = useRef<WakeSpeechRecognitionInstance | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);
  const languageRef = useRef(language);
  const onWakeDetectedRef = useRef(onWakeDetected);
  const triggeredRef = useRef(false);
  const permissionDeniedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    onWakeDetectedRef.current = onWakeDetected;
  }, [onWakeDetected]);

  // Check if microphone permission is already granted; otherwise arm on first user gesture
  useEffect(() => {
    if (!isSupported) return;
    let mounted = true;

    const checkPermissions = async () => {
      try {
        if (navigator.permissions && typeof navigator.permissions.query === 'function') {
          const status = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (!mounted) return;
          if (status.state === 'granted') {
            setHasPermissionOrGesture(true);
            return;
          }
          if (status.state === 'denied') {
            permissionDeniedRef.current = true;
          }
          status.onchange = () => {
            if (!mounted) return;
            if (status.state === 'granted') {
              permissionDeniedRef.current = false;
              setHasPermissionOrGesture(true);
            } else if (status.state === 'denied') {
              permissionDeniedRef.current = true;
            }
          };
        }
      } catch {
        // Permissions API may not support 'microphone' in all browsers
      }
    };

    void checkPermissions();

    const onFirstInteraction = () => {
      if (!permissionDeniedRef.current) {
        setHasPermissionOrGesture(true);
      }
    };

    window.addEventListener('pointerdown', onFirstInteraction, { once: true });
    window.addEventListener('keydown', onFirstInteraction, { once: true });

    return () => {
      mounted = false;
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
    };
  }, [isSupported]);

  const stopWakeListener = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isSupported || !hasPermissionOrGesture || paused || permissionDeniedRef.current) {
      stopWakeListener();
      return;
    }

    let cancelled = false;

    const startInstance = () => {
      if (cancelled || pausedRef.current || permissionDeniedRef.current) return;

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }

      triggeredRef.current = false;
      const recognition = new Ctor();
      recognition.lang = languageRef.current === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: WakeSpeechRecognitionEvent) => {
        if (triggeredRef.current || cancelled) return;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          const match = matchWakeWord(transcript);

          if (match.matched) {
            if (match.trailingQuestion && !result.isFinal) {
              continue;
            }

            triggeredRef.current = true;
            try {
              recognition.abort();
            } catch {
              // Ignore
            }
            recognitionRef.current = null;
            playActivationChime();
            onWakeDetectedRef.current(result.isFinal ? match.trailingQuestion : '');
            return;
          }
        }
      };

      recognition.onerror = (event: WakeSpeechRecognitionErrorEvent) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          permissionDeniedRef.current = true;
          stopWakeListener();
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (!cancelled && !triggeredRef.current && !pausedRef.current && !permissionDeniedRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            startInstance();
          }, 350);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        recognitionRef.current = null;
        if (!cancelled && !triggeredRef.current && !pausedRef.current && !permissionDeniedRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            startInstance();
          }, 600);
        }
      }
    };

    // Wait briefly for main SpeechRecognition hardware release before resuming background listener
    restartTimerRef.current = window.setTimeout(() => {
      startInstance();
    }, 300);

    return () => {
      cancelled = true;
      stopWakeListener();
    };
  }, [hasPermissionOrGesture, isSupported, language, paused, stopWakeListener]);

  const notifyMicGranted = useCallback(() => {
    permissionDeniedRef.current = false;
    setHasPermissionOrGesture(true);
  }, []);

  return {
    notifyMicGranted,
  };
}
