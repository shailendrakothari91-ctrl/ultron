# ULTRON // Voice AI Assistant

A futuristic, voice-first AI assistant with an audio-reactive **Orbs HUD**, powered by **Google Gemini**, **ElevenLabs**, and integrated **YouTube**, **Calendar**, **Calls**, **Stocks**, and **Long-Term Memory** modules.

## Features

- **Gemini Brain (`@google/genai`)**: Multi-turn tool-calling agent (`gemini-2.5-flash` / `gemini-2.5-pro`) with local command-router fallback when no API key is configured.
- **ElevenLabs Voice Matrix**: Low-latency streaming TTS (`/api/tts`) routed through Web Audio `AnalyserNode` so the central plasma orb pulses dynamically to Ultron's voice, with automatic browser Web Speech fallback.
- **Futuristic Orbs UI**: Interactive 60fps Canvas visualizer featuring a gyroscopic central Ultron core orb and 7 orbiting capability nodes (`Gemini`, `ElevenLabs`, `YouTube`, `Calendar`, `Calls`, `Stocks`, `Memory`).
- **YouTube**: Voice or text search + embedded YouTube player right in the HUD (works via YouTube Data API v3 or zero-key web search).
- **Calendar**: Persistent SQLite event store, voice scheduling/cancellation, and `.ics` calendar export.
- **Calls**: Contacts directory, call logs, live **Twilio Programmable Voice** outbound calls, and a built-in VoIP call HUD.
- **Stocks**: Live market quotes and 5-day sparklines via Yahoo Finance + persistent watchlist.
- **Memory**: Persistent SQLite memory graph with importance scoring, categories, and automatic context injection into Gemini.

## Quick Start

1. Copy `.env.example` to `.env` (or enter keys directly inside the **Keys & Voice** Settings modal in the UI):
   ```powershell
   copy .env.example .env
   ```
2. Install & start development servers:
   ```powershell
   npm install
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4100`
3. Or build and run as a single production server:
   ```powershell
   npm run build
   npm start
   ```
