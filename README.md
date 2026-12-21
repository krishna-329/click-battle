# ⚡ CLICK BATTLE — Real-Time Multiplayer Arcade

A modern, responsive, real-time multiplayer button-clicking competition built with **React + Vite**, **Tailwind CSS**, **Framer Motion**, **Node.js + Express**, and **Socket.IO**, with optional **Supabase** cloud persistence (and automatic local JSON fallback).

---

## ✨ Features

- **Private Multiplayer Rooms**: Create a room with a unique 6-character code or shareable `?room=CODE` invite link.
- **Configurable Match Settings**: Host can choose **10s, 15s, 30s, or 60s** duration and **2–10 max players**.
- **Synchronized 3-2-1-GO Countdown**: Server-authoritative countdown and match timer so all players start and finish together.
- **Live Arcade Arena**: Giant mobile-friendly tap button, floating `+1` sparks, real-time CPS meter, live racing leaderboard, Web Audio arcade SFX (with mute toggle), and haptic vibration on supported devices.
- **Anti-Cheat & Fair Play**:
  - Server-authoritative timer and score tracking (clients never submit scores).
  - Sliding-window click rate limiter (`25 CPS` ceiling) to block automated click spam.
  - Room membership validation and seamless reconnection without losing scores.
- **Pre-Game Lobby Chat & Ready System**: Ready/Not Ready states, online/offline indicators, avatars, and random display colors.
- **Results & Victory Podium**: Confetti celebration, 1st/2nd/3rd podium, full leaderboard, personal best tracking, **Share Results**, and **Play Again** rematch flow.

---

## 📁 Project Structure

```text
Clicker/
├── shared/
│   └── src/index.ts         # Shared types, constants, socket events & validators
├── backend/
│   ├── src/
│   │   ├── game/roomManager.ts
│   │   ├── services/database.ts
│   │   ├── sockets/registerSocketHandlers.ts
│   │   └── index.ts
│   ├── supabase/schema.sql  # Optional Supabase tables
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # LandingPage, LobbyRoom, CountdownOverlay, GameArena, ResultsScreen
│   │   ├── services/        # Socket.IO client & REST API helpers
│   │   ├── utils/           # Web Audio SFX & localStorage persistence
│   │   └── App.tsx
│   └── .env.example
└── package.json
```

---

## 🚀 Local Setup

### Prerequisites
- **Node.js 20+** (tested on Node 26)
- **npm 10+**

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment (Optional)
The app works out-of-the-box locally using `backend/data/db.json` for match history and leaderboards.

If you want to use **Supabase**:
1. Run `backend/supabase/schema.sql` in your Supabase SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

### 3. Run Locally (Development)
Open two terminals:

**Terminal 1 — Backend (`http://localhost:3001`)**
```bash
npm run dev:backend
```

**Terminal 2 — Frontend (`http://localhost:5173`)**
```bash
npm run dev:frontend
```

Open `http://localhost:5173` in two or more browser windows (or devices on the same network) to test real-time multiplayer!

---

## 🌐 Production Deployment

### Backend (Render / Railway / Fly.io)
- **Build command**: `npm --prefix backend install && npm --prefix backend run build`
- **Start command**: `npm --prefix backend run start`
- **Environment variables**:
  - `PORT`: `3001` (or platform-assigned `PORT`)
  - `CORS_ORIGIN`: Your deployed frontend URL (e.g. `https://click-battle.vercel.app`)
  - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (recommended for persistent cloud storage)

### Frontend (Vercel / Netlify)
- **Root directory**: `frontend`
- **Build command**: `npm install && npm run build`
- **Output directory**: `dist`
- **Environment variables**:
  - `VITE_BACKEND_URL`: Your deployed backend URL (e.g. `https://click-battle-api.onrender.com`)
