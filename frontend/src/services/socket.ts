import { io, type Socket } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL?.trim() || undefined;

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(BACKEND_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}

export function emitWithAck<TRes = { ok: boolean; error?: string }>(
  event: string,
  payload?: unknown,
  timeoutMs = 5000
): Promise<TRes> {
  const socket = getSocket();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Request timed out. Please check your connection.'));
    }, timeoutMs);

    const cb = (response: TRes) => {
      clearTimeout(timer);
      resolve(response);
    };

    if (payload !== undefined) {
      socket.emit(event, payload, cb);
    } else {
      socket.emit(event, cb);
    }
  });
}
