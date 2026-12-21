-- CLICK BATTLE Supabase Schema
-- Run this in your Supabase SQL Editor if you want cloud persistence.

create table if not exists public.leaderboard (
  username text primary key,
  best_score integer not null default 0,
  best_cps numeric(5, 2) not null default 0,
  total_wins integer not null default 0,
  total_matches integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.match_history (
  id text primary key,
  room_code text not null,
  duration_seconds integer not null,
  played_at timestamptz not null default now(),
  winner_username text not null,
  winner_score integer not null,
  players jsonb not null
);

create index if not exists idx_leaderboard_best_score on public.leaderboard (best_score desc);
create index if not exists idx_match_history_played_at on public.match_history (played_at desc);
