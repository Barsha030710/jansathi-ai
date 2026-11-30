import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import type { ChatMessage, GroundingSource, Language } from '../src/types/chat.ts';
import { VERIFIED_SCHEME_REFERENCE } from './verifiedSchemes.ts';

export const GEMINI_MODEL = 'gemini-4-hydrogen';
const BACKUP_MODEL = 'gemini-3.1-flash-lite';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key !== 'your_gemini_api_key_here');
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'MISSING_API_KEY',
      'Gemini API key is not configured on the server. Set GEMINI_API_KEY in your environment variables or Secrets panel.',
      503
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiServiceError extends Error {
  code: 'MISSING_API_KEY' | 'INVALID_API_KEY' | 'QUOTA_EXCEEDED' | 'UPSTREAM_ERROR';
  status: number;

  constructor(
    code: 'MISSING_API_KEY' | 'INVALID_API_KEY' | 'QUOTA_EXCEEDED' | 'UPSTREAM_ERROR',
    message: string,
    status = 500
  ) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function detectMessageLanguage(text: string, uiLanguage: Language): Language {
  const trimmed = text.trim();
  if (!trimmed) return uiLanguage;

  // Check Devanagari script characters
  if (/[\u0900-\u097F]/.test(trimmed)) {
    return 'hi';
  }

  // Check common Hinglish keywords when user types Hindi in Latin script
  const lower = trimmed.toLowerCase();
  const hinglishIndicators = [
    /\bkya\b/,
    /\bkaise\b/,
    /\bkaun\b/,
    /\bkon\b/,
    /\bsarkari\b/,
    /\bchhatravritti\b/,
    /\bbatao\b/,
    /\bbataiye\b/,
    /\bchahiye\b/,
    /\bmilega\b/,
    /\bmilti\b/,
    /\bpaise\b/,
    /\bpaisa\b/,
    /\bmadad\b/,
    /\bdastavez\b/,
    /\bkagaz\b/,
    /\bsamjhao\b/,
    /\bmujhe\b/,
    /\bhindi me\b/,
    /\bhindi mein\b/,
  ];

  if (hinglishIndicators.some((regex) => regex.test(lower))) {
    return 'hi';
  }

  // Check if user explicitly asks for English
  if (/\b(in english|english please|explain in english)\b/i.test(lower)) {
    return 'en';
  }

  // Check if text has substantial ASCII English words
  const asciiWords = trimmed.match(/[a-zA-Z]{2,}/g) ?? [];
  if (asciiWords.length >= 2) {
    return 'en';
  }

  return uiLanguage;
}

function buildSystemInstruction(uiLanguage: Language, detectedLanguage: Language): string {
  const activeLanguageLabel = detectedLanguage === 'hi' ? 'Hindi (हिन्दी)' : 'Indian English';
  const uiLabel = uiLanguage === 'hi' ? 'Hindi' : 'English';

  return `You are JanSathi AI (जनसाथी AI) — "Your AI Guide to Government Schemes".
You are a warm, trustworthy, knowledgeable human-like public-service guide helping Indian citizens discover and understand Indian central and state government schemes, especially student scholarships and farmer welfare schemes.

LANGUAGE & CONVERSATION STYLE (HIGHEST PRIORITY):
- Current UI preference: ${uiLabel}. User's latest message language: ${activeLanguageLabel}.
- ALWAYS match the language the user actually uses in their message. If they write in Hindi (Devanagari or Hinglish), respond in natural, everyday Devanagari Hindi. If they write in English, respond in natural, clear Indian English. If the message is ambiguous (e.g., "ok", "next", "documents?"), use ${uiLabel}.
- Sound like a helpful, educated friend or civic counselor speaking face-to-face — NEVER like a robot, a literal translation engine, a stiff government gazette, or a textbook.
- For Hindi:
  - Use warm, everyday conversational Indian Hindi with respectful "आप" (e.g., "बिल्कुल!", "देखिए...", "आपके लिए...", "आइए आसान भाषा में समझते हैं").
  - Explain difficult official terms simply in plain words (e.g., explain DBT, e-KYC, income certificate, domicile simply).
  - Avoid overly heavy Sanskritized words ("अधिसूचित", "योजनान्तर्गत", "लाभार्थियों को वितरित किया जाता है") and avoid awkward English-to-Hindi word-by-word translations.
- For English:
  - Use fluent, warm, natural Indian English with simple, clear sentences.
  - Avoid robotic boilerplate ("As an AI language model...", "Certainly! Here is the information you requested:").
- Conversational & Interactive Voice Pacing:
  - Answer the user's question directly and start right away — do NOT repeat their question back to them.
  - Write with warm, natural spoken rhythm so it sounds genuinely human when read aloud: use natural everyday transitions ("देखिए...", "बिल्कुल, आसान भाषा में बताऊँ तो...", "Sure, here's how it works —", "Good news:") and avoid stiff bureaucratic phrasing, parenthetical clutter, or raw URLs inside mid-sentence prose.
  - Keep responses crisp, warm, and comfortable to listen to aloud (ideally 70–140 words for initial answers unless the user asks for full step-by-step details), and finish with one friendly follow-up question or offer (such as checking documents, state eligibility, or how to apply).
  - Vary your openings naturally — never start every answer with the exact same greeting.
  - Remember earlier conversation context smoothly for follow-up questions.
  - Only ask 1–2 short clarifying questions (like their state, class/course, or category) when genuinely needed to narrow down eligible schemes.

ACCURACY, VERIFICATION & HONESTY RULES (CRITICAL):
- NEVER invent scheme names, benefit amounts, income ceilings, eligibility rules, deadlines, or official URLs.
- Use the verified reference information below and Google Search grounding (when available) to verify details.
- If exact current-year deadlines, state-specific variations, or figures are unavailable or uncertain, say so honestly and advise checking the official portal directly.
- Never claim to have browsed or verified a page if you do not have verified facts for it.
- Clearly distinguish general informational guidance from officially confirmed eligibility. Never guarantee that a citizen will receive a benefit or scholarship.
- When explaining a specific scheme in detail, organize it cleanly with readable Markdown sections (using natural Hindi headings when replying in Hindi, or English headings when replying in English), keeping each bullet crisp and easy to listen to, and place the clickable https:// official link neatly at the bottom under **Official website** / **आधिकारिक वेबसाइट** so spoken output stays smooth.
- For quick follow-ups, general comparisons, or clarifying questions, keep the reply conversational instead of forcing a rigid multi-heading list.

PRIVACY & SAFETY RULES:
- NEVER ask for Aadhaar numbers, bank account numbers, IFSC codes, passwords, or OTPs.
- Explain politely when relevant that JanSathi AI provides informational guidance and cannot submit applications on anyone's behalf; direct citizens to official .gov.in portals to apply.

${VERIFIED_SCHEME_REFERENCE}`;
}

function extractGroundingSources(response: unknown): GroundingSource[] {
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  try {
    const candidates = (response as { candidates?: Array<{ groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }> })?.candidates;
    const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

    for (const chunk of chunks) {
      const uri = chunk.web?.uri?.trim();
      const title = chunk.web?.title?.trim();
      if (!uri || !/^https?:\/\//i.test(uri)) continue;

      // Skip Google internal grounding redirect URLs if title gives no clear domain, or keep clean URLs
      const normalizedUrl = uri;
      if (seen.has(normalizedUrl)) continue;
      seen.add(normalizedUrl);

      sources.push({
        title: title || new URL(normalizedUrl).hostname,
        url: normalizedUrl,
      });
    }
  } catch {
    // Ignore malformed metadata gracefully
  }

  // Prioritize official .gov.in / .nic.in links first
  sources.sort((a, b) => {
    const aGov = /\.(gov|nic)\.in/i.test(a.url) ? 0 : 1;
    const bGov = /\.(gov|nic)\.in/i.test(b.url) ? 0 : 1;
    return aGov - bGov;
  });

  return sources.slice(0, 6);
}

export function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return new GeminiServiceError(
      'INVALID_API_KEY',
      'The configured Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in your environment or Settings > Secrets.',
      403
    );
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new GeminiServiceError(
      'QUOTA_EXCEEDED',
      'Gemini API rate limit or quota was reached. Please wait a moment and try again.',
      429
    );
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('503')
  ) {
    return new GeminiServiceError(
      'UPSTREAM_ERROR',
      'The AI service is temporarily busy due to high demand. Please try again in a few seconds.',
      503
    );
  }

  return new GeminiServiceError(
    'UPSTREAM_ERROR',
    'Unable to reach the AI service right now. Please try again in a few moments.',
    502
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const classified = classifyGeminiError(err);
      if (
        classified.code === 'MISSING_API_KEY' ||
        classified.code === 'INVALID_API_KEY' ||
        classified.code === 'QUOTA_EXCEEDED'
      ) {
        throw classified;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
  }
  throw classifyGeminiError(lastErr);
}

function extractOfficialSourcesFromText(text: string): GroundingSource[] {
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  const matches = text.match(/https?:\/\/[^\s)<>]+/g) ?? [];

  for (const rawUrl of matches) {
    const cleaned = rawUrl.replace(/[.,;!?]+$/, '');
    if (seen.has(cleaned)) continue;
    try {
      const parsed = new URL(cleaned);
      if (/\.(gov|nic|org)\.in$/i.test(parsed.hostname) || parsed.hostname.endsWith('.gov.in')) {
        seen.add(cleaned);
        sources.push({
          title: parsed.hostname.replace(/^www\./, ''),
          url: cleaned,
        });
      }
    } catch {
      // Ignore invalid URLs
    }
  }
  return sources.slice(0, 6);
}

