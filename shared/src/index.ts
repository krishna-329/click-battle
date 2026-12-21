export const GAME_DURATIONS = [10, 15, 30, 60] as const;
export type GameDuration = (typeof GAME_DURATIONS)[number];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS_LIMIT = 10;
export const DEFAULT_MAX_PLAYERS = 6;
export const DEFAULT_DURATION: GameDuration = 15;
export const COUNTDOWN_SECONDS = 3;
export const MAX_CLICKS_PER_SECOND = 25;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

export const PLAYER_COLORS = [
  '#8B5CF6', // Electric Purple
  '#06B6D4', // Neon Cyan
  '#EC4899', // Hot Pink
  '#3B82F6', // Neon Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#F43F5E', // Rose
  '#6366F1', // Indigo
  '#14B8A6', // Teal
  '#A855F7', // Violet
] as const;

export const PLAYER_AVATARS = [
  '⚡',
  '🔥',
  '🚀',
  '👾',
  '🦊',
  '🐉',
  '💎',
  '🎯',
  '🤖',
  '👑',
] as const;

export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'finished';

export interface Player {
  id: string;
  username: string;
  avatar: string;
  color: string;
  isHost: boolean;
  isReady: boolean;
  isOnline: boolean;
  score: number;
  cps: number;
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  username: string;
  color: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface RoomSettings {
  durationSeconds: GameDuration;
  maxPlayers: number;
}

export interface RoomState {
  code: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: Player[];
  hostId: string;
  countdownEndsAt: number | null;
  gameStartedAt: number | null;
  gameEndsAt: number | null;
  remainingMs: number;
  winnerId: string | null;
  chat: ChatMessage[];
}

export interface MatchPlayerResult {
  playerId: string;
  username: string;
  avatar: string;
  color: string;
  score: number;
  cps: number;
  rank: number;
}

export interface MatchRecord {
  id: string;
  roomCode: string;
  durationSeconds: number;
  playedAt: string;
  winnerUsername: string;
  winnerScore: number;
  players: MatchPlayerResult[];
}

export interface LeaderboardEntry {
  username: string;
  bestScore: number;
  bestCps: number;
  totalWins: number;
  totalMatches: number;
  updatedAt: string;
}

export const SOCKET_EVENTS = {
  // Client -> Server
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_REJOIN: 'room:rejoin',
  ROOM_LEAVE: 'room:leave',
  ROOM_SETTINGS: 'room:settings',
  ROOM_READY: 'room:ready',
  ROOM_CHAT: 'room:chat',
  GAME_START: 'game:start',
  GAME_CLICK: 'game:click',
  GAME_REMATCH: 'game:rematch',

  // Server -> Client
  ROOM_STATE: 'room:state',
  ROOM_CHAT_MSG: 'room:chat_msg',
  GAME_COUNTDOWN: 'game:countdown',
  GAME_STARTED: 'game:started',
  GAME_TICK: 'game:tick',
  GAME_SCORE_UPDATE: 'game:score_update',
  GAME_FINISHED: 'game:finished',
  ERROR_MESSAGE: 'error:message',
} as const;

export function sanitizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 18);
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}
