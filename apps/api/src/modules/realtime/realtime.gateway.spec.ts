import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { RealtimeGateway } from './realtime.gateway';

describe('RealtimeGateway WebRTC, Chat Signaling & JWT Auth', () => {
  const gateway = new RealtimeGateway();

  it('joins chat:<roomId> room when handleJoinChat is called', () => {
    const join = jest.fn();
    const res = gateway.handleJoinChat({ join } as any, { roomId: 'seed-room-if301' });

    expect(join).toHaveBeenCalledWith('chat:seed-room-if301');
    expect(res).toEqual({ ok: true, room: 'chat:seed-room-if301' });
  });

  it('forwards call:signal events (ready, offer, answer, ice-candidate, hangup) to other room members', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const mockClient = { to } as any;

    const payload = {
      roomId: 'seed-room-if301',
      type: 'offer' as const,
      fromUserId: 'user-1',
      data: { sdp: 'v=0...' },
    };

    const res = gateway.handleCallSignal(mockClient, payload);
    expect(to).toHaveBeenCalledWith('chat:seed-room-if301');
    expect(emit).toHaveBeenCalledWith('call:signal', payload);
    expect(res).toEqual({ forwarded: true });
  });

  describe('JWT Handshake & Host Role Authorization', () => {
    const jwtService = new JwtService({ secret: 'test-ws-secret' });
    const authedGateway = new RealtimeGateway(jwtService);

    it('disconnects clients connecting without a JWT token', () => {
      const disconnect = jest.fn();
      const emit = jest.fn();
      const client = {
        id: 'sock-unauth',
        handshake: { auth: {}, headers: {} },
        emit,
        disconnect,
      } as any;

      authedGateway.handleConnection(client);
      expect(emit).toHaveBeenCalledWith('exception', { message: 'Unauthorized: missing token' });
      expect(disconnect).toHaveBeenCalledWith(true);
    });

    it('authenticates valid JWT handshake and attaches user payload to client.data', () => {
      const token = jwtService.sign({
        sub: 'lec-1',
        email: 'dosen@smartcampus.ac.id',
        role: 'LECTURER',
      });
      const disconnect = jest.fn();
      const client = {
        id: 'sock-lec',
        handshake: { auth: { token }, headers: {} },
        data: {},
        emit: jest.fn(),
        disconnect,
      } as any;

      authedGateway.handleConnection(client);
      expect(disconnect).not.toHaveBeenCalled();
      expect(client.data.user.sub).toBe('lec-1');
      expect(client.data.user.role).toBe('LECTURER');
    });

    it('blocks STUDENT from emitting quiz:host_control and allows LECTURER', () => {
      const emit = jest.fn();
      const to = jest.fn(() => ({ emit }));

      const studentClient = {
        data: { user: { sub: 'stu-1', role: 'STUDENT' } },
        to,
      } as any;
      expect(() =>
        authedGateway.handleQuizHostControl(studentClient, {
          quizId: 'q-1',
          action: 'start',
        }),
      ).toThrow(WsException);
      expect(emit).not.toHaveBeenCalled();

      const lecturerClient = {
        data: { user: { sub: 'lec-1', role: 'LECTURER' } },
        to,
      } as any;
      authedGateway.handleQuizHostControl(lecturerClient, {
        quizId: 'q-1',
        action: 'next_question',
        currentQuestionIndex: 2,
        pacingMode: 'INSTRUCTOR_PACED',
      });
      expect(to).toHaveBeenCalledWith('quiz:q-1');
      expect(emit).toHaveBeenCalledWith('quiz:host_state', {
        quizId: 'q-1',
        action: 'next_question',
        currentQuestionIndex: 2,
        pacingMode: 'INSTRUCTOR_PACED',
      });
    });
  });
});
