import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Check, Crown, Home, RotateCcw, Share2, Sparkles, Trophy } from 'lucide-react';
import type { RoomState } from '../../../shared/src/index.ts';
import { soundFX } from '../utils/sound';

interface ResultsScreenProps {
  room: RoomState;
  playerId: string;
  isNewBest: boolean;
  onPlayAgain: () => Promise<void>;
  onReturnHome: () => void;
}

export function ResultsScreen({
  room,
  playerId,
  isNewBest,
  onPlayAgain,
  onReturnHome,
}: ResultsScreenProps) {
  const [copied, setCopied] = useState(false);

  const sorted = [...room.players].sort(
    (a, b) => b.score - a.score || a.joinedAt - b.joinedAt
  );
  const winner = sorted[0];
  const second = sorted[1];
  const third = sorted[2];
  const me = sorted.find((p) => p.id === playerId);
  const isWinner = winner?.id === playerId;

  useEffect(() => {
    soundFX.playVictory();
    const fire = (particleRatio: number, opts: confetti.Options) => {
      void confetti({
        origin: { y: 0.6 },
        ...opts,
        particleCount: Math.floor(140 * particleRatio),
      });
    };

    fire(0.35, { spread: 60, startVelocity: 45 });
    fire(0.25, { spread: 100, decay: 0.91, scalar: 0.9 });
    fire(0.35, { spread: 120, startVelocity: 30, decay: 0.92, scalar: 1.1 });
  }, []);

  const handleShare = async () => {
    const lines = [
      `⚡ CLICK BATTLE Results (Room ${room.code} • ${room.settings.durationSeconds}s)`,
      ...sorted.map(
        (p, i) => `${i + 1}. ${p.avatar} ${p.username} — ${p.score} clicks (${p.cps} CPS)`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Winner Hero */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="glass-card relative overflow-hidden rounded-3xl p-6 text-center sm:p-10"
      >
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-[0_0_40px_rgba(245,158,11,0.45)]">
          <Crown className="h-9 w-9 text-white" />
        </div>

        <span className="text-xs font-extrabold tracking-[0.28em] text-amber-300 uppercase">
          {isWinner ? 'Victory! You Are The Champion!' : 'Match Complete'}
        </span>

        <h1 className="mt-2 text-3xl font-black text-white sm:text-5xl">
          {winner?.avatar} {winner?.username} Wins!
        </h1>

        <p className="font-mono-num mt-2 text-xl font-extrabold text-cyan-300 sm:text-2xl">
          {winner?.score ?? 0} Clicks • {winner?.cps ?? 0} CPS
        </p>

        {isNewBest && me && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-1.5 text-xs font-extrabold text-amber-300 uppercase">
            <Sparkles className="h-4 w-4" />
            New Personal Best: {me.score} Clicks!
          </div>
        )}

        {/* Top 3 Podium */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { label: '2nd Place', player: second, badge: '🥈', border: 'border-slate-300/30 bg-slate-300/5' },
            { label: '1st Place', player: winner, badge: '🥇', border: 'border-amber-400/50 bg-amber-500/10 sm:-translate-y-2' },
            { label: '3rd Place', player: third, badge: '🥉', border: 'border-orange-500/30 bg-orange-500/5' },
          ].map((slot) =>
            slot.player ? (
              <div
                key={slot.label}
                className={`rounded-2xl border p-4 ${slot.border}`}
              >
                <div className="text-2xl">{slot.badge}</div>
                <div className="mt-1 text-xs font-bold tracking-wider text-slate-400 uppercase">
                  {slot.label}
                </div>
                <div className="mt-1 text-lg font-extrabold text-white">
                  {slot.player.avatar} {slot.player.username}
                </div>
                <div className="font-mono-num mt-1 text-lg font-black text-cyan-300">
                  {slot.player.score} clicks
                </div>
                <div className="font-mono-num text-xs text-slate-400">
                  {slot.player.cps} CPS
                </div>
              </div>
            ) : (
              <div
                key={slot.label}
                className="hidden rounded-2xl border border-white/5 bg-black/20 p-4 opacity-40 sm:block"
              >
                <div className="text-2xl">{slot.badge}</div>
                <div className="mt-2 text-xs font-semibold text-slate-500">
                  No {slot.label}
                </div>
              </div>
            )
          )}
        </div>
      </motion.div>

      {/* Complete Leaderboard */}
      <div className="glass-card mt-6 rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Trophy className="h-5 w-5 text-purple-400" />
          <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
            Final Leaderboard
          </h2>
        </div>

        <div className="space-y-2.5">
          {sorted.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                p.id === playerId
                  ? 'border-purple-500/40 bg-purple-500/15'
                  : 'border-white/10 bg-black/30'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-num w-7 text-sm font-black text-purple-300">
                  #{idx + 1}
                </span>
                <span className="text-xl">{p.avatar}</span>
                <span className="font-bold text-white">
                  {p.username}
                  {p.id === playerId && (
                    <span className="ml-2 text-xs text-purple-300">(You)</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-4">
                <span className="font-mono-num text-xs font-semibold text-slate-400">
                  {p.cps} CPS
                </span>
                <span className="font-mono-num text-lg font-black text-cyan-300">
                  {p.score}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="glow-purple inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 px-6 py-3.5 text-base font-extrabold text-white transition hover:brightness-110 active:scale-[0.98]"
          >
            <RotateCcw className="h-5 w-5" />
            Play Again
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-5 py-3.5 text-sm font-bold text-cyan-300 transition hover:bg-cyan-500/20"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
            {copied ? 'Results Copied!' : 'Share Results'}
          </button>

          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-bold text-slate-200 transition hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            Return to Home
          </button>
        </div>
      </div>
    </div>
  );
}
