import { Injectable, NotFoundException } from '@nestjs/common';
import { ChatRoomType, MessageType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateDirectRoomDto, SendMessageDto } from './dto/chat.dto';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async listRooms(userId: string) {
    const rooms = await this.prisma.chatRoom.findMany({
      where: {
        participants: { some: { userId } },
      },
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
        participants: {
          include: {
            user: { select: { id: true, fullName: true, role: true, nimOrNip: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            sender: { select: { id: true, fullName: true } },
          },
        },
        _count: { select: { messages: true, participants: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return rooms.map((r) => ({
      ...r,
      lastMessage: r.messages[0] ?? null,
    }));
  }

  async createDirectRoom(userId: string, dto: CreateDirectRoomDto) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: dto.targetUserId },
      select: { id: true, fullName: true },
    });
    if (!targetUser) {
      throw new NotFoundException('Pengguna tujuan tidak ditemukan');
    }

    const existing = await this.prisma.chatRoom.findFirst({
      where: {
        type: ChatRoomType.DIRECT,
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: dto.targetUserId } } },
        ],
      },
    });
    if (existing) return existing;

    return this.prisma.chatRoom.create({
      data: {
        name: targetUser.fullName,
        type: ChatRoomType.DIRECT,
        participants: {
          create: [{ userId }, { userId: dto.targetUserId }],
        },
      },
    });
  }

  async getMessages(roomId: string, parentMessageId?: string) {
    const room = await this.prisma.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) {
      throw new NotFoundException('Ruang obrolan tidak ditemukan');
    }

    return this.prisma.chatMessage.findMany({
      where: {
        roomId,
        parentMessageId: parentMessageId ?? null,
      },
      include: {
        sender: { select: { id: true, fullName: true, role: true, nimOrNip: true } },
        _count: { select: { replies: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(roomId: string, senderId: string, dto: SendMessageDto) {
    const room = await this.prisma.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) {
      throw new NotFoundException('Ruang obrolan tidak ditemukan');
    }

    const message = await this.prisma.chatMessage.create({
      data: {
        roomId,
        senderId,
        type: dto.type ?? MessageType.TEXT,
        content: dto.content,
        mediaUrl: dto.mediaUrl,
        durationSeconds: dto.durationSeconds,
        parentMessageId: dto.parentMessageId ?? null,
      },
      include: {
        sender: { select: { id: true, fullName: true, role: true, nimOrNip: true } },
        _count: { select: { replies: true } },
      },
    });

    await this.prisma.chatRoom.update({
      where: { id: roomId },
      data: { updatedAt: new Date() },
    });

    this.realtime.emitChatMessage(roomId, message);
    return message;
  }
}
