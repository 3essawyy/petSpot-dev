/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PetsService } from './pets.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Pet } from './entities/pet.entity';
import { NotFoundException } from '@nestjs/common';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockImplementation(() => Promise.resolve('https://presigned-url.com')),
}));

jest.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: jest.fn().mockImplementation(() => ({})),
    PutObjectCommand: jest.fn().mockImplementation(() => ({})),
  };
});

describe('PetsService', () => {
  let service: PetsService;
  const mockRepo: any = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  let configService: any;

  beforeEach(async () => {
    configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'AWS_REGION') return 'eu-central-1';
        if (key === 'S3_BUCKET_NAME') return 'test-bucket';
        if (key === 'CLOUDFRONT_DOMAIN') return 'cdn.test.com';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PetsService,
        {
          provide: getRepositoryToken(Pet),
          useValue: mockRepo,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = module.get<PetsService>(PetsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should create a pet', async () => {
    const ownerId = 'owner-123';
    const createDto = { name: 'Rex', species: 'dog' as any };
    mockRepo.create.mockReturnValue({ owner_id: ownerId, ...createDto });
    mockRepo.save.mockResolvedValue({ id: 'pet-123', owner_id: ownerId, ...createDto });

    const result = await service.create(ownerId, createDto as any);
    expect(result).toEqual({ id: 'pet-123', owner_id: ownerId, ...createDto });
    expect(mockRepo.create).toHaveBeenCalled();
    expect(mockRepo.save).toHaveBeenCalled();
  });

  it('should get a pet by id', async () => {
    const pet = { id: 'pet-123', name: 'Rex' };
    mockRepo.findOne.mockResolvedValue(pet);

    const result = await service.findOne('pet-123');
    expect(result).toEqual(pet);
  });

  it('should throw NotFoundException if pet not found', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne('pet-123')).rejects.toThrow(NotFoundException);
  });
});