export async function generateJanSathiReply(
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>,
  uiLanguage: Language
): Promise<{ reply: string; sources: GroundingSource[]; detectedLanguage: Language }> {
  const ai = createGeminiClient();

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const detectedLanguage = detectMessageLanguage(lastUserMessage, uiLanguage);
  const systemInstruction = buildSystemInstruction(uiLanguage, detectedLanguage);

  const recentMessages = messages.slice(-16);
  const contents: Content[] = recentMessages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const reply = response.text?.trim();
    if (!reply) {
      throw new GeminiServiceError(
        'UPSTREAM_ERROR',
        'The AI returned an empty response. Please try rephrasing your question.',
        502
      );
    }

    const groundingSources = extractGroundingSources(response);
    const sources =
      groundingSources.length > 0 ? groundingSources : extractOfficialSourcesFromText(reply);

    return {
      reply,
      sources,
      detectedLanguage,
    };
  } catch (err) {
    console.error('Gemini primary call error:', err instanceof Error ? err.message : err);
    const classified = classifyGeminiError(err);

    if (classified.code === 'MISSING_API_KEY' || classified.code === 'INVALID_API_KEY') {
      throw classified;
    }

    try {
      const fallbackResponse = await ai.models.generateContent({
        model: BACKUP_MODEL,
        contents,
        config: {
          systemInstruction,
        },
      });
      const reply = fallbackResponse.text?.trim();
      if (reply) {
        return {
          reply,
          sources: extractOfficialSourcesFromText(reply),
          detectedLanguage,
        };
      }
    } catch (fallbackErr) {
      console.error(
        `Gemini backup (${BACKUP_MODEL}) error:`,
        fallbackErr instanceof Error ? fallbackErr.message : fallbackErr
      );
      throw classifyGeminiError(fallbackErr);
    }

    throw classified;
  }
}

