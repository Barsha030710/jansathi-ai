# JanSathi AI (जनसाथी AI)

**Tagline:** Your AI Guide to Government Schemes

JanSathi AI is a bilingual (Hindi & Indian English) voice-first AI civic assistant built to help Indian citizens discover and understand central and state government schemes — including **student scholarships** and **farmer welfare schemes** such as PM-KISAN.

## Key Features

- **Natural Hindi & Indian English**: Conversational, friendly, jargon-free guidance in everyday Hindi (`हिंदी`) and Indian English, with automatic language detection and instant switching.
- **Real Gemini AI Integration (Server-Side)**: Powered by `@google/genai` (`gemini-4-hydrogen` with SSE streaming via `/api/chat-stream` and `/api/chat`) and curated verified `.gov.in` portal references.
- **Human-Like Neural Voice Mode**: Streams natural Hindi and Indian English speech via `/api/tts-stream` (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`) with selectable **Deep Voice** and **Warm Voice** tones plus seamless browser speech fallback.
- **Hands-Free Voice & `"Hey Saathi"` Wake Activation**: Tap the voice button or say `"Hey Saathi"` / `"हे साथी"` (with microphone permission granted) to activate voice input, auto-send on completion, hear spoken answers immediately, and continue with hands-free follow-ups.
- **Verified Official Portal Links**: Direct clickable links to official portals including [myScheme](https://www.myscheme.gov.in/), [National Scholarship Portal](https://scholarships.gov.in/), and [PM-KISAN](https://pmkisan.gov.in/).
- **GitHub-Ready Source ZIP Download**: Click **Source ZIP** in the header (or visit `/api/export-zip`) to download the complete clean project archive (`jansathi-ai.zip`) with secrets and `node_modules` excluded.

## Project Structure

```text
jansathi-ai/
├── server.ts                  # Express + Vite dev/prod server (port 3000)
├── server/
│   ├── geminiClient.ts        # Server-side @google/genai chat & streaming client
│   ├── ttsClient.ts           # Server-side Gemini neural TTS streaming client
│   ├── verifiedSchemes.ts     # Verified baseline portal & scheme references
│   └── zipExporter.ts         # GitHub-ready project ZIP bundler (/api/export-zip)
├── src/
│   ├── App.tsx                # Single-screen voice-first conversational interface
│   ├── components/            # Header, WelcomeCard, ChatMessageList, Composer, VoiceIcon, MarkdownContent
│   ├── hooks/                 # useSpeechRecognition, useSpeechSynthesis, useWakeWord
│   ├── lib/                   # i18n copy, speech normalization/PCM decoder, wake-word matcher
│   ├── services/              # chatService.ts (/api/health, /api/chat-stream, /api/tts-stream)
│   └── types/                 # Shared TypeScript interfaces
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .env.example
└── .gitignore
```

## Setup & Running Locally

### 1. Prerequisites
- Node.js 20+ (recommended Node 22)
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
Edit `.env`:
```env
GEMINI_API_KEY="your_actual_gemini_api_key"
```
> **Note for AI Studio:** In AI Studio, `GEMINI_API_KEY` is configured via **Settings > Secrets** (never hardcoded in frontend files).

### 4. Run in Development Mode
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 5. Build & Run in Production
```bash
npm run build
npm start
```

## Uploading to GitHub (`jansathi-ai`)

1. Click **Source ZIP** in the app header (or download directly from `/api/export-zip`) and extract `jansathi-ai.zip`.
2. Create a new empty repository named `jansathi-ai` on GitHub (`https://github.com/new`).
3. Inside the extracted `jansathi-ai` folder, run:
```bash
git init
git add .
git commit -m "Initial commit: JanSathi AI working prototype"
git branch -M main
git remote add origin https://github.com/<your-username>/jansathi-ai.git
git push -u origin main
```
`.gitignore` automatically excludes `.env*` secrets, `node_modules/`, `dist/`, and `.zip` files.

## Privacy & Guidance Scope

JanSathi AI provides AI-powered public scheme guidance. Citizens should never share Aadhaar numbers, bank account numbers, passwords, or OTPs, and should confirm final eligibility, benefit amounts, and deadlines directly on official `.gov.in` portals before applying.
