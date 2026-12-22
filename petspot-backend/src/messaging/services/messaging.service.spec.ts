import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { MessagingService } from './messaging.service';
import { Thread } from '../entities/thread.entity';
import { ThreadParticipant } from '../entities/thread-participant.entity';
import { Message, MessageType } from '../entities/message.entity';
import { Profile } from '../../auth/entities/profile.entity';
import { PushService } from './push.service';

describe('MessagingService', () => {
  let service: MessagingService;
  let threadsRepoMock: Partial<Record<keyof Repository<Thread>, jest.Mock>>;
  let participantsRepoMock: Partial<Record<keyof Repository<ThreadParticipant>, jest.Mock>>;
  let messagesRepoMock: Partial<Record<keyof Repository<Message>, jest.Mock>>;
  let profilesRepoMock: Partial<Record<keyof Repository<Profile>, jest.Mock>>;
  let pushServiceMock: { sendPushNotification: jest.Mock };
  let dataSourceMock: { transaction: jest.Mock };

  const senderId = 'user-uuid-1';
  const recipientId = 'user-uuid-2';
  const threadId = 'thread-uuid-1';

  beforeEach(async () => {
    threadsRepoMock = {
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
    };

    participantsRepoMock = {
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      }),
    };

    messagesRepoMock = {
      create: jest.fn((data) => data),
      save: jest.fn((data) => Promise.resolve({ id: 'msg-uuid-1', ...data })),
      find: jest.fn(),
    };

    profilesRepoMock = {
      findOne: jest.fn(),
    };

    pushServiceMock = {
      sendPushNotification: jest.fn().mockResolvedValue(undefined),
    };

    dataSourceMock = {
      transaction: jest.fn((cb) =>
        cb({
          create: jest.fn((_entity, data) => data),
          save: jest.fn((data) =>
            Array.isArray(data)
              ? Promise.resolve(data)
              : Promise.resolve({ id: threadId, ...data }),
          ),
          findOne: jest.fn().mockResolvedValue({ id: threadId, participants: [] }),
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagingService,
        { provide: getRepositoryToken(Thread), useValue: threadsRepoMock },
        { provide: getRepositoryToken(ThreadParticipant), useValue: participantsRepoMock },
        { provide: getRepositoryToken(Message), useValue: messagesRepoMock },
        { provide: getRepositoryToken(Profile), useValue: profilesRepoMock },
        { provide: PushService, useValue: pushServiceMock },
        { provide: DataSource, useValue: dataSourceMock },
      ],
    }).compile();

    service = module.get<MessagingService>(MessagingService);
  });

  describe('createOrGetThread', () => {
    it('should throw BadRequestException if sender and recipient are the same user', async () => {
      await expect(
        service.createOrGetThread(senderId, { recipient_user_id: senderId }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if recipient profile does not exist', async () => {
      (profilesRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(
        service.createOrGetThread(senderId, { recipient_user_id: recipientId }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should create new thread if no existing thread exists', async () => {
      (profilesRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: recipientId });

      const thread = await service.createOrGetThread(senderId, { recipient_user_id: recipientId });
      expect(thread.id).toBe(threadId);
    });
  });

  describe('getUserThreads', () => {
    it('should return empty array if user has no thread participants', async () => {
      (participantsRepoMock.find as jest.Mock).mockResolvedValueOnce([]);

      const result = await service.getUserThreads(senderId);
      expect(result).toEqual([]);
    });

    it('should return user threads sorted by last_message_at', async () => {
      (participantsRepoMock.find as jest.Mock).mockResolvedValueOnce([{ thread_id: threadId }]);
      (threadsRepoMock.find as jest.Mock).mockResolvedValueOnce([{ id: threadId, is_archived: false }]);

      const result = await service.getUserThreads(senderId);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(threadId);
    });
  });

  describe('sendMessage', () => {
    it('should send a message and trigger push notification', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({
        id: 'part-1',
        thread_id: threadId,
        user_id: senderId,
      });

      (participantsRepoMock.find as jest.Mock).mockResolvedValueOnce([
        { id: 'part-1', thread_id: threadId, user_id: senderId },
        { id: 'part-2', thread_id: threadId, user_id: recipientId, is_muted: false, user: { device_tokens: ['token-1'] } },
      ]);

      (profilesRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: senderId, display_name: 'Joe' });

      const message = await service.sendMessage(senderId, {
        thread_id: threadId,
        content: 'Hello there!',
        type: MessageType.TEXT,
      });

      expect(message.content).toBe('Hello there!');
      expect(pushServiceMock.sendPushNotification).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user sends message to a thread they do not belong to', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(
        service.sendMessage(senderId, {
          thread_id: threadId,
          content: 'Unauthorized message',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getThreadMessages', () => {
    it('should return thread messages for participant', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: 'part-1', thread_id: threadId, user_id: senderId });
      (messagesRepoMock.find as jest.Mock).mockResolvedValueOnce([{ id: 'msg-1', content: 'Hello' }]);

      const messages = await service.getThreadMessages(senderId, threadId, 50, 0);
      expect(messages).toHaveLength(1);
      expect(messages[0].content).toBe('Hello');
    });

    it('should throw ForbiddenException if requesting user is not in thread', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.getThreadMessages(senderId, threadId)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('markThreadAsRead', () => {
    it('should update last_read_at timestamp for participant', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce({ id: 'part-1', thread_id: threadId, user_id: senderId });

      await service.markThreadAsRead(senderId, threadId);
      expect(participantsRepoMock.update).toHaveBeenCalledWith('part-1', expect.objectContaining({ last_read_at: expect.any(Date) }));
    });

    it('should throw ForbiddenException if user is not in thread', async () => {
      (participantsRepoMock.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.markThreadAsRead(senderId, threadId)).rejects.toThrow(ForbiddenException);
    });
  });
});

