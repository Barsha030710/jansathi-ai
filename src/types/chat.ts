export type Language = 'en' | 'hi';

export type VoiceTone = 'deep' | 'warm';

export type MessageRole = 'user' | 'assistant';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  sources?: GroundingSource[];
  languageHint?: Language;
}

export interface ChatApiRequest {
  messages: Array<{
    role: MessageRole;
    content: string;
  }>;
  language: Language;
}

export interface ChatApiResponse {
  reply: string;
  sources: GroundingSource[];
  detectedLanguage: Language;
}

export interface HealthStatusResponse {
  configured: boolean;
  model: string;
}

export type ChatErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'QUOTA_EXCEEDED'
  | 'BAD_REQUEST'
  | 'UPSTREAM_ERROR';

export interface ChatErrorResponse {
  error: ChatErrorCode;
  message: string;
}
