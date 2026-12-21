import 'dotenv/config';
import http from 'node:http';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { RoomManager } from './game/roomManager.js';
import { DatabaseService } from './services/database.js';
import { registerSocketHandlers } from './sockets/registerSocketHandlers.js';

const PORT = Number(process.env.PORT) || 3001;
const CORS_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = express();
app.use(
  cors({
    origin: CORS_ORIGINS,
    credentials: true,
  })
);
app.use(express.json());

const db = new DatabaseService();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'click-battle-backend', timestamp: new Date().toISOString() });
});

app.get('/api/leaderboard', async (_req, res) => {
  const entries = await db.getLeaderboard(15);
  res.json({ leaderboard: entries });
});

app.get('/api/matches', async (_req, res) => {
  const matches = await db.getMatchHistory(15);
  res.json({ matches });
});

app.get('/api/player/:username', async (req, res) => {
  const stats = await db.getPlayerBest(req.params.username);
  res.json({ stats });
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

const roomManager = new RoomManager(io, db);
registerSocketHandlers(io, roomManager);

httpServer.listen(PORT, () => {
  console.log(`[Server] CLICK BATTLE backend listening on http://localhost:${PORT}`);
});
