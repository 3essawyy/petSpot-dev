/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { BreedsService } from './breeds.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Breed } from './entities/breed.entity';

describe('BreedsService', () => {
  let service: BreedsService;
  const mockRepo: any = {
    find: jest.fn(),
    createQueryBuilder: jest.fn(),
    findOneBy: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BreedsService,
        {
          provide: getRepositoryToken(Breed),
          useValue: mockRepo,
        },
      ],
    }).compile();

    service = module.get<BreedsService>(BreedsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return breeds without query', async () => {
    const breeds = [{ id: '1', name: 'Golden Retriever', species: 'dog' }];
    mockRepo.find.mockResolvedValue(breeds);

    const result = await service.searchBreeds('dog' as any, '');
    expect(result).toEqual(breeds);
    expect(mockRepo.find).toHaveBeenCalledWith({ where: { species: 'dog' }, take: 20 });
  });
});
