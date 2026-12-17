# MindMate

**🌐 Live site: https://mindmate-kappa-liart.vercel.app**

MindMate is an AI-powered mental wellness companion designed to provide a safe, judgment-free space for users to express their thoughts, track emotions, and receive supportive guidance.

---

## Why MindMate?

Mental health support is often inaccessible, expensive, or uncomfortable to seek. MindMate addresses this by offering:

* A private space to talk anytime — no account or API key needed to chat
* Emotion-aware, context-aware AI responses (it remembers your name, mood and topics mid-conversation)
* Consistent daily mood check-ins with history, calendar and analytics
* A lightweight and approachable interface

---

## Features

### 💬 AI Chatbot
* Natural, free-text conversations — no predefined questions needed
* **Emotion & sentiment analysis on every message** — primary + secondary emotion (anxiety, sadness, anger, stress, loneliness, self-doubt, happiness…), sentiment and intensity (low/moderate/high), shown privately next to your message
* Context memory: topics (academics, career pressure, family, relationships, sleep, money, health, self-confidence), your name, previous mood, and pending offers (e.g. “yes” after a breathing offer starts the exercise)
* Smart follow-up questions, quick-prompt chips (“I’m feeling low”, “I feel anxious”, “I need someone to talk to”…)
* Mood-to-action recommendations — e.g. anxious → box breathing, lonely → journaling, overwhelmed → breaking tasks into small steps
* End-of-conversation **emotional summary**
* Multiple saved conversations: search, rename, pin, delete, export, organize by date — plus a “Save chat history” off-switch
* Works fully offline: the response engine (`src/lib/chatEngine.ts`) runs in the browser, no LLM API key required

### 📅 Daily Mood Check-ins & 📊 Mood Analytics
* Emoji mood selector, 1–10 intensity scale, multiple emotion tags, personal notes, morning/evening check-ins
* Mood calendar and full check-in history
* Weekly & monthly charts, emotion-distribution pie chart, check-in/positive streaks
* Weekly emotional story, week-over-week comparison, recurring stress patterns, mood↔activity links from your notes

### 🧘 Guided Exercises & Relaxation
* Breathing exercises (box breathing, 4-7-8, guided) with animated timer
* Guided meditation, 5-4-3-2-1 grounding, progressive muscle relaxation
* Gratitude journal, affirmations matched to your emotion, mindful breaks, sleep hygiene tips

### 📓 Personal Journal
* Create/edit/delete entries, date-wise history, search, daily writing prompts
* Private emotion tags and summaries — journal analysis is **consent-gated** (off by default)

### 👤 Profile, Goals & Reminders
* **Google sign-in with Firebase Authentication** and email sign-in with Supabase Auth
* Preferred name, region (prioritizes your local crisis helpline), communication style (gentle/direct/brief)
* Wellness goals, daily check-in / journaling / wellness reminders, light & dark mode

### 🛡️ Safety & Privacy
* Crisis detection (self-harm/suicidal language) responds with **real helplines** — call/text **988** (US/Canada), text **HOME to 741741** (US Crisis Text Line), **14416** (India Tele-MANAS), **116 123** (UK/Ireland Samaritans), **112/911** emergency — as tappable Call/Text buttons
* Local-first data: chats, mood entries and journal live on your device; export (JSON/Markdown) or delete everything anytime from Profile settings
* MindMate never diagnoses and is not a replacement for professional care

---

## Tech Stack

* **Frontend:** React + Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts
* **Chatbot engine:** local, dependency-free TypeScript (`src/lib/chatEngine.ts`) — sentiment/emotion analysis with negation handling, topic extraction, conversation memory
* **Auth:** Firebase Authentication (Google sign-in, project `mindmate-chat-9975`) + Supabase Auth (email/password)
* **Backend ready:** Supabase PostgreSQL migrations (`supabase/migrations/`) + edge function (`supabase/functions/mindmate-backend`)
* **Hosting:** Vercel — production auto-deploys on every push to `main`

---

## Getting Started

### Prerequisites

* Node.js (v18+ recommended)
* npm
* (Optional) a Firebase project with the Google provider enabled, and/or a Supabase project for email auth

### Installation

```bash
git clone https://github.com/meghanasingareddy/MindMate.git
cd MindMate
npm install
cp .env.example .env   # optional — sensible Firebase/Supabase defaults are built in
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173). The chatbot, mood tracker, journal and exercises work immediately — sign-in is optional.

### Environment variables

See [`.env.example`](.env.example). All `VITE_FIREBASE_*` / `VITE_SUPABASE_*` values are public web-config identifiers (not secrets). For Google sign-in to work on your own domain, enable the Google provider in Firebase Console → Authentication → Sign-in method, and add your domain under Authentication → Settings → Authorized domains.

---

## App Screens

Landing page · Dashboard (daily greeting + mood faces + today’s insight + wellness goals) · AI Chat · Mood Check-in · Mood Insights · Journal · Relax & Breathe · Chat History · Profile & Settings

---

## Preview

<img width="1898" height="939" alt="2026-04-21T12-40-07 699Z" src="https://github.com/user-attachments/assets/0676e332-3ccb-4f34-a6ed-c0b6ab381e90" />

**Try it live:** https://mindmate-kappa-liart.vercel.app

---

## Deployment

Hosted on Vercel and connected to this GitHub repository — every push to `main` auto-deploys to production. Manual deploy: `vercel deploy --prod`.

---

## Future Improvements

* Voice-based conversations
* Cross-device sync of mood/journal/chat data (Supabase tables are ready)
* Multilingual chatbot
* Mobile app version

---

## Disclaimer

MindMate is not a replacement for professional mental health care. It is designed for support and guidance only.

In a crisis, please contact a helpline immediately — call/text **988** (US/Canada), **14416** (India), **116 123** (UK/Ireland), or your local emergency number (112/911).

https://github.com/meghanasingareddy/MindMate · https://mindmate-kappa-liart.vercel.app
