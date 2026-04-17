import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import logger from '../utils/logger';

let io: SocketIOServer;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.FRONTEND_ORIGIN,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    logger.info('Socket.io client connected', { socketId: socket.id });

    socket.on('join:backtest', (backtestId: string) => {
      socket.join(`backtest:${backtestId}`);
    });

    socket.on('disconnect', () => {
      logger.info('Socket.io client disconnected', { socketId: socket.id });
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) throw new Error('Socket.io server not initialized');
  return io;
}
