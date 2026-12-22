import { Test, TestingModule } from '@nestjs/testing';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './services/messaging.service';

describe('MessagingGateway', () => {
  let gateway: MessagingGateway;
  let messagingServiceMock: { sendMessage: jest.Mock };
  let clientMock: { join: jest.Mock; leave: jest.Mock; to: jest.Mock; emit: jest.Mock; id: string };

  beforeEach(async () => {
    messagingServiceMock = {
      sendMessage: jest.fn(),
    };

    clientMock = {
      id: 'socket-client-1',
      join: jest.fn(),
      leave: jest.fn(),
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagingGateway,
        { provide: MessagingService, useValue: messagingServiceMock },
      ],
    }).compile();

    gateway = module.get<MessagingGateway>(MessagingGateway);
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as unknown as import('socket.io').Server;
  });

  it('should allow client to join room', () => {
    gateway.handleJoinThread(clientMock as unknown as import('socket.io').Socket, { thread_id: 'thread-1' });
    expect(clientMock.join).toHaveBeenCalledWith('thread_thread-1');
  });

  it('should emit user_typing event on typing_start', () => {
    gateway.handleTypingStart(clientMock as unknown as import('socket.io').Socket, { thread_id: 'thread-1', user_id: 'user-1' });
    expect(clientMock.to).toHaveBeenCalledWith('thread_thread-1');
  });
});