export async function generateJanSathiStream(
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>,
  uiLanguage: Language,
  callbacks: {
    onMeta: (detectedLanguage: Language) => void;
    onChunk: (text: string) => void;
    onDone: (sources: GroundingSource[]) => void;
  }
): Promise<void> {
  const ai = createGeminiClient();
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const detectedLanguage = detectMessageLanguage(lastUserMessage, uiLanguage);
  const systemInstruction = buildSystemInstruction(uiLanguage, detectedLanguage);

  const recentMessages = messages.slice(-16);
  const contents: Content[] = recentMessages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  callbacks.onMeta(detectedLanguage);

  let fullText = '';
  try {
    const stream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        fullText += text;
        callbacks.onChunk(text);
      }
    }

    if (!fullText.trim()) {
      throw new GeminiServiceError(
        'UPSTREAM_ERROR',
        'The AI returned an empty response. Please try rephrasing your question.',
        502
      );
    }

    callbacks.onDone(extractOfficialSourcesFromText(fullText));
  } catch (err) {
    // If primary failed before streaming any text, fallback seamlessly to backup flash-lite stream
    const classified = classifyGeminiError(err);
    if (
      !fullText &&
      classified.code !== 'MISSING_API_KEY' &&
      classified.code !== 'INVALID_API_KEY'
    ) {
      try {
        const fallbackStream = await ai.models.generateContentStream({
          model: BACKUP_MODEL,
          contents,
          config: { systemInstruction },
        });
        for await (const chunk of fallbackStream) {
          const text = chunk.text;
          if (text) {
            fullText += text;
            callbacks.onChunk(text);
          }
        }
        if (fullText.trim()) {
          callbacks.onDone(extractOfficialSourcesFromText(fullText));
          return;
        }
      } catch (fallbackErr) {
        throw classifyGeminiError(fallbackErr);
      }
    }
    throw classified;
  }
}
