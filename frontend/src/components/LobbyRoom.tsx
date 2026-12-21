import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageSquare,
  Play,
  Send,
  Settings2,
  Users,
} from 'lucide-react';
import {
  GAME_DURATIONS,
  MAX_PLAYERS_LIMIT,
  MIN_PLAYERS,
  type GameDuration,
  type RoomSettings,
  type RoomState,
} from '../../../shared/src/index.ts';

interface LobbyRoomProps {
  room: RoomState;
  playerId: string;
  error: string | null;
  onUpdateSettings: (settings: Partial<RoomSettings>) => Promise<void>;
  onToggleReady: () => Promise<void>;
  onStartGame: () => Promise<void>;
  onSendChat: (text: string) => Promise<void>;
  onLeaveRoom: () => void;
}

export function LobbyRoom({
  room,
  playerId,
  error,
  onUpdateSettings,
  onToggleReady,
  onStartGame,
  onSendChat,
  onLeaveRoom,
}: LobbyRoomProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const me = room.players.find((p) => p.id === playerId);
  const isHost = room.hostId === playerId;
  const onlinePlayers = room.players.filter((p) => p.isOnline);
  const unreadyGuests = onlinePlayers.filter((p) => !p.isHost && !p.isReady);
  const canStart = isHost && onlinePlayers.length >= MIN_PLAYERS && unreadyGuests.length === 0;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length]);

  const copyCode = async () => {
    await navigator.clipboard.writeText(room.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = async () => {
    const url = `${window.location.origin}?room=${room.code}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText;
    setChatText('');
    await onSendChat(text);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Top Room Header */}
      <div className="glass-card mb-6 flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <span className="text-xs font-bold tracking-widest text-purple-300 uppercase">
            Private Battle Lobby
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-mono-num text-3xl font-black tracking-[0.22em] text-white sm:text-4xl">
              {room.code}
            </h1>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-purple-400/50 hover:bg-white/10"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/20"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? 'Invite Copied!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-bold text-rose-300 transition hover:bg-rose-500/20"
        >
          <LogOut className="h-4 w-4" />
          Leave Room
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Players & Settings */}
        <div className="space-y-6 lg:col-span-7">
          {/* Game Settings */}
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings2 className="h-5 w-5 text-purple-400" />
                <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
                  Match Settings
                </h2>
              </div>
              {!isHost && (
                <span className="text-xs font-semibold text-slate-400">
                  Controlled by Host
                </span>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" />
                  Battle Duration
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {GAME_DURATIONS.map((sec: GameDuration) => {
                    const active = room.settings.durationSeconds === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ durationSeconds: sec })}
                        className={`font-mono-num rounded-xl py-2.5 text-sm font-extrabold transition ${
                          active
                            ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/25'
                            : 'border border-white/10 bg-black/30 text-slate-300 hover:border-white/25 disabled:opacity-60'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 flex items-center justify-between text-xs font-bold tracking-wider text-slate-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-purple-400" />
                    Max Players
                  </span>
                  <span className="font-mono-num text-cyan-300">{room.settings.maxPlayers}</span>
                </label>
                <input
                  type="range"
                  min={Math.max(MIN_PLAYERS, room.players.length)}
                  max={MAX_PLAYERS_LIMIT}
                  disabled={!isHost}
                  value={room.settings.maxPlayers}
                  onChange={(e) => onUpdateSettings({ maxPlayers: Number(e.target.value) })}
                  className="mt-2 h-2 w-full cursor-pointer accent-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>{MIN_PLAYERS} min</span>
                  <span>{MAX_PLAYERS_LIMIT} max</span>
                </div>
              </div>
            </div>
          </div>

          {/* Players Roster */}
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-cyan-400" />
                <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
                  Players ({room.players.length}/{room.settings.maxPlayers})
                </h2>
              </div>
            </div>

            <div className="space-y-2.5">
              {room.players.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                    p.id === playerId
                      ? 'border-purple-500/40 bg-purple-500/10'
                      : 'border-white/10 bg-black/30'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-xl shadow-inner"
                      style={{ backgroundColor: `${p.color}28`, border: `1px solid ${p.color}66` }}
                    >
                      {p.avatar}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{p.username}</span>
                        {p.id === playerId && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                            You
                          </span>
                        )}
                        {p.isHost && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
                            <Crown className="h-3 w-3" />
                            Host
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            p.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        <span className={p.isOnline ? 'text-emerald-300' : 'text-slate-400'}>
                          {p.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    {p.isHost ? (
                      <span className="rounded-xl border border-purple-400/30 bg-purple-500/15 px-3 py-1 text-xs font-bold text-purple-200">
                        Host
                      </span>
                    ) : p.isReady ? (
                      <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                        Ready
                      </span>
                    ) : (
                      <span className="rounded-xl border border-slate-600/40 bg-slate-800/60 px-3 py-1 text-xs font-semibold text-slate-400">
                        Not Ready
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Action Footer */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {isHost ? (
                <>
                  <p className="text-xs font-medium text-slate-400">
                    {onlinePlayers.length < MIN_PLAYERS
                      ? `Waiting for at least ${MIN_PLAYERS - onlinePlayers.length} more player to join...`
                      : unreadyGuests.length > 0
                        ? `Waiting for ${unreadyGuests.map((u) => u.username).join(', ')} to ready up`
                        : 'All players ready! Launch the battle whenever you want.'}
                  </p>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartGame}
                    className="glow-purple inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 px-7 py-3.5 text-base font-extrabold text-white transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Play className="h-5 w-5 fill-white" />
                    Start Battle
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs font-medium text-slate-400">
                    Toggle Ready so the host can start the countdown.
                  </p>
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-base font-extrabold text-white transition active:scale-[0.98] ${
                      me?.isReady
                        ? 'border border-emerald-400/40 bg-emerald-600/80 hover:bg-emerald-600'
                        : 'glow-cyan bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110'
                    }`}
                  >
                    <Check className="h-5 w-5" />
                    {me?.isReady ? 'Ready!' : 'Click to Ready Up'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Room Chat */}
        <div className="glass-card flex h-[440px] flex-col rounded-3xl p-5 lg:col-span-5 lg:h-auto lg:min-h-[480px]">
          <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-3">
            <MessageSquare className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-extrabold tracking-wide text-white uppercase">
              Lobby Chat
            </h2>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {room.chat.map((msg) =>
              msg.isSystem ? (
                <div
                  key={msg.id}
                  className="rounded-xl bg-white/5 px-3 py-1.5 text-center text-xs font-medium text-slate-400"
                >
                  {msg.text}
                </div>
              ) : (
                <div key={msg.id} className="rounded-xl bg-black/30 px-3 py-2 text-sm">
                  <span className="font-bold" style={{ color: msg.color }}>
                    {msg.username}:{' '}
                  </span>
                  <span className="text-slate-200 break-words">{msg.text}</span>
                </div>
              )
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              maxLength={200}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Talk trash or say glhf..."
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="flex items-center justify-center rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 px-4 text-white transition hover:brightness-110 active:scale-95"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
