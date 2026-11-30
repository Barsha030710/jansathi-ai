import { ExternalLink } from 'lucide-react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../types/chat.ts';

interface FooterDisclaimerProps {
  language: Language;
}

const OFFICIAL_PORTAL_LINKS = [
  { label: 'myScheme', url: 'https://www.myscheme.gov.in/' },
  { label: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
  { label: 'PM-KISAN', url: 'https://pmkisan.gov.in/' },
];

export function FooterDisclaimer({ language }: FooterDisclaimerProps) {
  const copy = UI_COPY[language];

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] sm:text-xs text-slate-500">
      <p className="leading-snug">{copy.disclaimer}</p>
      <div className="flex items-center gap-3 shrink-0 flex-wrap">
        <span className="font-medium text-slate-600">{copy.quickPortalsLabel}:</span>
        {OFFICIAL_PORTAL_LINKS.map((portal) => (
          <a
            key={portal.url}
            href={portal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[#1E3A8A] hover:underline whitespace-nowrap"
          >
            <span>{portal.label}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}
