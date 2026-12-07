import { io, Socket } from 'socket.io-client';
import { getApiToken } from './api';

const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL || 'http://localhost:3000';

let socket: Socket | null = null;

export function connectSocket(): Socket {
  const token = getApiToken();
  if (socket) {
    socket.auth = token ? { token } : {};
    if (socket.connected) {
      return socket;
    }
    socket.connect();
    return socket;
  }
  socket = io(SOCKET_URL, {
    auth: token ? { token } : undefined,
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 3,
    timeout: 3000,
  });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
