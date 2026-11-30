import { Send, Square } from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../types/chat.ts';
import { FooterDisclaimer } from './FooterDisclaimer.tsx';
import { VoiceIcon } from './VoiceIcon.tsx';

export interface ComposerSharedProps {
  language: Language;
  inputValue: string;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  isListening: boolean;
  micSupported: boolean;
  micError: string | null;
  onStartMic: () => void;
  onStopMic: () => void;
  onDismissMicError: () => void;
}

interface ComposerProps extends ComposerSharedProps {
  variant?: 'hero' | 'dock';
}

export function Composer({
  language,
  inputValue,
  onInputChange,
  onSubmit,
  isLoading,
  isListening,
  micSupported,
  micError,
  onStartMic,
  onStopMic,
  onDismissMicError,
  variant = 'dock',
}: ComposerProps) {
  const copy = UI_COPY[language];
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isHero = variant === 'hero';

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputValue.trim() && !isLoading) {
        onSubmit();
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim() && !isLoading) {
      onSubmit();
    }
  };

  const formContent = (
    <div className="space-y-3">
      {/* Listening status bar */}
      {isListening && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-950 text-xs sm:text-sm"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <VoiceIcon isListening size={20} className="text-[#EA580C] shrink-0" />
            <span className="font-medium truncate">{copy.micListening}</span>
          </div>
          <button
            type="button"
            onClick={onStopMic}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-orange-900 bg-white border border-orange-300 rounded-lg hover:bg-orange-100 whitespace-nowrap shrink-0"
          >
            <Square className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>{copy.micStop}</span>
          </button>
        </div>
      )}

      {/* Microphone error notice */}
      {micError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm"
        >
          <span>{micError}</span>
          <button
            type="button"
            onClick={onDismissMicError}
            className="text-xs font-semibold underline shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Unified Voice-First Prompt Row */}
      <form
        onSubmit={handleFormSubmit}
        className={`flex items-center gap-3 ${
          isHero
            ? 'p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-blue-50/80 via-slate-50 to-orange-50/40 border border-blue-200/90 shadow-sm'
            : ''
        }`}
      >
        {/* Big Highlighted Primary Voice Button */}
        <button
          type="button"
          onClick={isListening ? onStopMic : onStartMic}
          disabled={!micSupported && !isListening}
          aria-label={isListening ? copy.micStop : copy.micStart}
          title={micSupported ? (isListening ? copy.micStop : copy.micStart) : copy.micUnsupported}
          className={`rounded-2xl flex items-center justify-center gap-2 shrink-0 transition-all shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
            isHero
              ? 'h-14 sm:h-16 px-4 sm:px-5'
              : 'w-14 h-14 sm:w-[60px] sm:h-[60px]'
          } ${
            isListening
              ? 'bg-[#EA580C] text-white hover:bg-[#C2410C] ring-4 ring-orange-200 scale-[1.02]'
              : micSupported
                ? 'bg-[#0F294A] text-white hover:bg-[#1E3A8A] ring-4 ring-blue-200/75'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <VoiceIcon isListening={isListening} size={isHero ? 30 : 28} />
          {isHero && (
            <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
              {isListening ? copy.micStop : copy.micStart}
            </span>
          )}
        </button>

        {/* Editable Text Field */}
        <div
          className={`flex-1 min-w-0 bg-white border border-slate-300 focus-within:border-[#1E3A8A] focus-within:ring-2 focus-within:ring-[#1E3A8A]/15 rounded-2xl transition-all px-4 py-2.5 flex items-center ${
            isHero ? 'min-h-[56px] sm:min-h-[64px]' : 'min-h-[56px] sm:min-h-[60px]'
          }`}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={copy.inputPlaceholder}
            aria-label={copy.inputPlaceholder}
            className="w-full bg-transparent text-slate-900 placeholder:text-slate-500 text-sm sm:text-base resize-none focus:outline-none leading-relaxed max-h-[140px]"
          />
        </div>

        {/* Send Button */}
        <button
          type="submit"
          disabled={!inputValue.trim() || isLoading}
          aria-label={copy.send}
          className={`px-4 sm:px-5 rounded-2xl bg-[#1E3A8A] text-white font-medium text-sm sm:text-base hover:bg-[#0F294A] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
            isHero ? 'h-14 sm:h-16' : 'h-14 sm:h-[60px]'
          }`}
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">{copy.send}</span>
        </button>
      </form>
    </div>
  );

  if (isHero) {
    return formContent;
  }

  return (
    <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 pt-3 pb-3 sm:pb-4">
      <div className="max-w-3xl mx-auto space-y-2.5">
        {formContent}
        <FooterDisclaimer language={language} />
      </div>
    </footer>
  );
}
