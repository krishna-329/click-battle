import type { LeaderboardEntry, MatchRecord } from '../../../shared/src/index.ts';

const API_BASE = import.meta.env.VITE_BACKEND_URL?.trim() || '';

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch(`${API_BASE}/api/leaderboard`);
    if (!res.ok) return [];
    const data = (await res.json()) as { leaderboard?: LeaderboardEntry[] };
    return data.leaderboard ?? [];
  } catch {
    return [];
  }
}

export async function fetchMatchHistory(): Promise<MatchRecord[]> {
  try {
    const res = await fetch(`${API_BASE}/api/matches`);
    if (!res.ok) return [];
    const data = (await res.json()) as { matches?: MatchRecord[] };
    return data.matches ?? [];
  } catch {
    return [];
  }
}
