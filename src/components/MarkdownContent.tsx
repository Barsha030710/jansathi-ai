import { ExternalLink } from 'lucide-react';
import React from 'react';

interface MarkdownContentProps {
  content: string;
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Parses inline markdown tokens (**bold**, `code`, [label](url), and bare https:// URLs)
 * using pure React elements without dangerouslySetInnerHTML.
 */
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s)<>]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-semibold text-[#0F294A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyCounter++}`}
          className="px-1.5 py-0.5 text-[0.875em] bg-slate-100 text-slate-800 rounded font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={`l-${keyCounter++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] underline decoration-[#1D4ED8]/40 underline-offset-2 hover:text-[#1E3A8A] hover:decoration-[#1E3A8A] break-words"
          >
            <span>{linkMatch[1]}</span>
            <ExternalLink className="w-3.5 h-3.5 inline shrink-0" aria-hidden="true" />
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (/^https?:\/\//.test(token)) {
      // Trim trailing punctuation like period or comma from bare URLs
      const cleanedUrl = token.replace(/[.,;!?]+$/, '');
      const trailingPunct = token.slice(cleanedUrl.length);
      if (isSafeUrl(cleanedUrl)) {
        nodes.push(
          <React.Fragment key={`u-${keyCounter++}`}>
            <a
              href={cleanedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] underline decoration-[#1D4ED8]/40 underline-offset-2 hover:text-[#1E3A8A] hover:decoration-[#1E3A8A] break-all"
            >
              <span>{cleanedUrl}</span>
              <ExternalLink className="w-3.5 h-3.5 inline shrink-0" aria-hidden="true" />
            </a>
            {trailingPunct}
          </React.Fragment>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      elements.push(
        <h3
          key={`h-${blockKey++}`}
          className="font-display text-base font-semibold text-[#0F294A] mt-4 first:mt-0 mb-1.5"
        >
          {renderInline(headingMatch[2])}
        </h3>
      );
      i++;
      continue;
    }

    // Bullet list (- or *)
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc pl-5 space-y-1.5 my-2 text-slate-800 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol
          key={`ol-${blockKey++}`}
          className="list-decimal pl-5 space-y-1.5 my-2 text-slate-800 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group contiguous non-empty, non-list, non-heading lines)
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    elements.push(
      <p key={`p-${blockKey++}`} className="text-slate-800 leading-relaxed my-2 first:mt-0 last:mb-0">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="text-[15px] sm:text-base space-y-1">{elements}</div>;
}
