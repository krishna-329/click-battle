import { Trophy, Volume2, VolumeX, Wifi, WifiOff, Zap } from 'lucide-react';

interface NavbarProps {
  connected: boolean;
  muted: boolean;
  onToggleMute: () => void;
  personalBest: number;
  onLogoClick: () => void;
}

export function Navbar({
  connected,
  muted,
  onToggleMute,
  personalBest,
  onLogoClick,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060913]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-cyan-400 shadow-lg shadow-purple-500/30 transition-transform group-hover:scale-105">
            <Zap className="h-5 w-5 text-white fill-white" />
          </div>
          <div>
            <span className="block text-lg font-black tracking-wider text-white sm:text-xl">
              CLICK <span className="bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">BATTLE</span>
            </span>
            <span className="hidden text-[11px] font-medium tracking-widest text-slate-400 uppercase sm:block">
              Multiplayer Arcade
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {personalBest > 0 && (
            <div className="hidden items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 sm:flex">
              <Trophy className="h-3.5 w-3.5" />
              <span>Best: {personalBest}</span>
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${
              connected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{connected ? 'Online' : 'Reconnecting'}</span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:border-purple-400/40 hover:bg-white/10 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
          </button>
        </div>
      </div>
    </header>
  );
}
