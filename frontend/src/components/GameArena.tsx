import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Medal, Timer, Zap } from 'lucide-react';
import type { RoomState } from '../../../shared/src/index.ts';
import { soundFX } from '../utils/sound';

interface FloatingSpark {
  id: number;
  x: number;
  y: number;
}

interface GameArenaProps {
  room: RoomState;
  playerId: string;
  clickValue?: number;
  onButtonClick: () => void;
}

export function GameArena({ room, playerId, clickValue = 1, onButtonClick }: GameArenaProps) {
  const [sparks, setSparks] = useState<FloatingSpark[]>([]);
  const [pressed, setPressed] = useState(false);
  const sparkIdRef = useRef(0);

  const totalMs = room.settings.durationSeconds * 1000;
  const remainingMs = Math.max(0, room.remainingMs);
  const progressPct = Math.min(100, Math.max(0, (remainingMs / totalMs) * 100));
  const secondsDisplay = (remainingMs / 1000).toFixed(1);
  const isUrgent = remainingMs <= 3500 && remainingMs > 0;
  const isEnded = remainingMs <= 0 || room.status !== 'playing';

  const sortedPlayers = [...room.players].sort(
    (a, b) => b.score - a.score || a.joinedAt - b.joinedAt
  );
  const maxScore = Math.max(1, sortedPlayers[0]?.score ?? 1);
  const myRank = sortedPlayers.findIndex((p) => p.id === playerId) + 1;
  const me = sortedPlayers.find((p) => p.id === playerId);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (isEnded) return;
      e.preventDefault();

      setPressed(true);
      setTimeout(() => setPressed(false), 75);

      soundFX.playClick(me?.score ?? 0);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
      const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
      const id = ++sparkIdRef.current;
      setSparks((prev) => [...prev.slice(-14), { id, x, y }]);
      setTimeout(() => {
        setSparks((prev) => prev.filter((s) => s.id !== id));
      }, 550);

      onButtonClick();
    },
    [isEnded, me?.score, onButtonClick]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
      {/* Top HUD */}
      <div className="glass-card mb-6 rounded-3xl p-4 sm:p-6">
        <div className="grid grid-cols-3 items-center gap-3 sm:gap-6">
          {/* Timer */}
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                isUrgent
                  ? 'animate-pulse bg-rose-500/20 text-rose-400'
                  : 'bg-cyan-500/15 text-cyan-300'
              }`}
            >
              <Timer className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Time Left
              </span>
              <span
                className={`font-mono-num text-2xl font-black sm:text-3xl ${
                  isUrgent ? 'text-rose-400' : 'text-white'
                }`}
              >
                {secondsDisplay}s
              </span>
            </div>
          </div>

          {/* My Score */}
          <div className="text-center">
            <span className="block text-[11px] font-bold tracking-wider text-purple-300 uppercase">
              Your Clicks
            </span>
            <motion.span
              key={me?.score ?? 0}
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.08 }}
              className="font-mono-num inline-block bg-gradient-to-r from-purple-300 via-white to-cyan-300 bg-clip-text text-4xl font-black text-transparent sm:text-5xl"
            >
              {me?.score ?? 0}
            </motion.span>
          </div>

          {/* Rank & CPS */}
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/15 px-3 py-1 text-xs font-extrabold text-purple-200 sm:text-sm">
              <Medal className="h-4 w-4 text-amber-300" />
              <span>
                Rank #{myRank}/{sortedPlayers.length}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-xs font-bold text-cyan-300">
              <Flame className="h-3.5 w-3.5" />
              <span className="font-mono-num">{me?.cps ?? 0} CPS</span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-black/50">
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              isUrgent
                ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                : 'bg-gradient-to-r from-purple-500 via-fuchsia-500 to-cyan-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Arena Split */}
      <div className="grid items-center gap-6 lg:grid-cols-12">
        {/* Giant CLICK Button */}
        <div className="flex flex-col items-center justify-center py-4 lg:col-span-7">
          <div className="relative flex items-center justify-center">
            {/* Outer ambient ring */}
            <div
              className={`absolute -inset-6 rounded-full bg-gradient-to-r from-purple-600/30 via-fuchsia-500/20 to-cyan-500/30 blur-2xl transition-opacity ${
                pressed ? 'opacity-100' : 'opacity-60'
              }`}
            />

            <button
              type="button"
              disabled={isEnded}
              onPointerDown={handlePointerDown}
              className={`relative flex h-64 w-64 touch-manipulation select-none flex-col items-center justify-center overflow-hidden rounded-full border-4 border-white/25 bg-gradient-to-br from-purple-600 via-indigo-600 to-cyan-500 shadow-[0_0_60px_rgba(139,92,246,0.55)] transition-transform duration-75 focus:outline-none sm:h-80 sm:w-80 ${
                pressed ? 'scale-95 brightness-110' : 'hover:scale-[1.02]'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <Zap className="mb-2 h-12 w-12 text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.8)] sm:h-14 sm:w-14" />
              <span className="text-3xl font-black tracking-widest text-white drop-shadow sm:text-4xl">
                CLICK!
              </span>
              <span className="mt-1 text-xs font-bold tracking-widest text-white/75 uppercase">
                Tap as fast as you can
              </span>

              {/* Floating +1 Sparks */}
              <AnimatePresence>
                {sparks.map((spark) => (
                  <motion.span
                    key={spark.id}
                    initial={{ opacity: 1, y: 0, scale: 0.9 }}
                    animate={{ opacity: 0, y: -65, scale: 1.35 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    style={{ left: spark.x - 14, top: spark.y - 18 }}
                    className="font-mono-num pointer-events-none absolute text-xl font-black text-cyan-200 drop-shadow-[0_0_8px_rgba(34,211,238,0.9)]"
                  >
                    +{clickValue}
                  </motion.span>
                ))}
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Live Leaderboard */}
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold tracking-widest text-slate-300 uppercase">
              Live Standings
            </h2>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 uppercase">
              Real-Time
            </span>
          </div>

          <div className="space-y-3">
            {sortedPlayers.map((p, idx) => {
              const barPct = Math.max(4, Math.round((p.score / maxScore) * 100));
              const isMe = p.id === playerId;
              return (
                <motion.div
                  key={p.id}
                  layout
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className={`rounded-2xl border p-3 ${
                    isMe
                      ? 'border-purple-400/50 bg-purple-500/15'
                      : 'border-white/10 bg-black/30'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num w-5 text-xs font-extrabold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="text-base">{p.avatar}</span>
                      <span className="font-bold text-white">
                        {p.username}
                        {isMe && <span className="ml-1.5 text-xs text-purple-300">(You)</span>}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-xs text-slate-400">{p.cps}/s</span>
                      <span className="font-mono-num text-base font-black text-cyan-300">
                        {p.score}
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: p.color,
                      }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
