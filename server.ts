import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GEMINI_MODEL,
  GeminiServiceError,
  generateJanSathiReply,
  generateJanSathiStream,
  isGeminiConfigured,
} from './server/geminiClient.ts';
import { streamJanSathiSpeech } from './server/ttsClient.ts';
import { buildProjectZipBuffer } from './server/zipExporter.ts';
import type { ChatApiRequest, Language, VoiceTone } from './src/types/chat.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '256kb' }));

  // Health & configuration status endpoint (never returns or exposes secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      configured: isGeminiConfigured(),
      model: GEMINI_MODEL,
    });
  });

  // Main conversational AI endpoint
  app.post('/api/chat', async (req, res) => {
    const body = req.body as Partial<ChatApiRequest> | undefined;

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Please provide at least one message to continue the conversation.',
      });
      return;
    }

    const language: Language = body.language === 'hi' ? 'hi' : 'en';

    const sanitizedMessages = body.messages
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 4000),
      }));

    if (
      sanitizedMessages.length === 0 ||
      sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
    ) {
      res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'The latest message must be a non-empty user question.',
      });
      return;
    }

    try {
      const result = await generateJanSathiReply(sanitizedMessages, language);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
        });
        return;
      }

      console.error('Unexpected /api/chat error:', err);
      res.status(500).json({
        error: 'UPSTREAM_ERROR',
        message: 'Something went wrong while generating an answer. Please try again.',
      });
    }
  });

  // Streaming SSE endpoint for immediate interactive responses
  app.post('/api/chat-stream', async (req, res) => {
    const body = req.body as Partial<ChatApiRequest> | undefined;

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Please provide at least one message to continue the conversation.',
      });
      return;
    }

    const language: Language = body.language === 'hi' ? 'hi' : 'en';
    const sanitizedMessages = body.messages
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 4000),
      }));

    if (
      sanitizedMessages.length === 0 ||
      sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
    ) {
      res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'The latest message must be a non-empty user question.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      await generateJanSathiStream(sanitizedMessages, language, {
        onMeta: (detectedLanguage) => writeEvent({ type: 'meta', detectedLanguage }),
        onChunk: (text) => writeEvent({ type: 'chunk', text }),
        onDone: (sources) => writeEvent({ type: 'done', sources }),
      });
      res.end();
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        writeEvent({ type: 'error', code: err.code, message: err.message });
      } else {
        console.error('Unexpected /api/chat-stream error:', err);
        writeEvent({
          type: 'error',
          code: 'UPSTREAM_ERROR',
          message: 'Something went wrong while generating an answer. Please try again.',
        });
      }
      res.end();
    }
  });

  // Streaming neural TTS endpoint (raw 24kHz mono 16-bit LE PCM chunks over SSE)
  app.post('/api/tts-stream', async (req, res) => {
    const body = req.body as
      | { text?: unknown; language?: unknown; voiceTone?: unknown }
      | undefined;

    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Text is required for speech synthesis.',
      });
      return;
    }

    const text = rawText.slice(0, 1800);
    const language: Language = body?.language === 'hi' ? 'hi' : 'en';
    const voiceTone: VoiceTone = body?.voiceTone === 'warm' ? 'warm' : 'deep';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        abortController.abort();
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      await streamJanSathiSpeech({
        text,
        language,
        voiceTone,
        signal: abortController.signal,
        onAudioChunk: (data) => writeEvent({ type: 'audio', data }),
        onDone: () => writeEvent({ type: 'done' }),
        onFallback: (reason) => writeEvent({ type: 'fallback', reason }),
      });
      if (!res.writableEnded) res.end();
    } catch (err) {
      if (!abortController.signal.aborted) {
        if (err instanceof GeminiServiceError) {
          writeEvent({ type: 'error', code: err.code, message: err.message });
        } else {
          writeEvent({
            type: 'fallback',
            reason: 'UPSTREAM_ERROR',
          });
        }
      }
      if (!res.writableEnded) res.end();
    }
  });

  // Complete downloadable project ZIP archive (excludes node_modules, dist, .git, and .env secrets)
  app.get('/api/export-zip', async (_req, res) => {
    try {
      const zipBuffer = await buildProjectZipBuffer(__dirname);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="jansathi-ai.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      console.error('ZIP export error:', err);
      res.status(500).json({
        error: 'EXPORT_ERROR',
        message: 'Failed to package source code ZIP archive.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JanSathi AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JanSathi AI server:', err);
  process.exit(1);
});
