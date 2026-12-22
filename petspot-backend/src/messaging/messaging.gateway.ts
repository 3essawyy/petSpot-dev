import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { MessagingService } from './services/messaging.service';
import { SendMessageDto } from './dto/send-message.dto';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class MessagingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MessagingGateway.name);

  constructor(private readonly messagingService: MessagingService) {}

  handleConnection(client: Socket): void {
    this.logger.log(`Socket client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Socket client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_thread')
  handleJoinThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { thread_id: string },
  ): void {
    if (data?.thread_id) {
      client.join(`thread_${data.thread_id}`);
      this.logger.log(`Client ${client.id} joined room: thread_${data.thread_id}`);
    }
  }

  @SubscribeMessage('leave_thread')
  handleLeaveThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { thread_id: string },
  ): void {
    if (data?.thread_id) {
      client.leave(`thread_${data.thread_id}`);
      this.logger.log(`Client ${client.id} left room: thread_${data.thread_id}`);
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sender_user_id: string; dto: SendMessageDto },
  ): Promise<void> {
    try {
      const message = await this.messagingService.sendMessage(data.sender_user_id, data.dto);
      this.server.to(`thread_${data.dto.thread_id}`).emit('new_message', message);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send message';
      client.emit('error', { message });
    }
  }

  @SubscribeMessage('typing_start')
  handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { thread_id: string; user_id: string },
  ): void {
    client.to(`thread_${data.thread_id}`).emit('user_typing', {
      thread_id: data.thread_id,
      user_id: data.user_id,
      is_typing: true,
    });
  }

  @SubscribeMessage('typing_stop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { thread_id: string; user_id: string },
  ): void {
    client.to(`thread_${data.thread_id}`).emit('user_typing', {
      thread_id: data.thread_id,
      user_id: data.user_id,
      is_typing: false,
    });
  }
}
