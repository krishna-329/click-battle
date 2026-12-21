import type { Server, Socket } from 'socket.io';
import { SOCKET_EVENTS, type RoomSettings } from '../../../shared/src/index.js';
import type { RoomManager } from '../game/roomManager.js';

type AckCallback<T = Record<string, unknown>> = (response: T) => void;

export function registerSocketHandlers(io: Server, roomManager: RoomManager): void {
  io.on('connection', (socket: Socket) => {
    socket.on(
      SOCKET_EVENTS.ROOM_CREATE,
      (payload: { username: string; playerId?: string }, callback?: AckCallback) => {
        const res = roomManager.createRoom(socket.id, payload?.username ?? '', payload?.playerId);
        if (res.ok) {
          void socket.join(res.room.code);
        }
        callback?.(res);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_JOIN,
      (
        payload: { code: string; username: string; playerId?: string },
        callback?: AckCallback
      ) => {
        const res = roomManager.joinRoom(
          socket.id,
          payload?.code ?? '',
          payload?.username ?? '',
          payload?.playerId
        );
        if (res.ok) {
          void socket.join(res.room.code);
        }
        callback?.(res);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_REJOIN,
      (payload: { code: string; playerId: string }, callback?: AckCallback) => {
        const res = roomManager.rejoinRoom(socket.id, payload?.code ?? '', payload?.playerId ?? '');
        if (res.ok) {
          void socket.join(res.room.code);
        }
        callback?.(res);
      }
    );

    socket.on(SOCKET_EVENTS.ROOM_LEAVE, () => {
      roomManager.leaveRoom(socket.id);
    });

    socket.on(
      SOCKET_EVENTS.ROOM_SETTINGS,
      (payload: Partial<RoomSettings>, callback?: AckCallback) => {
        const res = roomManager.updateSettings(socket.id, payload ?? {});
        callback?.(res);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_READY,
      (payload: { isReady?: boolean } | undefined, callback?: AckCallback) => {
        const res = roomManager.toggleReady(socket.id, payload?.isReady);
        callback?.(res);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_CHAT,
      (payload: { text: string }, callback?: AckCallback) => {
        const res = roomManager.sendChat(socket.id, payload?.text ?? '');
        callback?.(res);
      }
    );

    socket.on(SOCKET_EVENTS.GAME_START, (callback?: AckCallback) => {
      const res = roomManager.startGame(socket.id);
      callback?.(res);
    });

    socket.on(SOCKET_EVENTS.GAME_CLICK, (callback?: AckCallback) => {
      const res = roomManager.handleClick(socket.id);
      callback?.(res);
    });

    socket.on(SOCKET_EVENTS.GAME_REMATCH, (callback?: AckCallback) => {
      const res = roomManager.rematch(socket.id);
      callback?.(res);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });
}
