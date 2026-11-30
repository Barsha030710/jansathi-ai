import { AudioLines, Download, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language, VoiceTone } from '../types/chat.ts';
import { JanSathiLogo } from './JanSathiLogo.tsx';

interface HeaderProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onClearChat: () => void;
  hasMessages: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  voiceTone: VoiceTone;
  onToggleVoiceTone: () => void;
  speechSupported: boolean;
}

export function Header({
  language,
  onLanguageChange,
  onClearChat,
  hasMessages,
  autoSpeak,
  onToggleAutoSpeak,
  voiceTone,
  onToggleVoiceTone,
  speechSupported,
}: HeaderProps) {
  const copy = UI_COPY[language];
  const [downloadingZip, setDownloadingZip] = useState(false);

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const response = await fetch('/api/export-zip');
      if (!response.ok) throw new Error('ZIP export failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'jansathi-ai.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      const fallbackLink = document.createElement('a');
      fallbackLink.href = '/api/export-zip';
      fallbackLink.download = 'jansathi-ai.zip';
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      fallbackLink.remove();
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      {/* Subtle Indian tricolor accent strip */}
      <div
        className="h-[3px] w-full"
        style={{
          background:
            'linear-gradient(90deg, #EA580C 0%, #EA580C 33.33%, #F8FAFC 33.33%, #F8FAFC 66.66%, #15803D 66.66%, #15803D 100%)',
        }}
        aria-hidden="true"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
        {/* Brand identity */}
        <div className="flex items-center gap-3 min-w-0">
          <JanSathiLogo size={38} className="shrink-0 shadow-xs" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0F294A] whitespace-nowrap">
                {copy.brandName}
              </h1>
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {copy.brandSub}
              </span>
            </div>
            <p className="text-xs text-slate-600 truncate">{copy.tagline}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto">
          {/* Language segmented control */}
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                language === 'en'
                  ? 'bg-[#0F294A] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#0F294A]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              aria-pressed={language === 'hi'}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                language === 'hi'
                  ? 'bg-[#0F294A] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#0F294A]'
              }`}
            >
              हिंदी
            </button>
          </div>

          {/* Interactive Voice Reply toggle */}
          {speechSupported && (
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              aria-pressed={autoSpeak}
              title={autoSpeak ? copy.voiceReplyOn : copy.voiceReplyOff}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium border rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                autoSpeak
                  ? 'bg-blue-50 text-[#0F294A] border-blue-200 hover:bg-blue-100/80'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {autoSpeak ? copy.voiceReplyOn : copy.voiceReplyOff}
              </span>
            </button>
          )}

          {/* Natural human voice base toggle */}
          {speechSupported && autoSpeak && (
            <button
              type="button"
              onClick={onToggleVoiceTone}
              title={voiceTone === 'deep' ? copy.voiceDeep : copy.voiceWarm}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium bg-white text-[#0F294A] border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
            >
              <AudioLines className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span className="hidden lg:inline">
                {voiceTone === 'deep' ? copy.voiceDeep : copy.voiceWarm}
              </span>
            </button>
          )}

          {/* Complete project ZIP export */}
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={downloadingZip}
            aria-label={copy.downloadZip}
            title="Download complete source code ZIP"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-[#0F294A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.downloadZip}</span>
          </button>

          {/* Clear conversation button */}
          <button
            type="button"
            onClick={onClearChat}
            disabled={!hasMessages}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-red-700 hover:border-red-200 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>{copy.clearChat}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
