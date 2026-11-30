import type {
  ChatApiRequest,
  ChatApiResponse,
  ChatErrorResponse,
  GroundingSource,
  HealthStatusResponse,
  Language,
  VoiceTone,
} from '../types/chat.ts';

export class ChatApiClientError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function checkServerHealth(): Promise<HealthStatusResponse> {
  const response = await fetch('/api/health');
  if (!response.ok) {
    throw new Error('Failed to check server configuration.');
  }
  return response.json() as Promise<HealthStatusResponse>;
}

export async function sendChatMessage(
  messages: ChatApiRequest['messages'],
  language: Language
): Promise<ChatApiResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages, language }),
  });

  const data = (await response.json()) as ChatApiResponse | ChatErrorResponse;

  if (!response.ok) {
    const errData = data as ChatErrorResponse;
    throw new ChatApiClientError(
      errData.error || 'UPSTREAM_ERROR',
      errData.message || 'Unable to generate a response right now.',
      response.status
    );
  }

  return data as ChatApiResponse;
}

export async function streamChatMessage(
  messages: ChatApiRequest['messages'],
  language: Language,
  handlers: {
    onMeta?: (detectedLanguage: Language) => void;
    onChunk: (text: string) => void;
    onDone?: (sources: GroundingSource[]) => void;
  }
): Promise<void> {
  const response = await fetch('/api/chat-stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages, language }),
  });

  if (!response.ok) {
    let errData: Partial<ChatErrorResponse> = {};
    try {
      errData = (await response.json()) as ChatErrorResponse;
    } catch {
      // Ignore parse error
    }
    throw new ChatApiClientError(
      errData.error || 'UPSTREAM_ERROR',
      errData.message || 'Unable to generate a response right now.',
      response.status
    );
  }

  if (!response.body) {
    throw new ChatApiClientError('UPSTREAM_ERROR', 'Streaming response unavailable.', 502);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const line = part
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (!line) continue;

      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;

      const event = JSON.parse(jsonStr) as
        | { type: 'meta'; detectedLanguage: Language }
        | { type: 'chunk'; text: string }
        | { type: 'done'; sources: GroundingSource[] }
        | { type: 'error'; code: string; message: string };

      if (event.type === 'meta') {
        handlers.onMeta?.(event.detectedLanguage);
      } else if (event.type === 'chunk') {
        handlers.onChunk(event.text);
      } else if (event.type === 'done') {
        handlers.onDone?.(event.sources ?? []);
      } else if (event.type === 'error') {
        const status =
          event.code === 'MISSING_API_KEY'
            ? 503
            : event.code === 'INVALID_API_KEY'
              ? 403
              : event.code === 'QUOTA_EXCEEDED'
                ? 429
                : 502;
        throw new ChatApiClientError(event.code, event.message, status);
      }
    }
  }
}

export async function streamSpeechAudio(options: {
  text: string;
  language: Language;
  voiceTone: VoiceTone;
  signal?: AbortSignal;
  onAudioChunk: (base64Pcm: string) => void;
}): Promise<{ fallbackReason?: string }> {
  const response = await fetch('/api/tts-stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: options.text,
      language: options.language,
      voiceTone: options.voiceTone,
    }),
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    return { fallbackReason: 'UPSTREAM_ERROR' };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const line = part
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (!line) continue;

      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;

      const event = JSON.parse(jsonStr) as
        | { type: 'audio'; data: string }
        | { type: 'done' }
        | { type: 'fallback'; reason: string }
        | { type: 'error'; code: string; message: string };

      if (event.type === 'audio' && event.data) {
        options.onAudioChunk(event.data);
      } else if (event.type === 'fallback') {
        return { fallbackReason: event.reason || 'QUOTA_EXCEEDED' };
      } else if (event.type === 'error') {
        return { fallbackReason: event.code || 'UPSTREAM_ERROR' };
      }
    }
  }

  return {};
}
