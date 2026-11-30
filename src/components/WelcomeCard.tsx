import { ArrowUpRight } from 'lucide-react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../types/chat.ts';
import { Composer, type ComposerSharedProps } from './Composer.tsx';
import { JanSathiLogo } from './JanSathiLogo.tsx';

interface WelcomeCardProps {
  language: Language;
  composerProps: ComposerSharedProps;
  onSelectPrompt: (prompt: string) => void;
}

export function WelcomeCard({
  language,
  composerProps,
  onSelectPrompt,
}: WelcomeCardProps) {
  const copy = UI_COPY[language];

  return (
    <section className="max-w-3xl mx-auto py-4 sm:py-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs space-y-6">
        {/* Welcome greeting */}
        <div className="flex items-start gap-4">
          <JanSathiLogo size={44} className="shrink-0 mt-0.5 hidden sm:block" />
          <div className="space-y-1.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F294A] leading-snug">
              {copy.welcomeTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {copy.welcomeBody}
            </p>
          </div>
        </div>

        {/* Single Unified Voice-First Prompt Area at the Top */}
        <div className="space-y-2">
          <Composer {...composerProps} variant="hero" />
          <p className="text-xs text-slate-500 pl-1">
            {composerProps.micSupported ? copy.voiceHeroHint : copy.micUnsupported}
          </p>
        </div>

        {/* Starter questions section placed cleanly below */}
        <div className="pt-5 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-500 mb-3">
            {copy.starterHeading}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {copy.starters.map((starter) => (
              <button
                key={starter.prompt}
                type="button"
                onClick={() => onSelectPrompt(starter.prompt)}
                className="group text-left p-3.5 rounded-xl bg-slate-50/80 border border-slate-200 hover:bg-blue-50/60 hover:border-[#1E3A8A]/35 transition-colors flex flex-col justify-between gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs font-medium text-[#1E3A8A]">
                    {starter.category}
                  </span>
                  <ArrowUpRight
                    className="w-4 h-4 text-slate-400 group-hover:text-[#1E3A8A] transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <span className="text-sm font-medium text-slate-800 leading-snug">
                  {starter.prompt}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
