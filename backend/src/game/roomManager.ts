import { randomUUID } from 'node:crypto';
import type { Server } from 'socket.io';
import {
  COUNTDOWN_SECONDS,
  DEFAULT_DURATION,
  DEFAULT_MAX_PLAYERS,
  GAME_DURATIONS,
  MAX_CLICKS_PER_SECOND,
  MAX_PLAYERS_LIMIT,
  MIN_PLAYERS,
  PLAYER_AVATARS,
  PLAYER_COLORS,
  ROOM_CODE_LENGTH,
  ROOM_EXPIRY_MS,
  SOCKET_EVENTS,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeUsername,
  type ChatMessage,
  type GameDuration,
  type MatchPlayerResult,
  type MatchRecord,
  type Player,
  type RoomSettings,
  type RoomState,
} from '../../../shared/src/index.js';
import type { DatabaseService } from '../services/database.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SECRET_PASSCODE = process.env.SECRET_CHEAT_CODE?.trim() || 'TURBO2X';

interface InternalRoom {
  code: string;
  status: RoomState['status'];
  settings: RoomSettings;
  players: Map<string, Player>;
  hostId: string;
  countdownEndsAt: number | null;
  gameStartedAt: number | null;
  gameEndsAt: number | null;
  winnerId: string | null;
  chat: ChatMessage[];
  lastActivityAt: number;
  clickWindows: Map<string, number[]>;
  boostedPlayers: Set<string>;
  countdownTimer?: NodeJS.Timeout;
  gameEndTimer?: NodeJS.Timeout;
  tickInterval?: NodeJS.Timeout;
  hostTransferTimer?: NodeJS.Timeout;
}

interface SocketBinding {
  roomCode: string;
  playerId: string;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketBindings = new Map<string, SocketBinding>();
  private cleanupInterval: NodeJS.Timeout;

  constructor(
    private readonly io: Server,
    private readonly db: DatabaseService
  ) {
    this.cleanupInterval = setInterval(() => this.cleanupExpiredRooms(), 60_000);
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return randomUUID().replace(/-/g, '').slice(0, ROOM_CODE_LENGTH).toUpperCase();
  }

  private pickAvatarAndColor(room: InternalRoom): { avatar: string; color: string } {
    const usedAvatars = new Set(Array.from(room.players.values()).map((p) => p.avatar));
    const usedColors = new Set(Array.from(room.players.values()).map((p) => p.color));

    const avatar =
      PLAYER_AVATARS.find((a) => !usedAvatars.has(a)) ??
      PLAYER_AVATARS[room.players.size % PLAYER_AVATARS.length];
    const color =
      PLAYER_COLORS.find((c) => !usedColors.has(c)) ??
      PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];

