import { Test, TestingModule } from '@nestjs/testing';
import { SocialService } from './social.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Follow } from '../entities/follow.entity';
import { Block } from '../entities/block.entity';
import { HttpException } from '@nestjs/common';

describe('SocialService', () => {
  let service: SocialService;
  
  const mockFollowsRepo = {
    save: jest.fn(),
    delete: jest.fn(),
    findOne: jest.fn(),
  };

  const mockBlocksRepo = {
    save: jest.fn(),
    delete: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SocialService,
        { provide: getRepositoryToken(Follow), useValue: mockFollowsRepo },
        { provide: getRepositoryToken(Block), useValue: mockBlocksRepo },
      ],
    }).compile();

    service = module.get<SocialService>(SocialService);
    jest.clearAllMocks();
  });

  describe('followUser', () => {
    it('should throw if self follow', async () => {
      await expect(service.followUser('u1', 'u1')).rejects.toThrow(HttpException);
    });

    it('should throw if blocked', async () => {
      mockBlocksRepo.findOne.mockResolvedValue({ blocker_id: 'u2', blocked_id: 'u1' });
      await expect(service.followUser('u1', 'u2')).rejects.toThrow(HttpException);
    });

    it('should save follow', async () => {
      mockBlocksRepo.findOne.mockResolvedValue(null);
      mockFollowsRepo.save.mockResolvedValue({ follower_id: 'u1', following_id: 'u2' });
      await service.followUser('u1', 'u2');
      expect(mockFollowsRepo.save).toHaveBeenCalled();
    });
  });
});
