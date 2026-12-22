import { Test, TestingModule } from '@nestjs/testing';
import { PostsService } from './posts.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Post } from '../entities/post.entity';
import { PostLike } from '../entities/post-like.entity';
import { Follow } from '../entities/follow.entity';
import { SocialService } from './social.service';
import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

describe('PostsService', () => {
  let service: PostsService;
  
  const mockPostsRepo = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    })),
  };

  const mockPostLikesRepo = {
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockFollowsRepo = {
    find: jest.fn(),
  };

  const mockSocialService = {
    getBlockedUserIds: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: getRepositoryToken(Post), useValue: mockPostsRepo },
        { provide: getRepositoryToken(PostLike), useValue: mockPostLikesRepo },
        { provide: getRepositoryToken(Follow), useValue: mockFollowsRepo },
        { provide: SocialService, useValue: mockSocialService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'AWS_REGION') return 'eu-central-1';
              if (key === 'S3_BUCKET_NAME') return 'petspot-media';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
    jest.clearAllMocks();
  });

  describe('createPost', () => {
    it('should create a new post', async () => {
      const dto = { caption: 'Hello', media_urls: [] };
      mockPostsRepo.create.mockReturnValue({ id: 'post1', author_id: 'user1', ...dto });
      mockPostsRepo.save.mockResolvedValue({ id: 'post1', author_id: 'user1', ...dto });

      const result = await service.createPost('user1', dto);
      expect(result).toHaveProperty('id', 'post1');
      expect(mockPostsRepo.create).toHaveBeenCalledWith({ author_id: 'user1', caption: 'Hello', media_urls: [], location_city: undefined });
      expect(mockPostsRepo.save).toHaveBeenCalled();
    });
  });

  describe('deletePost', () => {
    it('should delete if author matches', async () => {
      mockPostsRepo.findOne.mockResolvedValue({ id: 'post1', author_id: 'user1' });
      await service.deletePost('user1', 'post1');
      expect(mockPostsRepo.remove).toHaveBeenCalled();
    });

    it('should throw Forbidden if author does not match', async () => {
      mockPostsRepo.findOne.mockResolvedValue({ id: 'post1', author_id: 'user2' });
      await expect(service.deletePost('user1', 'post1')).rejects.toThrow(HttpException);
    });
  });

  describe('getFeed', () => {
    it('should query follows and blocks', async () => {
      mockFollowsRepo.find.mockResolvedValue([{ following_id: 'user2' }]);
      mockSocialService.getBlockedUserIds.mockResolvedValue(['user3']);
      
      const feed = await service.getFeed('user1', { limit: 10 });
      expect(feed).toEqual([]);
      expect(mockFollowsRepo.find).toHaveBeenCalledWith({ where: { follower_id: 'user1' }, select: { following_id: true } });
      expect(mockSocialService.getBlockedUserIds).toHaveBeenCalledWith('user1');
    });
  });
});
