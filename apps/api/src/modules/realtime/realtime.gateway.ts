import { Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim())
      : true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(@Optional() private readonly jwtService?: JwtService) {}

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake?.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
    }
    const header = client.handshake?.headers?.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7).trim();
    }
    return null;
  }

  handleConnection(client: Socket) {
    if (this.jwtService) {
      const token = this.extractToken(client);
      if (!token) {
        client.emit('exception', { message: 'Unauthorized: missing token' });
        client.disconnect(true);
        return;
      }
      try {
        const payload = this.jwtService.verify<{ sub: string; email: string; role: string }>(token);
        client.data = { ...(client.data || {}), user: payload };
      } catch {
        client.emit('exception', { message: 'Unauthorized: invalid token' });
        client.disconnect(true);
        return;
      }
    }
    this.logger.debug(`Socket connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  @SubscribeMessage('attendance:join_session')
  handleJoinAttendance(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId: string },
  ) {
    if (payload?.sessionId) {
      client.join(`attendance:${payload.sessionId}`);
    }
    return { ok: true, room: `attendance:${payload?.sessionId}` };
  }

  @SubscribeMessage('chat:join_room')
  handleJoinChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string },
  ) {
    if (payload?.roomId) {
      client.join(`chat:${payload.roomId}`);
    }
    return { ok: true, room: `chat:${payload?.roomId}` };
  }

  @SubscribeMessage('chat:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string; userName: string; isTyping: boolean },
  ) {
    if (payload?.roomId) {
      client.to(`chat:${payload.roomId}`).emit('chat:typing', payload);
    }
  }

  @SubscribeMessage('quiz:join_live')
  handleJoinQuiz(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { quizId: string },
  ) {
    if (payload?.quizId) {
      client.join(`quiz:${payload.quizId}`);
    }
    return { ok: true, room: `quiz:${payload?.quizId}` };
  }

  @SubscribeMessage('quiz:join_lobby')
  handleJoinQuizLobby(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { quizId: string; userId?: string; fullName?: string },
  ) {
    if (payload?.quizId) {
      client.join(`quiz:${payload.quizId}`);
      client.to(`quiz:${payload.quizId}`).emit('quiz:participant_joined', payload);
    }
    return { ok: true };
  }

  @SubscribeMessage('quiz:answer_progress')
  handleQuizAnswerProgress(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      quizId: string;
      userId: string;
      fullName: string;
      questionId: string;
      orderIndex: number;
      isCorrect: boolean;
      currentScore: number;
      streak: number;
    },
  ) {
    if (payload?.quizId) {
      const verifiedUserId = client.data?.user?.sub ?? payload.userId;
      client.to(`quiz:${payload.quizId}`).emit('quiz:matrix_update', {
        ...payload,
        userId: verifiedUserId,
      });
    }
  }

  @SubscribeMessage('quiz:host_control')
  handleQuizHostControl(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      quizId: string;
      action: 'start' | 'next_question' | 'end';
      currentQuestionIndex?: number;
      pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED';
    },
  ) {
    const role = client.data?.user?.role;
    if ((this.jwtService || client.data?.user) && role !== 'LECTURER' && role !== 'ADMIN') {
      throw new WsException('Forbidden: hanya Dosen atau Admin yang dapat mengontrol sesi Host');
    }
    if (payload?.quizId) {
      client.to(`quiz:${payload.quizId}`).emit('quiz:host_state', payload);
    }
  }

  @SubscribeMessage('battle:join')
  handleJoinBattle(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { battleId: string; userName?: string },
  ) {
    if (payload?.battleId) {
      client.join(`battle:${payload.battleId}`);
      client.to(`battle:${payload.battleId}`).emit('battle:player_joined', payload);
    }
    return { ok: true };
  }

  @SubscribeMessage('battle:score_update')
  handleBattleScore(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { battleId: string; userId: string; score: number },
  ) {
    if (payload?.battleId) {
      const verifiedUserId = client.data?.user?.sub ?? payload.userId;
      client.to(`battle:${payload.battleId}`).emit('battle:score_update', {
        ...payload,
        userId: verifiedUserId,
      });
    }
  }

  @SubscribeMessage('call:signal')
  handleCallSignal(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      roomId: string;
      type: 'invite' | 'ready' | 'offer' | 'answer' | 'ice-candidate' | 'hangup';
      fromUserId?: string;
      fromUserName?: string;
      callMode?: 'voice' | 'video';
      data?: unknown;
    },
  ) {
    if (payload?.roomId) {
      client.to(`chat:${payload.roomId}`).emit('call:signal', payload);
    }
    return { forwarded: true };
  }

  emitAttendanceCheckedIn(sessionId: string, record: unknown) {
    this.server?.to(`attendance:${sessionId}`).emit('attendance:checked_in', record);
  }

  emitChatMessage(roomId: string, message: unknown) {
    this.server?.to(`chat:${roomId}`).emit('chat:new_message', message);
  }

  emitQuizLeaderboardUpdate(quizId: string, payload: unknown) {
    this.server?.to(`quiz:${quizId}`).emit('quiz:leaderboard_update', payload);
  }
}
