import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { UI_COPY } from '../lib/i18n.ts';
import type { ChatMessage, Language } from '../types/chat.ts';
import type { ComposerSharedProps } from './Composer.tsx';
import { JanSathiLogo } from './JanSathiLogo.tsx';
import { MarkdownContent } from './MarkdownContent.tsx';
import { WelcomeCard } from './WelcomeCard.tsx';

interface ChatMessageListProps {
  messages: ChatMessage[];
  language: Language;
  isLoading: boolean;
  errorMessage: string | null;
  apiConfigured: boolean | null;
  speakingMessageId: string | null;
  speechSupported: boolean;
  composerProps: ComposerSharedProps;
  onSpeak: (messageId: string, text: string) => void;
  onStopSpeaking: () => void;
  onSelectStarter: (prompt: string) => void;
  onRetryLast: () => void;
}

export function ChatMessageList({
  messages,
  language,
  isLoading,
  errorMessage,
  apiConfigured,
  speakingMessageId,
  speechSupported,
  composerProps,
  onSpeak,
  onStopSpeaking,
  onSelectStarter,
  onRetryLast,
}: ChatMessageListProps) {
  const copy = UI_COPY[language];
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [spokenOnceIds, setSpokenOnceIds] = useState<Record<string, boolean>>({});

  const lastMessageContent = messages[messages.length - 1]?.content ?? '';
  const showPendingSpinner =
    isLoading && messages[messages.length - 1]?.role === 'user';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, lastMessageContent, isLoading, errorMessage]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard may be restricted in some browsers
    }
  };

  const handleSpeakClick = (id: string, text: string) => {
    setSpokenOnceIds((prev) => ({ ...prev, [id]: true }));
    onSpeak(id, text);
  };

  return (
    <main className="flex-1 overflow-y-auto chat-scroll px-4 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Missing Gemini API Key Configuration Banner */}
        {apiConfigured === false && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3 text-amber-950"
          >
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{copy.missingKeyTitle}</p>
              <p className="text-amber-900 leading-relaxed">{copy.missingKeyBody}</p>
            </div>
          </div>
        )}

        {/* Empty / Welcome State */}
        {messages.length === 0 && (
          <WelcomeCard
            language={language}
            composerProps={composerProps}
            onSelectPrompt={onSelectPromptWrapper(onSelectStarter)}
          />
        )}

        {/* Chat Messages */}
        {messages.map((message) => {
          const isUser = message.role === 'user';
          const isSpeakingThis = speakingMessageId === message.id;
          const hasBeenSpoken = Boolean(spokenOnceIds[message.id]);

          if (isUser) {
            return (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[78%] bg-[#1E3A8A] text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-xs">
                  <p className="text-xs font-medium text-blue-100 mb-1">{copy.youLabel}</p>
                  <p className="text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words">
                    {message.content}
                  </p>
                </div>
              </div>
            );
          }

          return (
            <article key={message.id} className="flex items-start gap-3">
              <JanSathiLogo size={32} className="shrink-0 mt-1 hidden sm:block" />

              <div className="flex-1 min-w-0 bg-white border border-slate-200 rounded-2xl rounded-tl-sm p-4 sm:p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 flex-wrap">
                  <span className="text-xs font-semibold text-[#0F294A]">
                    {copy.assistantLabel}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    {speechSupported ? (
                      isSpeakingThis ? (
                        <button
                          type="button"
                          onClick={onStopSpeaking}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>{copy.stopSpeaking}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSpeakClick(message.id, message.content)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F294A] bg-slate-100 hover:bg-blue-50 hover:text-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                        >
                          {hasBeenSpoken ? (
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{hasBeenSpoken ? copy.replay : copy.speak}</span>
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">{copy.speechUnsupported}</span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(message.id, message.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F294A] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                    >
                      {copiedId === message.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-700">{copy.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.copy}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <MarkdownContent content={message.content} />

                {/* Verified / Grounded Official Links */}
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-500 mb-2">
                      {copy.officialSourcesLabel}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {message.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A8A] bg-blue-50/70 border border-blue-200/80 rounded-lg hover:bg-blue-100/70 transition-colors max-w-full"
                        >
                          <span className="truncate max-w-[220px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {/* Loading indicator before first streaming token */}
        {showPendingSpinner && (
          <div className="flex items-start gap-3" aria-live="polite">
            <JanSathiLogo size={32} className="shrink-0 mt-1 hidden sm:block" />
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3.5 shadow-xs inline-flex items-center gap-2.5 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
              <span>{copy.loadingText}</span>
            </div>
          </div>
        )}

        {/* API Error banner */}
        {errorMessage && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-900">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={onRetryLast}
              className="px-3 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.retry}
            </button>
          </div>
        )}

        <div ref={bottomRef} className="h-2" />
      </div>
    </main>
  );
}

function onSelectPromptWrapper(fn: (prompt: string) => void) {
  return (prompt: string) => fn(prompt);
}
