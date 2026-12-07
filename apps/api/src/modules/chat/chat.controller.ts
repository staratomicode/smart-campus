import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChatService } from './chat.service';
import { CreateDirectRoomDto, SendMessageDto } from './dto/chat.dto';

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  @ApiOperation({ summary: 'Daftar grup kelas & pesan pribadi pengguna' })
  listRooms(@CurrentUser() user: AuthUser) {
    return this.chatService.listRooms(user.id);
  }

  @Post('rooms/direct')
  @ApiOperation({ summary: 'Buat atau buka ruang chat pribadi (1-on-1)' })
  createDirectRoom(@CurrentUser() user: AuthUser, @Body() dto: CreateDirectRoomDto) {
    return this.chatService.createDirectRoom(user.id, dto);
  }

  @Get('rooms/:id/messages')
  @ApiOperation({ summary: 'Ambil riwayat pesan (mendukung ?parentMessageId untuk thread)' })
  @ApiQuery({ name: 'parentMessageId', required: false })
  getMessages(
    @Param('id') roomId: string,
    @Query('parentMessageId') parentMessageId?: string,
  ) {
    return this.chatService.getMessages(roomId, parentMessageId);
  }

  @Post('rooms/:id/messages')
  @ApiOperation({ summary: 'Kirim pesan teks, voice note, file, atau log panggilan' })
  sendMessage(
    @Param('id') roomId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(roomId, user.id, dto);
  }
}
