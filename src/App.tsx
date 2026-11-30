import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatMessageList } from './components/ChatMessageList.tsx';
import { Composer, type ComposerSharedProps } from './components/Composer.tsx';
import { FooterDisclaimer } from './components/FooterDisclaimer.tsx';
import { Header } from './components/Header.tsx';
import { useSpeechRecognition } from './hooks/useSpeechRecognition.ts';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis.ts';
import { useWakeWord } from './hooks/useWakeWord.ts';
import {
  ChatApiClientError,
  checkServerHealth,
  streamChatMessage,
} from './services/chatService.ts';
import type { ChatMessage, Language, VoiceTone } from './types/chat.ts';

function generateMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceTone, setVoiceTone] = useState<VoiceTone>('deep');

  const startFollowUpMicRef = useRef<(() => void) | null>(null);

  const {
    isSupported: speechSupported,
    speakingMessageId,
    speakMessage,
    startStreamingSpeech,
    pushStreamingText,
    finishStreamingSpeech,
    stopSpeaking,
    unlockSpeech,
  } = useSpeechSynthesis(language, voiceTone);

  const submitConversation = useCallback(
    async (
      nextMessages: ChatMessage[],
      activeLang: Language,
      shouldSpeakReply: boolean,
      fromVoiceOrigin: boolean
    ) => {
      setIsLoading(true);
      setErrorMessage(null);

      const assistantId = generateMessageId();
      let detectedLang: Language = activeLang;
      let hasInsertedAssistant = false;
      let speechStarted = false;

      const onSpeechComplete = () => {
        if (fromVoiceOrigin && autoSpeak && startFollowUpMicRef.current) {
          startFollowUpMicRef.current();
        }
      };

      try {
        const apiPayload = nextMessages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

        await streamChatMessage(apiPayload, activeLang, {
          onMeta: (lang) => {
            detectedLang = lang;
            if (shouldSpeakReply && speechSupported) {
              speechStarted = true;
              startStreamingSpeech(assistantId, detectedLang, onSpeechComplete);
            }
          },
          onChunk: (chunkText) => {
            if (!hasInsertedAssistant) {
              hasInsertedAssistant = true;
              const initialAssistant: ChatMessage = {
                id: assistantId,
                role: 'assistant',
                content: chunkText,
                languageHint: detectedLang,
                timestamp: Date.now(),
              };
              setMessages((prev) => [...prev, initialAssistant]);
            } else {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + chunkText }
                    : m
                )
              );
            }

            if (speechStarted) {
              pushStreamingText(chunkText, detectedLang);
            }
          },
          onDone: (sources) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, sources } : m
              )
            );
            setApiConfigured(true);
            if (speechStarted) {
              finishStreamingSpeech();
            }
          },
        });
      } catch (err) {
        if (speechStarted) {
          stopSpeaking();
        }
        if (err instanceof ChatApiClientError) {
          if (err.code === 'MISSING_API_KEY') {
            setApiConfigured(false);
          }
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            activeLang === 'hi'
              ? 'नेटवर्क या सर्वर में समस्या आई। कृपया थोड़ी देर बाद फिर कोशिश करें।'
              : 'Network or server error occurred. Please try again in a moment.'
          );
        }
      } finally {
        setIsLoading(false);
      }
    },
    [
      autoSpeak,
      finishStreamingSpeech,
      pushStreamingText,
      speechSupported,
      startStreamingSpeech,
      stopSpeaking,
    ]
  );

  const sendQuestion = useCallback(
    (rawText: string, clearInput = true, fromVoice = false) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      stopSpeaking();

      const userMsg: ChatMessage = {
        id: generateMessageId(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };

      const updatedMessages = [...messages, userMsg];
      setMessages(updatedMessages);
      if (clearInput) {
        setInputValue('');
      }

      void submitConversation(
        updatedMessages,
        language,
        fromVoice || autoSpeak,
        fromVoice
      );
    },
    [autoSpeak, isLoading, language, messages, stopSpeaking, submitConversation]
  );

  const {
    isSupported: micSupported,
    isListening,
    error: micError,
    startListening,
    stopListening,
    cancelListening,
    clearError: clearMicError,
  } = useSpeechRecognition({
    language,
    existingText: inputValue,
    onTranscriptUpdate: (transcript) => setInputValue(transcript),
    onFinalTranscript: (finalText) => {
      sendQuestion(finalText, true, true);
    },
  });

  useEffect(() => {
    startFollowUpMicRef.current = () => {
      if (micSupported) {
        startListening({ silentNoSpeech: true });
      }
    };
  }, [micSupported, startListening]);

  useEffect(() => {
    let active = true;
    checkServerHealth()
      .then((status) => {
        if (active) setApiConfigured(status.configured);
      })
      .catch(() => {
        if (active) setApiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';
  }, [language]);

  useEffect(() => {
    const onFirstGesture = () => {
      unlockSpeech();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [unlockSpeech]);

  const handleToggleAutoSpeak = useCallback(() => {
    setAutoSpeak((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeaking();
      }
      return next;
    });
  }, [stopSpeaking]);

  const handleToggleVoiceTone = useCallback(() => {
    stopSpeaking();
    unlockSpeech();
    setVoiceTone((prev) => (prev === 'deep' ? 'warm' : 'deep'));
  }, [stopSpeaking, unlockSpeech]);

  const handleSendText = useCallback(
    (overrideText?: string) => {
      if (isListening) {
        cancelListening();
      }
      unlockSpeech();
      const text = overrideText ?? inputValue;
      sendQuestion(text, overrideText === undefined, false);
    },
    [cancelListening, inputValue, isListening, sendQuestion, unlockSpeech]
  );

  const handleClearChat = useCallback(() => {
    stopSpeaking();
    if (isListening) {
      cancelListening();
    }
    setMessages([]);
    setErrorMessage(null);
    setInputValue('');
  }, [cancelListening, isListening, stopSpeaking]);

  const handleLanguageChange = useCallback(
    (nextLang: Language) => {
      stopSpeaking();
      if (isListening) {
        cancelListening();
      }
      clearMicError();
      setLanguage(nextLang);
    },
    [cancelListening, clearMicError, isListening, stopSpeaking]
  );

  const handleRetryLast = useCallback(() => {
    if (messages.length === 0 || isLoading) return;
    const last = messages[messages.length - 1];
    if (last.role === 'user') {
      void submitConversation(messages, language, autoSpeak, false);
    }
  }, [autoSpeak, isLoading, language, messages, submitConversation]);

  const handleWakeDetected = useCallback(
    (trailingQuestion: string) => {
      stopSpeaking();
      unlockSpeech();
      if (trailingQuestion.trim().length > 0) {
        sendQuestion(trailingQuestion, true, true);
      } else {
        // Hand off cleanly from background wake listener and activate the main mic immediately
        window.setTimeout(() => {
          startListening({ clearExisting: true });
        }, 200);
      }
    },
    [sendQuestion, startListening, stopSpeaking, unlockSpeech]
  );

  const { notifyMicGranted } = useWakeWord({
    language,
    paused: isListening || isLoading || Boolean(speakingMessageId),
    onWakeDetected: handleWakeDetected,
  });

  const handleStartMic = useCallback(() => {
    stopSpeaking();
    unlockSpeech();
    notifyMicGranted();
    startListening();
  }, [notifyMicGranted, startListening, stopSpeaking, unlockSpeech]);

  const composerProps: ComposerSharedProps = {
    language,
    inputValue,
    onInputChange: setInputValue,
    onSubmit: () => handleSendText(),
    isLoading,
    isListening,
    micSupported,
    micError,
    onStartMic: handleStartMic,
    onStopMic: stopListening,
    onDismissMicError: clearMicError,
  };

  return (
    <div className="min-h-dvh h-dvh flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        onClearChat={handleClearChat}
        hasMessages={messages.length > 0}
        autoSpeak={autoSpeak}
        onToggleAutoSpeak={handleToggleAutoSpeak}
        voiceTone={voiceTone}
        onToggleVoiceTone={handleToggleVoiceTone}
        speechSupported={speechSupported}
      />

      <ChatMessageList
        messages={messages}
        language={language}
        isLoading={isLoading}
        errorMessage={errorMessage}
        apiConfigured={apiConfigured}
        speakingMessageId={speakingMessageId}
        speechSupported={speechSupported}
        composerProps={composerProps}
        onSpeak={speakMessage}
        onStopSpeaking={stopSpeaking}
        onSelectStarter={(prompt) => handleSendText(prompt)}
        onRetryLast={handleRetryLast}
      />

      {messages.length > 0 ? (
        <Composer {...composerProps} variant="dock" />
      ) : (
        <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3">
          <div className="max-w-3xl mx-auto">
            <FooterDisclaimer language={language} />
          </div>
        </footer>
      )}
    </div>
  );
}
