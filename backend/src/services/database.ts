import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LeaderboardEntry, MatchRecord } from '../../../shared/src/index.js';

interface LocalDbSchema {
  leaderboard: Record<string, LeaderboardEntry>;
  matches: MatchRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export class DatabaseService {
  private supabase: SupabaseClient | null = null;
  private localCache: LocalDbSchema = { leaderboard: {}, matches: [] };
  private initialized = false;

  constructor() {
    const url = process.env.SUPABASE_URL?.trim();
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim();

    if (url && key) {
      this.supabase = createClient(url, key, {
        auth: { persistSession: false },
      });
      console.log('[DB] Supabase client initialized');
    } else {
      console.log('[DB] Using local JSON persistence (backend/data/db.json)');
    }
  }

  private async ensureLocalLoaded(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const raw = await fs.readFile(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
      this.localCache = {
        leaderboard: parsed.leaderboard ?? {},
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      };
    } catch {
      this.localCache = { leaderboard: {}, matches: [] };
      await this.flushLocal();
    }
  }

  private async flushLocal(): Promise<void> {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DB_FILE, JSON.stringify(this.localCache, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DB] Failed to write local db.json:', err);
    }
  }

  async saveMatch(record: MatchRecord): Promise<void> {
    if (this.supabase) {
      try {
        await this.supabase.from('match_history').insert({
          id: record.id,
          room_code: record.roomCode,
          duration_seconds: record.durationSeconds,
          played_at: record.playedAt,
          winner_username: record.winnerUsername,
          winner_score: record.winnerScore,
          players: record.players,
        });

        for (const p of record.players) {
          const key = p.username.toLowerCase();
          const { data: existing } = await this.supabase
            .from('leaderboard')
            .select('*')
            .eq('username', key)
            .maybeSingle();

          const isWinner = p.rank === 1;
          const nextBestScore = Math.max(existing?.best_score ?? 0, p.score);
          const nextBestCps = Math.max(Number(existing?.best_cps ?? 0), p.cps);
          const nextWins = (existing?.total_wins ?? 0) + (isWinner ? 1 : 0);
          const nextMatches = (existing?.total_matches ?? 0) + 1;

          await this.supabase.from('leaderboard').upsert({
            username: key,
            best_score: nextBestScore,
            best_cps: nextBestCps,
            total_wins: nextWins,
            total_matches: nextMatches,
            updated_at: new Date().toISOString(),
          });
        }
        return;
      } catch (err) {
        console.error('[DB] Supabase saveMatch error, falling back to local:', err);
      }
    }

    await this.ensureLocalLoaded();
    this.localCache.matches.unshift(record);
    this.localCache.matches = this.localCache.matches.slice(0, 100);

    for (const p of record.players) {
      const key = p.username.toLowerCase();
      const prev = this.localCache.leaderboard[key];
      const isWinner = p.rank === 1;
      this.localCache.leaderboard[key] = {
        username: p.username,
        bestScore: Math.max(prev?.bestScore ?? 0, p.score),
        bestCps: Math.max(prev?.bestCps ?? 0, p.cps),
        totalWins: (prev?.totalWins ?? 0) + (isWinner ? 1 : 0),
        totalMatches: (prev?.totalMatches ?? 0) + 1,
        updatedAt: new Date().toISOString(),
      };
    }

    await this.flushLocal();
  }

  async getLeaderboard(limit = 15): Promise<LeaderboardEntry[]> {
    if (this.supabase) {
      try {
        const { data, error } = await this.supabase
          .from('leaderboard')
          .select('*')
          .order('best_score', { ascending: false })
          .limit(limit);
        if (!error && data) {
          return data.map((row) => ({
            username: row.username,
            bestScore: row.best_score,
            bestCps: Number(row.best_cps),
            totalWins: row.total_wins,
            totalMatches: row.total_matches,
            updatedAt: row.updated_at,
          }));
        }
      } catch (err) {
        console.error('[DB] Supabase getLeaderboard error:', err);
      }
    }

    await this.ensureLocalLoaded();
    return Object.values(this.localCache.leaderboard)
      .sort((a, b) => b.bestScore - a.bestScore || b.totalWins - a.totalWins)
      .slice(0, limit);
  }

  async getMatchHistory(limit = 15): Promise<MatchRecord[]> {
    if (this.supabase) {
      try {
        const { data, error } = await this.supabase
          .from('match_history')
          .select('*')
          .order('played_at', { ascending: false })
          .limit(limit);
        if (!error && data) {
          return data.map((row) => ({
            id: row.id,
            roomCode: row.room_code,
            durationSeconds: row.duration_seconds,
            playedAt: row.played_at,
            winnerUsername: row.winner_username,
            winnerScore: row.winner_score,
            players: row.players,
          }));
        }
      } catch (err) {
        console.error('[DB] Supabase getMatchHistory error:', err);
      }
    }

    await this.ensureLocalLoaded();
    return this.localCache.matches.slice(0, limit);
  }

  async getPlayerBest(username: string): Promise<LeaderboardEntry | null> {
    const key = username.trim().toLowerCase();
    if (!key) return null;

    if (this.supabase) {
      try {
        const { data } = await this.supabase
          .from('leaderboard')
          .select('*')
          .eq('username', key)
          .maybeSingle();
        if (data) {
          return {
            username: data.username,
            bestScore: data.best_score,
            bestCps: Number(data.best_cps),
            totalWins: data.total_wins,
            totalMatches: data.total_matches,
            updatedAt: data.updated_at,
          };
        }
      } catch (err) {
        console.error('[DB] Supabase getPlayerBest error:', err);
      }
    }

    await this.ensureLocalLoaded();
    return this.localCache.leaderboard[key] ?? null;
  }
}
