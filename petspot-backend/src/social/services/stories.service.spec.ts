import { Test, TestingModule } from '@nestjs/testing';
import { StoriesService } from './stories.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Story } from '../entities/story.entity';
import { Follow } from '../entities/follow.entity';

describe('StoriesService', () => {
  let service: StoriesService;
  
  const mockStoriesRepo = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    })),
  };

  const mockFollowsRepo = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StoriesService,
        { provide: getRepositoryToken(Story), useValue: mockStoriesRepo },
        { provide: getRepositoryToken(Follow), useValue: mockFollowsRepo },
      ],
    }).compile();

    service = module.get<StoriesService>(StoriesService);
    jest.clearAllMocks();
  });

  describe('createStory', () => {
    it('should create a story', async () => {
      mockStoriesRepo.create.mockReturnValue({ id: 's1' });
      mockStoriesRepo.save.mockResolvedValue({ id: 's1' });

      const result = await service.createStory('user1', { media_url: 'http://test.com/a.jpg' });
      expect(result.id).toBe('s1');
      expect(mockStoriesRepo.create).toHaveBeenCalled();
    });
  });

  describe('getFeedStories', () => {
    it('should fetch stories from followed users', async () => {
      mockFollowsRepo.find.mockResolvedValue([{ following_id: 'user2' }]);
      const res = await service.getFeedStories('user1');
      expect(res).toEqual([]);
    });
  });
});
