import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Flame,
  Gamepad2,
  History,
  Play,
  PlusCircle,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  normalizeRoomCode,
  type LeaderboardEntry,
  type MatchRecord,
} from '../../../shared/src/index.ts';
import { fetchLeaderboard, fetchMatchHistory } from '../services/api';

interface LandingPageProps {
  initialRoomCode?: string;
  defaultUsername: string;
  personalBest: number;
  loading: boolean;
  error: string | null;
  onCreateRoom: (username: string) => Promise<void>;
  onJoinRoom: (code: string, username: string) => Promise<void>;
}

export function LandingPage({
  initialRoomCode = '',
  defaultUsername,
  personalBest,
  loading,
  error,
  onCreateRoom,
  onJoinRoom,
}: LandingPageProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [username, setUsername] = useState(defaultUsername);
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [tab, setTab] = useState<'leaderboard' | 'history'>('leaderboard');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);

  const formRef = useRef<HTMLDivElement>(null);
  const usernameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setMode('join');
      setRoomCode(normalizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  useEffect(() => {
    void fetchLeaderboard().then(setLeaderboard);
    void fetchMatchHistory().then(setMatches);
  }, []);

  const focusForm = (targetMode: 'create' | 'join') => {
    setMode(targetMode);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => usernameInputRef.current?.focus(), 250);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'create') {
      await onCreateRoom(username);
    } else {
      await onJoinRoom(roomCode, username);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero + Action Card */}
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-7"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-3.5 py-1.5 text-xs font-bold tracking-wider text-purple-300 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            Real-Time Multiplayer Clicker
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
            SMASH THE{' '}
            <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
              BUTTON.
            </span>
            <br />
            OWN THE ARENA.
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Challenge up to 10 friends in a high-speed private room. Synchronized countdowns,
            live racing leaderboards, and server-verified clicks—may the fastest fingers win.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => focusForm('create')}
              className="glow-purple inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 px-6 py-3.5 text-base font-extrabold text-white transition hover:scale-[1.02] active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-white" />
              Play Now
            </button>

            <button
              type="button"
              onClick={() => focusForm('create')}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-bold text-white transition hover:border-purple-400/50 hover:bg-white/10"
            >
              <PlusCircle className="h-4 w-4 text-purple-400" />
              Create Room
            </button>

            <button
              type="button"
              onClick={() => focusForm('join')}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-bold text-white transition hover:border-cyan-400/50 hover:bg-white/10"
            >
              <Users className="h-4 w-4 text-cyan-400" />
              Join Room
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-semibold text-slate-400 sm:text-sm">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-purple-400" />
              <span>Zero-Lag Socket.IO</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" />
              <span>10s • 15s • 30s • 60s</span>
            </div>
            {personalBest > 0 && (
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="h-4 w-4" />
                <span>Your Best: {personalBest} clicks</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* Create / Join Card */}
        <motion.div
          ref={formRef}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="glass-card rounded-3xl p-6 sm:p-8 lg:col-span-5"
        >
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-black/40 p-1.5">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'create'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'join'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Join Room
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-300 uppercase">
                Your Nickname
              </label>
              <input
                ref={usernameInputRef}
                type="text"
                maxLength={18}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. TurboTapper"
                className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-base font-semibold text-white placeholder-slate-500 outline-none transition focus:border-purple-400 focus:ring-2 focus:ring-purple-500/25"
              />
            </div>

            {mode === 'join' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold tracking-wider text-slate-300 uppercase">
                  6-Character Room Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                  placeholder="ABC123"
                  className="font-mono-num w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-center text-xl font-extrabold tracking-[0.35em] text-cyan-300 uppercase placeholder-slate-600 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold text-white transition active:scale-[0.98] disabled:opacity-60 ${
                mode === 'create'
                  ? 'glow-purple bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110'
                  : 'glow-cyan bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110'
              }`}
            >
              <span>
                {loading
                  ? 'Connecting...'
                  : mode === 'create'
                    ? 'Create Private Room'
                    : 'Join Battle Room'}
              </span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </motion.div>
      </div>

      {/* How to Play */}
      <section className="mt-16">
        <div className="mb-6 flex items-center gap-2">
          <Gamepad2 className="h-5 w-5 text-cyan-400" />
          <h2 className="text-xl font-extrabold tracking-wide text-white uppercase">
            How to Play
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Create or Join',
              desc: 'Start a private room to get a 6-character code, or enter a friend’s invite link.',
              accent: 'from-purple-500/20 to-purple-500/5 border-purple-500/25',
            },
            {
              step: '02',
              title: 'Pick Time & Ready Up',
              desc: 'Host selects 10s, 15s, 30s, or 60s. Everyone readies up for the 3-2-1-GO countdown.',
              accent: 'from-cyan-500/20 to-cyan-500/5 border-cyan-500/25',
            },
            {
              step: '03',
              title: 'Click Like Crazy',
              desc: 'Tap the arcade button as fast as possible. Highest verified click count wins!',
              accent: 'from-fuchsia-500/20 to-fuchsia-500/5 border-fuchsia-500/25',
            },
          ].map((item) => (
            <div
              key={item.step}
              className={`rounded-2xl border bg-gradient-to-br p-5 ${item.accent}`}
            >
              <span className="font-mono-num text-xs font-extrabold tracking-widest text-slate-400">
                STEP {item.step}
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-white">{item.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Global Leaderboard & Match History */}
      <section className="mt-14">
        <div className="glass-card rounded-3xl p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-400" />
              <h2 className="text-lg font-extrabold tracking-wide text-white uppercase">
                Arena Records
              </h2>
            </div>

            <div className="flex rounded-xl bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setTab('leaderboard')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === 'leaderboard'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                Leaderboard
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === 'history'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                Recent Matches
              </button>
            </div>
          </div>

          {tab === 'leaderboard' ? (
            leaderboard.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">
                No matches recorded yet. Be the first champion on the board!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs font-bold tracking-wider text-slate-400 uppercase">
                      <th className="pb-3 pr-4">Rank</th>
                      <th className="pb-3 pr-4">Player</th>
                      <th className="pb-3 pr-4">Best Score</th>
                      <th className="pb-3 pr-4">Best CPS</th>
                      <th className="pb-3">Wins</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {leaderboard.map((entry, idx) => (
                      <tr key={entry.username} className="text-slate-200">
                        <td className="font-mono-num py-3 pr-4 font-bold text-purple-300">
                          #{idx + 1}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-white">{entry.username}</td>
                        <td className="font-mono-num py-3 pr-4 font-bold text-cyan-300">
                          {entry.bestScore}
                        </td>
                        <td className="font-mono-num py-3 pr-4 text-slate-300">
                          {entry.bestCps.toFixed(1)}/s
                        </td>
                        <td className="font-mono-num py-3 text-amber-300">{entry.totalWins}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : matches.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No recent battles yet. Create a room and invite your friends!
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {matches.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-white/10 bg-black/30 p-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono-num font-bold text-purple-300">
                      ROOM {m.roomCode}
                    </span>
                    <span>{m.durationSeconds}s</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-bold text-white">🏆 {m.winnerUsername}</span>
                    <span className="font-mono-num text-sm font-extrabold text-cyan-300">
                      {m.winnerScore} clicks
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {m.players.length} players competed
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
