import { Test, TestingModule } from '@nestjs/testing';
import { CommentsService } from './comments.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Comment } from '../entities/comment.entity';
import { HttpException } from '@nestjs/common';

describe('CommentsService', () => {
  let service: CommentsService;
  
  const mockCommentsRepo = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(Comment), useValue: mockCommentsRepo },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    jest.clearAllMocks();
  });

  describe('createComment', () => {
    it('should reject a reply to a reply', async () => {
      mockCommentsRepo.findOne.mockResolvedValue({ id: 'comment1', parent_comment_id: 'comment0' });
      await expect(service.createComment('user1', 'post1', { content: 'hello', parent_comment_id: 'comment1' })).rejects.toThrow(HttpException);
    });

    it('should save comment successfully', async () => {
      mockCommentsRepo.findOne.mockResolvedValue(null);
      mockCommentsRepo.create.mockReturnValue({ id: 'c2' });
      mockCommentsRepo.save.mockResolvedValue({ id: 'c2' });

      const res = await service.createComment('user1', 'post1', { content: 'hello' });
      expect(res.id).toBe('c2');
    });
  });

  describe('deleteComment', () => {
    it('should throw if not author', async () => {
      mockCommentsRepo.findOne.mockResolvedValue({ id: 'c1', author_id: 'user2' });
      await expect(service.deleteComment('user1', 'c1')).rejects.toThrow(HttpException);
    });
  });
});