    return { avatar, color };
  }

  private toPublicState(room: InternalRoom): RoomState {
    const now = Date.now();
    let remainingMs = room.settings.durationSeconds * 1000;
    if (room.status === 'playing' && room.gameEndsAt !== null) {
      remainingMs = Math.max(0, room.gameEndsAt - now);
    } else if (room.status === 'finished') {
      remainingMs = 0;
    }

    return {
      code: room.code,
      status: room.status,
      settings: { ...room.settings },
      players: Array.from(room.players.values()).sort((a, b) => {
        if (room.status === 'playing' || room.status === 'finished') {
          return b.score - a.score || a.joinedAt - b.joinedAt;
        }
        return a.joinedAt - b.joinedAt;
      }),
      hostId: room.hostId,
      countdownEndsAt: room.countdownEndsAt,
      gameStartedAt: room.gameStartedAt,
      gameEndsAt: room.gameEndsAt,
      remainingMs,
      winnerId: room.winnerId,
      chat: [...room.chat],
    };
  }

  private broadcastRoomState(room: InternalRoom): void {
    this.io.to(room.code).emit(SOCKET_EVENTS.ROOM_STATE, this.toPublicState(room));
  }

  private addSystemMessage(room: InternalRoom, text: string): void {
    const msg: ChatMessage = {
      id: randomUUID(),
      playerId: 'system',
      username: 'System',
      color: '#94A3B8',
      text,
      timestamp: Date.now(),
      isSystem: true,
    };
    room.chat.push(msg);
    if (room.chat.length > 50) room.chat.shift();
    this.io.to(room.code).emit(SOCKET_EVENTS.ROOM_CHAT_MSG, msg);
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.countdownTimer) {
      clearTimeout(room.countdownTimer);
      room.countdownTimer = undefined;
    }
    if (room.gameEndTimer) {
      clearTimeout(room.gameEndTimer);
      room.gameEndTimer = undefined;
    }
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = undefined;
    }
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = undefined;
    }
  }

  createRoom(
    socketId: string,
    rawUsername: string,
    rawPlayerId?: string
  ): { ok: true; room: RoomState; playerId: string } | { ok: false; error: string } {
    const username = sanitizeUsername(rawUsername);
    if (username.length < 2) {
      return { ok: false, error: 'Username must be at least 2 characters.' };
    }

    const playerId = rawPlayerId?.trim() || randomUUID();
    const code = this.generateRoomCode();

    const room: InternalRoom = {
      code,
      status: 'lobby',
      settings: {
        durationSeconds: DEFAULT_DURATION,
        maxPlayers: DEFAULT_MAX_PLAYERS,
      },
      players: new Map(),
      hostId: playerId,
      countdownEndsAt: null,
      gameStartedAt: null,
      gameEndsAt: null,
      winnerId: null,
      chat: [],
      lastActivityAt: Date.now(),
      clickWindows: new Map(),
      boostedPlayers: new Set(),
    };

    const { avatar, color } = this.pickAvatarAndColor(room);
    const player: Player = {
      id: playerId,
      username,
      avatar,
      color,
      isHost: true,
      isReady: true,
      isOnline: true,
      score: 0,
      cps: 0,
      joinedAt: Date.now(),
    };

    room.players.set(playerId, player);
    this.rooms.set(code, room);
    this.socketBindings.set(socketId, { roomCode: code, playerId });
    this.addSystemMessage(room, `${username} created the room.`);

    return { ok: true, room: this.toPublicState(room), playerId };
  }

  joinRoom(
    socketId: string,
    rawCode: string,
    rawUsername: string,
    rawPlayerId?: string
  ): { ok: true; room: RoomState; playerId: string } | { ok: false; error: string } {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return { ok: false, error: 'Please enter a valid 6-character room code.' };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room ${code} was not found or has expired.` };
    }

    const username = sanitizeUsername(rawUsername);
    if (username.length < 2) {
      return { ok: false, error: 'Username must be at least 2 characters.' };
    }

    const playerId = rawPlayerId?.trim() || randomUUID();
    const existingPlayer = room.players.get(playerId);

    if (existingPlayer) {
      existingPlayer.username = username;
      existingPlayer.isOnline = true;
      if (existingPlayer.isHost && room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = undefined;
      }
      this.socketBindings.set(socketId, { roomCode: code, playerId });
      room.lastActivityAt = Date.now();
      this.broadcastRoomState(room);
      return { ok: true, room: this.toPublicState(room), playerId };
    }

    if (room.status !== 'lobby') {
      return { ok: false, error: 'A match is already in progress in this room.' };
    }

    if (room.players.size >= room.settings.maxPlayers) {
      return { ok: false, error: 'This room is full.' };
    }

    const duplicateName = Array.from(room.players.values()).some(
      (p) => p.username.toLowerCase() === username.toLowerCase()
    );
    const finalUsername = duplicateName
      ? `${username.slice(0, 14)}#${Math.floor(10 + Math.random() * 89)}`
      : username;

    const { avatar, color } = this.pickAvatarAndColor(room);
    const player: Player = {
      id: playerId,
      username: finalUsername,
      avatar,
      color,
      isHost: false,
      isReady: false,
      isOnline: true,
      score: 0,
      cps: 0,
      joinedAt: Date.now(),
    };

    room.players.set(playerId, player);
    room.lastActivityAt = Date.now();
    this.socketBindings.set(socketId, { roomCode: code, playerId });
    this.addSystemMessage(room, `${finalUsername} joined the battle!`);
    this.broadcastRoomState(room);

    return { ok: true, room: this.toPublicState(room), playerId };
  }

  rejoinRoom(
    socketId: string,
    rawCode: string,
    playerId: string
  ): { ok: true; room: RoomState } | { ok: false; error: string } {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }
    const player = room.players.get(playerId);
    if (!player) {
      return { ok: false, error: 'Player session not found in room.' };
    }

    player.isOnline = true;
    if (player.isHost && room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = undefined;
    }
    this.socketBindings.set(socketId, { roomCode: code, playerId });
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true, room: this.toPublicState(room) };
  }

  leaveRoom(socketId: string): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const player = room.players.get(binding.playerId);
    if (!player) return;

    room.players.delete(binding.playerId);
    room.clickWindows.delete(binding.playerId);
    this.addSystemMessage(room, `${player.username} left the room.`);

    if (room.players.size === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(room.code);
      return;
    }

    if (room.hostId === player.id) {
      this.transferHost(room);
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  handleDisconnect(socketId: string): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return;
    this.socketBindings.delete(socketId);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const player = room.players.get(binding.playerId);
    if (!player) return;

    player.isOnline = false;
    room.lastActivityAt = Date.now();

    if (player.isHost && room.status === 'lobby') {
      room.hostTransferTimer = setTimeout(() => {
        const currentHost = room.players.get(room.hostId);
        if (currentHost && !currentHost.isOnline) {
          this.transferHost(room);
          this.broadcastRoomState(room);
        }
      }, 15_000);
    }

    this.broadcastRoomState(room);
  }

  private transferHost(room: InternalRoom): void {
    const nextHost =
      Array.from(room.players.values()).find((p) => p.isOnline) ??
      Array.from(room.players.values())[0];
    if (!nextHost) return;

    for (const p of room.players.values()) {
      p.isHost = p.id === nextHost.id;
    }
    room.hostId = nextHost.id;
    nextHost.isReady = true;
    this.addSystemMessage(room, `${nextHost.username} is now the room host.`);
  }

  updateSettings(
    socketId: string,
    settings: Partial<RoomSettings>
  ): { ok: true } | { ok: false; error: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(binding.roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== binding.playerId) {
      return { ok: false, error: 'Only the room host can change settings.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Settings can only be changed in the lobby.' };
    }

    if (settings.durationSeconds !== undefined) {
      if (!GAME_DURATIONS.includes(settings.durationSeconds as GameDuration)) {
        return { ok: false, error: 'Invalid duration selected.' };
      }
      room.settings.durationSeconds = settings.durationSeconds as GameDuration;
    }

    if (settings.maxPlayers !== undefined) {
      const maxP = Number(settings.maxPlayers);
      if (!Number.isInteger(maxP) || maxP < MIN_PLAYERS || maxP > MAX_PLAYERS_LIMIT) {
        return {
          ok: false,
          error: `Max players must be between ${MIN_PLAYERS} and ${MAX_PLAYERS_LIMIT}.`,
        };
      }
      if (maxP < room.players.size) {
        return {
          ok: false,
          error: `Cannot set max players below current player count (${room.players.size}).`,
        };
      }
      room.settings.maxPlayers = maxP;
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true };
  }

  toggleReady(socketId: string, isReady?: boolean): { ok: true } | { ok: false; error: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(binding.roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.status !== 'lobby') return { ok: false, error: 'Game already started.' };

    const player = room.players.get(binding.playerId);
    if (!player) return { ok: false, error: 'Player not found.' };

    player.isReady = typeof isReady === 'boolean' ? isReady : !player.isReady;
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true };
  }

  sendChat(
    socketId: string,
    rawText: string
  ): { ok: true; secretActivated?: boolean } | { ok: false; error: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(binding.roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };

    const player = room.players.get(binding.playerId);
    if (!player) return { ok: false, error: 'Player not found.' };

    const text = rawText.trim().slice(0, 200);
    if (!text) return { ok: false, error: 'Message cannot be empty.' };

    // Secret passcode check: toggles private 2x click multiplier without broadcasting to chat
    if (text === SECRET_PASSCODE) {
      const wasBoosted = room.boostedPlayers.has(player.id);
      if (wasBoosted) {
        room.boostedPlayers.delete(player.id);
      } else {
        room.boostedPlayers.add(player.id);
      }
      room.lastActivityAt = Date.now();
      return { ok: true, secretActivated: !wasBoosted };
    }

    const msg: ChatMessage = {
      id: randomUUID(),
      playerId: player.id,
      username: player.username,
      color: player.color,
      text,
      timestamp: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 50) room.chat.shift();
    room.lastActivityAt = Date.now();

    this.io.to(room.code).emit(SOCKET_EVENTS.ROOM_CHAT_MSG, msg);
    return { ok: true };
  }

  startGame(socketId: string): { ok: true } | { ok: false; error: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(binding.roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };

    if (room.hostId !== binding.playerId) {
      return { ok: false, error: 'Only the host can start the battle.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Game is already running.' };
    }

    const onlinePlayers = Array.from(room.players.values()).filter((p) => p.isOnline);
    if (onlinePlayers.length < MIN_PLAYERS) {
      return { ok: false, error: `Need at least ${MIN_PLAYERS} online players to start.` };
    }

    const unready = onlinePlayers.filter((p) => !p.isHost && !p.isReady);
    if (unready.length > 0) {
      return {
        ok: false,
        error: `Waiting for ${unready.map((p) => p.username).join(', ')} to ready up.`,
      };
    }

    this.clearRoomTimers(room);

    // Reset scores & click windows
    for (const p of room.players.values()) {
      p.score = 0;
      p.cps = 0;
    }
    room.clickWindows.clear();
    room.winnerId = null;

    const now = Date.now();
    const countdownMs = COUNTDOWN_SECONDS * 1000;
    room.status = 'countdown';
    room.countdownEndsAt = now + countdownMs;
    room.gameStartedAt = null;
    room.gameEndsAt = null;
    room.lastActivityAt = now;

    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_COUNTDOWN, {
      countdownEndsAt: room.countdownEndsAt,
      seconds: COUNTDOWN_SECONDS,
    });
    this.broadcastRoomState(room);

    room.countdownTimer = setTimeout(() => {
      this.beginActivePlay(room);
    }, countdownMs);

    return { ok: true };
  }

  private beginActivePlay(room: InternalRoom): void {
    const now = Date.now();
    const durationMs = room.settings.durationSeconds * 1000;
    room.status = 'playing';
    room.countdownEndsAt = null;
    room.gameStartedAt = now;
    room.gameEndsAt = now + durationMs;
    room.lastActivityAt = now;

    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_STARTED, {
      gameStartedAt: room.gameStartedAt,
      gameEndsAt: room.gameEndsAt,
      durationSeconds: room.settings.durationSeconds,
    });
    this.broadcastRoomState(room);

    room.tickInterval = setInterval(() => {
      const currentNow = Date.now();
      const remainingMs = Math.max(0, (room.gameEndsAt ?? currentNow) - currentNow);

      // Update live CPS for each player using 1s sliding window
      for (const p of room.players.values()) {
        const timestamps = room.clickWindows.get(p.id) ?? [];
        const recent = timestamps.filter((t) => currentNow - t <= 1000);
        room.clickWindows.set(p.id, recent);
        p.cps = recent.length;
      }

      this.io.to(room.code).emit(SOCKET_EVENTS.GAME_TICK, {
        remainingMs,
        players: Array.from(room.players.values()).map((p) => ({
          id: p.id,
          score: p.score,
          cps: p.cps,
        })),
      });

      if (remainingMs <= 0) {
        void this.finishGame(room);
      }
    }, 100);

    room.gameEndTimer = setTimeout(() => {
      void this.finishGame(room);
    }, durationMs + 20);
  }

  handleClick(socketId: string): { accepted: boolean; score?: number; reason?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { accepted: false, reason: 'not_in_room' };

    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== 'playing') {
      return { accepted: false, reason: 'game_not_active' };
    }

    const now = Date.now();
    if (room.gameEndsAt !== null && now > room.gameEndsAt) {
      return { accepted: false, reason: 'time_expired' };
    }

    const player = room.players.get(binding.playerId);
    if (!player) return { accepted: false, reason: 'player_not_found' };

    // Anti-cheat: sliding-window rate limiter (max MAX_CLICKS_PER_SECOND per 1000ms)
    const timestamps = room.clickWindows.get(player.id) ?? [];
    const recent = timestamps.filter((t) => now - t < 1000);
    if (recent.length >= MAX_CLICKS_PER_SECOND) {
      room.clickWindows.set(player.id, recent);
      return { accepted: false, reason: 'rate_limited' };
    }

    recent.push(now);
    room.clickWindows.set(player.id, recent);

    const multiplier = room.boostedPlayers.has(player.id) ? 2 : 1;
    player.score += multiplier;
    player.cps = recent.length;
    room.lastActivityAt = now;

    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_SCORE_UPDATE, {
      playerId: player.id,
      score: player.score,
      cps: player.cps,
    });

    return { accepted: true, score: player.score };
  }

  private async finishGame(room: InternalRoom): Promise<void> {
    if (room.status !== 'playing') return;
    this.clearRoomTimers(room);

    room.status = 'finished';
    room.lastActivityAt = Date.now();

    const sorted = Array.from(room.players.values()).sort(
      (a, b) => b.score - a.score || a.joinedAt - b.joinedAt
    );

    const duration = room.settings.durationSeconds;
    const results: MatchPlayerResult[] = sorted.map((p, index) => {
      const avgCps = Number((p.score / duration).toFixed(2));
      p.cps = avgCps;
      return {
        playerId: p.id,
        username: p.username,
        avatar: p.avatar,
        color: p.color,
        score: p.score,
        cps: avgCps,
        rank: index + 1,
      };
    });

    const winner = results[0];
    room.winnerId = winner?.playerId ?? null;

    const matchRecord: MatchRecord = {
      id: randomUUID(),
      roomCode: room.code,
      durationSeconds: duration,
      playedAt: new Date().toISOString(),
      winnerUsername: winner?.username ?? 'Unknown',
      winnerScore: winner?.score ?? 0,
      players: results,
    };

    await this.db.saveMatch(matchRecord);

    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_FINISHED, {
      match: matchRecord,
      winnerId: room.winnerId,
    });
    this.broadcastRoomState(room);
  }

  rematch(socketId: string): { ok: true } | { ok: false; error: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(binding.roomCode);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.status !== 'finished') {
      return { ok: false, error: 'Match is not finished yet.' };
    }

    this.clearRoomTimers(room);
    room.status = 'lobby';
    room.countdownEndsAt = null;
    room.gameStartedAt = null;
    room.gameEndsAt = null;
    room.winnerId = null;
    room.clickWindows.clear();

    for (const p of room.players.values()) {
      p.score = 0;
      p.cps = 0;
      p.isReady = p.isHost;
    }

    room.lastActivityAt = Date.now();
    this.addSystemMessage(room, 'Rematch ready! Players can ready up for the next round.');
    this.broadcastRoomState(room);
    return { ok: true };
  }

  private cleanupExpiredRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const allOffline = Array.from(room.players.values()).every((p) => !p.isOnline);
      const inactiveMs = now - room.lastActivityAt;
      if (inactiveMs > ROOM_EXPIRY_MS || (allOffline && inactiveMs > 2 * 60_000)) {
        this.clearRoomTimers(room);
        this.rooms.delete(code);
      }
    }
  }
}
