import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SOCKET_EVENTS,
  normalizeRoomCode,
  type ChatMessage,
  type MatchRecord,
  type RoomSettings,
  type RoomState,
} from '../../shared/src/index.ts';
import { AnimatedBackground } from './components/AnimatedBackground';
import { CountdownOverlay } from './components/CountdownOverlay';
import { GameArena } from './components/GameArena';
import { LandingPage } from './components/LandingPage';
import { LobbyRoom } from './components/LobbyRoom';
import { Navbar } from './components/Navbar';
import { ResultsScreen } from './components/ResultsScreen';
import { emitWithAck, getSocket } from './services/socket';
import { soundFX } from './utils/sound';
import {
  getActiveRoomCode,
  getMuted,
  getOrCreatePlayerId,
  getPersonalBest,
  getSavedUsername,
  saveActiveRoomCode,
  saveMuted,
  saveUsername,
  updatePersonalBest,
} from './utils/storage';

type AckResult = {
  ok: boolean;
  error?: string;
  room?: RoomState;
  playerId?: string;
  secretActivated?: boolean;
};

export function App() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [connected, setConnected] = useState<boolean>(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    const m = getMuted();
    soundFX.setMuted(m);
    return m;
  });
  const [personalBest, setPersonalBest] = useState<number>(() => getPersonalBest());
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [secretBoost, setSecretBoost] = useState<boolean>(false);
  const [secretToast, setSecretToast] = useState<string | null>(null);

  const initialUrlRoom =
    typeof window !== 'undefined'
      ? normalizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '')
      : '';

  const roomRef = useRef<RoomState | null>(null);
  roomRef.current = room;

  useEffect(() => {
    const socket = getSocket();

    const tryRejoin = async () => {
      const activeCode = getActiveRoomCode();
      if (!activeCode || (initialUrlRoom && initialUrlRoom !== activeCode)) return;
      try {
        const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_REJOIN, {
          code: activeCode,
          playerId,
        });
        if (res.ok && res.room) {
          setRoom(res.room);
          setError(null);
        } else {
          saveActiveRoomCode(null);
        }
      } catch {
        // Ignore transient rejoin timeout
      }
    };

    const onConnect = () => {
      setConnected(true);
      if (roomRef.current) {
        void emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_REJOIN, {
          code: roomRef.current.code,
          playerId,
        }).then((res) => {
          if (res.ok && res.room) setRoom(res.room);
        });
      } else {
        void tryRejoin();
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onRoomState = (nextRoom: RoomState) => {
      setRoom((prev) => {
        if (prev && nextRoom.players.length > prev.players.length) {
          soundFX.playJoin();
        }
        return nextRoom;
      });
      if (nextRoom.status === 'lobby') {
        setIsNewBest(false);
      }
    };

    const onChatMsg = (msg: ChatMessage) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (prev.chat.some((c) => c.id === msg.id)) return prev;
        return { ...prev, chat: [...prev.chat, msg].slice(-50) };
      });
    };

    const onScoreUpdate = (payload: { playerId: string; score: number; cps: number }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, score: Math.max(p.score, payload.score), cps: payload.cps }
              : p
          ),
        };
      });
    };

    const onGameTick = (payload: {
      remainingMs: number;
      players: Array<{ id: string; score: number; cps: number }>;
    }) => {
      setRoom((prev) => {
        if (!prev || prev.status !== 'playing') return prev;
        const map = new Map(payload.players.map((p) => [p.id, p]));
        return {
          ...prev,
          remainingMs: payload.remainingMs,
          players: prev.players.map((p) => {
            const update = map.get(p.id);
            return update ? { ...p, score: update.score, cps: update.cps } : p;
          }),
        };
      });
    };

    const onGameFinished = (payload: { match: MatchRecord; winnerId: string | null }) => {
      const me = payload.match.players.find((p) => p.playerId === playerId);
      if (me) {
        const beat = updatePersonalBest(me.score);
        setPersonalBest(getPersonalBest());
        setIsNewBest(beat);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(SOCKET_EVENTS.ROOM_STATE, onRoomState);
    socket.on(SOCKET_EVENTS.ROOM_CHAT_MSG, onChatMsg);
    socket.on(SOCKET_EVENTS.GAME_SCORE_UPDATE, onScoreUpdate);
    socket.on(SOCKET_EVENTS.GAME_TICK, onGameTick);
    socket.on(SOCKET_EVENTS.GAME_FINISHED, onGameFinished);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(SOCKET_EVENTS.ROOM_STATE, onRoomState);
      socket.off(SOCKET_EVENTS.ROOM_CHAT_MSG, onChatMsg);
      socket.off(SOCKET_EVENTS.GAME_SCORE_UPDATE, onScoreUpdate);
      socket.off(SOCKET_EVENTS.GAME_TICK, onGameTick);
      socket.off(SOCKET_EVENTS.GAME_FINISHED, onGameFinished);
    };
  }, [initialUrlRoom, playerId]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
    soundFX.setMuted(next);
  };

  const handleCreateRoom = async (username: string) => {
    setLoading(true);
    setError(null);
    saveUsername(username.trim());
    try {
      const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_CREATE, {
        username,
        playerId,
      });
      if (res.ok && res.room) {
        setRoom(res.room);
        saveActiveRoomCode(res.room.code);
      } else {
        setError(res.error ?? 'Failed to create room.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection error.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (code: string, username: string) => {
    setLoading(true);
    setError(null);
    saveUsername(username.trim());
    try {
      const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_JOIN, {
        code,
        username,
        playerId,
      });
      if (res.ok && res.room) {
        setRoom(res.room);
        saveActiveRoomCode(res.room.code);
      } else {
        setError(res.error ?? 'Failed to join room.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection error.');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveRoom = () => {
    getSocket().emit(SOCKET_EVENTS.ROOM_LEAVE);
    saveActiveRoomCode(null);
    setRoom(null);
    setError(null);
    setIsNewBest(false);
    setSecretBoost(false);
    setSecretToast(null);
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleUpdateSettings = async (settings: Partial<RoomSettings>) => {
    setError(null);
    const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_SETTINGS, settings);
    if (!res.ok && res.error) setError(res.error);
  };

  const handleToggleReady = async () => {
    setError(null);
    const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_READY, {});
    if (!res.ok && res.error) setError(res.error);
  };

  const handleStartGame = async () => {
    setError(null);
    const res = await emitWithAck<AckResult>(SOCKET_EVENTS.GAME_START);
    if (!res.ok && res.error) setError(res.error);
  };

  const handleSendChat = async (text: string) => {
    const res = await emitWithAck<AckResult>(SOCKET_EVENTS.ROOM_CHAT, { text });
    if (!res.ok && res.error) {
      setError(res.error);
    } else if (typeof res.secretActivated === 'boolean') {
      setSecretBoost(res.secretActivated);
      setSecretToast(
        res.secretActivated
          ? '⚡ 2x Turbo Boost Activated (Private)'
          : 'Turbo Boost Deactivated (1x)'
      );
      setTimeout(() => setSecretToast(null), 2500);
    }
  };

  const handleButtonClick = useCallback(() => {
    const delta = secretBoost ? 2 : 1;
    // Optimistic local increment for instant feedback; reconciled by server ticks
    setRoom((prev) => {
      if (!prev || prev.status !== 'playing') return prev;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, score: p.score + delta } : p
        ),
      };
    });

    getSocket().emit(
      SOCKET_EVENTS.GAME_CLICK,
      (res: { accepted: boolean; score?: number }) => {
        if (res && !res.accepted && res.score !== undefined) {
          setRoom((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === playerId ? { ...p, score: res.score! } : p
              ),
            };
          });
        }
      }
    );
  }, [playerId, secretBoost]);

  const handlePlayAgain = async () => {
    setError(null);
    const res = await emitWithAck<AckResult>(SOCKET_EVENTS.GAME_REMATCH);
    if (!res.ok && res.error) setError(res.error);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <AnimatedBackground />
      <Navbar
        connected={connected}
        muted={muted}
        onToggleMute={handleToggleMute}
        personalBest={personalBest}
        onLogoClick={() => {
          if (room && (room.status === 'lobby' || room.status === 'finished')) {
            handleLeaveRoom();
          }
        }}
      />

      {!connected && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs font-bold text-amber-300">
          Connection interrupted — attempting to reconnect to the battle server...
        </div>
      )}

      {secretToast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl border border-purple-400/40 bg-purple-600/90 px-4 py-2.5 text-xs font-extrabold tracking-wide text-white shadow-xl backdrop-blur">
          {secretToast}
        </div>
      )}

      <main className="flex-1">
        {!room ? (
          <LandingPage
            initialRoomCode={initialUrlRoom}
            defaultUsername={getSavedUsername()}
            personalBest={personalBest}
            loading={loading}
            error={error}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
          />
        ) : room.status === 'lobby' ? (
          <LobbyRoom
            room={room}
            playerId={playerId}
            error={error}
            onUpdateSettings={handleUpdateSettings}
            onToggleReady={handleToggleReady}
            onStartGame={handleStartGame}
            onSendChat={handleSendChat}
            onLeaveRoom={handleLeaveRoom}
          />
        ) : room.status === 'countdown' ? (
          <>
            <LobbyRoom
              room={room}
              playerId={playerId}
              error={error}
              onUpdateSettings={handleUpdateSettings}
              onToggleReady={handleToggleReady}
              onStartGame={handleStartGame}
              onSendChat={handleSendChat}
              onLeaveRoom={handleLeaveRoom}
            />
            {room.countdownEndsAt && (
              <CountdownOverlay countdownEndsAt={room.countdownEndsAt} />
            )}
          </>
        ) : room.status === 'playing' ? (
          <GameArena
            room={room}
            playerId={playerId}
            clickValue={secretBoost ? 2 : 1}
            onButtonClick={handleButtonClick}
          />
        ) : (
          <ResultsScreen
            room={room}
            playerId={playerId}
            isNewBest={isNewBest}
            onPlayAgain={handlePlayAgain}
            onReturnHome={handleLeaveRoom}
          />
        )}
      </main>
    </div>
  );
}

export default App;
