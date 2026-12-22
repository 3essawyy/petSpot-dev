import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Thread, ThreadType, ThreadContextType } from '../entities/thread.entity';
import { ThreadParticipant } from '../entities/thread-participant.entity';
import { Message, MessageType } from '../entities/message.entity';
import { Profile } from '../../auth/entities/profile.entity';
import { CreateThreadDto } from '../dto/create-thread.dto';
import { SendMessageDto } from '../dto/send-message.dto';
import { PushService } from './push.service';

@Injectable()
export class MessagingService {
  constructor(
    @InjectRepository(Thread)
    private readonly threadsRepo: Repository<Thread>,
    @InjectRepository(ThreadParticipant)
    private readonly participantsRepo: Repository<ThreadParticipant>,
    @InjectRepository(Message)
    private readonly messagesRepo: Repository<Message>,
    @InjectRepository(Profile)
    private readonly profilesRepo: Repository<Profile>,
    private readonly pushService: PushService,
    private readonly dataSource: DataSource,
  ) {}

  async createOrGetThread(senderUserId: string, dto: CreateThreadDto): Promise<Thread> {
    if (senderUserId === dto.recipient_user_id) {
      throw new BadRequestException('Cannot create a chat thread with yourself');
    }

    const recipient = await this.profilesRepo.findOne({ where: { id: dto.recipient_user_id } });
    if (!recipient) {
      throw new NotFoundException(`Recipient with ID ${dto.recipient_user_id} not found`);
    }

    // Check for existing direct thread between these two users
    const existingParticipant = await this.participantsRepo.createQueryBuilder('p1')
      .innerJoin('thread_participants', 'p2', 'p1.thread_id = p2.thread_id')
      .innerJoin('threads', 't', 't.id = p1.thread_id')
      .where('p1.user_id = :senderUserId', { senderUserId })
      .andWhere('p2.user_id = :recipientId', { recipientId: dto.recipient_user_id })
      .andWhere('t.type = :type', { type: ThreadType.DIRECT })
      .getOne();

    if (existingParticipant) {
      const existingThread = await this.threadsRepo.findOne({
        where: { id: existingParticipant.thread_id },
        relations: { participants: { user: true } },
      });
      if (existingThread) {
        return existingThread;
      }
    }

    // Create new thread & participants atomically
    return this.dataSource.transaction(async (manager) => {
      const thread = manager.create(Thread, {
        type: ThreadType.DIRECT,
        context_type: dto.context_type || ThreadContextType.GENERAL,
        context_id: dto.context_id,
        last_message_at: new Date(),
      });
      const savedThread = await manager.save(thread);

      const p1 = manager.create(ThreadParticipant, {
        thread_id: savedThread.id,
        user_id: senderUserId,
      });

      const p2 = manager.create(ThreadParticipant, {
        thread_id: savedThread.id,
        user_id: dto.recipient_user_id,
      });

      await manager.save([p1, p2]);

      const fullThread = await manager.findOne(Thread, {
        where: { id: savedThread.id },
        relations: { participants: { user: true } },
      });

      return fullThread!;
    });
  }

  async getUserThreads(userId: string): Promise<Thread[]> {
    const userParticipants = await this.participantsRepo.find({
      select: { thread_id: true },
      where: { user_id: userId },
    });

    const threadIds = userParticipants.map((p) => p.thread_id);
    if (threadIds.length === 0) {
      return [];
    }

    return this.threadsRepo.find({
      where: threadIds.map((id) => ({ id, is_archived: false })),
      relations: { participants: { user: true }, messages: true },
      order: { last_message_at: 'DESC' },
    });
  }

  async sendMessage(senderUserId: string, dto: SendMessageDto): Promise<Message> {
    const participant = await this.participantsRepo.findOne({
      where: { thread_id: dto.thread_id, user_id: senderUserId },
    });

    if (!participant) {
      throw new ForbiddenException('You are not a participant in this thread');
    }

    const message = this.messagesRepo.create({
      thread_id: dto.thread_id,
      sender_id: senderUserId,
      type: dto.type || MessageType.TEXT,
      content: dto.content,
      media_url: dto.media_url,
      read_by: [senderUserId],
    });

    const savedMessage = await this.messagesRepo.save(message);

    // Update thread last_message_at timestamp
    await this.threadsRepo.update(dto.thread_id, {
      last_message_at: new Date(),
    });

    // Notify other participants via Push Service
    const otherParticipants = await this.participantsRepo.find({
      where: { thread_id: dto.thread_id },
      relations: { user: true },
    });

    const senderProfile = await this.profilesRepo.findOne({ where: { id: senderUserId } });
    const senderName = senderProfile?.display_name || 'PetSpot User';

    for (const p of otherParticipants) {
      if (p.user_id !== senderUserId && !p.is_muted && p.user?.device_tokens) {
        const tokens = p.user.device_tokens.map((t) => typeof t === 'string' ? t : t.token);
        await this.pushService.sendPushNotification(
          tokens,
          `New message from ${senderName}`,
          dto.content.substring(0, 100),
          { thread_id: dto.thread_id, message_id: savedMessage.id },
        );
      }
    }

    return savedMessage;
  }

  async getThreadMessages(userId: string, threadId: string, limit = 50, offset = 0): Promise<Message[]> {
    const participant = await this.participantsRepo.findOne({
      where: { thread_id: threadId, user_id: userId },
    });

    if (!participant) {
      throw new ForbiddenException('You do not have permission to view messages in this thread');
    }

    return this.messagesRepo.find({
      where: { thread_id: threadId },
      relations: { sender: true },
      order: { created_at: 'DESC' },
      take: limit,
      skip: offset,
    });
  }

  async markThreadAsRead(userId: string, threadId: string): Promise<void> {
    const participant = await this.participantsRepo.findOne({
      where: { thread_id: threadId, user_id: userId },
    });

    if (!participant) {
      throw new ForbiddenException('You are not a participant in this thread');
    }

    await this.participantsRepo.update(participant.id, {
      last_read_at: new Date(),
    });
  }
}
