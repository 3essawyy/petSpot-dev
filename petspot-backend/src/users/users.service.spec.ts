/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { UsersService } from './users.service';
import { Profile } from '../auth/entities/profile.entity';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(),
}));

jest.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: jest.fn().mockImplementation(() => ({})),
    PutObjectCommand: jest.fn().mockImplementation(() => ({})),
  };
});

describe('UsersService', () => {
  let service: UsersService;
  let profilesRepo: any;
  let configService: any;

  beforeEach(async () => {
    profilesRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };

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
        UsersService,
        {
          provide: getRepositoryToken(Profile),
          useValue: profilesRepo,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getMe', () => {
    it('should return the user profile if found', async () => {
      const mockProfile = { id: 'user-id', display_name: 'Test User' };
      profilesRepo.findOne.mockResolvedValue(mockProfile);

      const result = await service.getMe('user-id');

      expect(profilesRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'user-id' },
        select: expect.any(Object),
      });
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException if user is not found', async () => {
      profilesRepo.findOne.mockResolvedValue(null);

      await expect(service.getMe('user-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateProfile', () => {
    it('should update and return the profile', async () => {
      const mockProfile = { id: 'user-id', display_name: 'Old Name' };
      profilesRepo.findOne.mockResolvedValue(mockProfile);
      profilesRepo.save.mockResolvedValue({ ...mockProfile, display_name: 'New Name' });

      const result = await service.updateProfile('user-id', { display_name: 'New Name' });

      expect(profilesRepo.findOne).toHaveBeenCalledWith({ where: { id: 'user-id' } });
      expect(profilesRepo.save).toHaveBeenCalledWith({ id: 'user-id', display_name: 'New Name' });
      expect(result.display_name).toBe('New Name');
    });

    it('should throw NotFoundException if user is not found', async () => {
      profilesRepo.findOne.mockResolvedValue(null);

      await expect(service.updateProfile('user-id', { display_name: 'New Name' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAvatarUploadUrl', () => {
    it('should return a presigned URL and CDN URL', async () => {
      (getSignedUrl as jest.Mock<any>).mockResolvedValue('https://presigned.url');

      const result = await service.getAvatarUploadUrl('user-id', { mime_type: 'image/jpeg' });

      expect(getSignedUrl).toHaveBeenCalled();
      expect(result).toHaveProperty('upload_url', 'https://presigned.url');
      expect(result).toHaveProperty('cdn_url');
      expect(result.cdn_url).toContain('cdn.test.com');
      expect(result).toHaveProperty('key');
    });
  });

  describe('deleteAccount', () => {
    it('should soft delete the account', async () => {
      profilesRepo.findOne.mockResolvedValue({ id: 'user-id' });
      profilesRepo.update.mockResolvedValue({});

      const result = await service.deleteAccount('user-id', { confirm: true });

      expect(profilesRepo.update).toHaveBeenCalledWith('user-id', {
        is_active: false,
        deleted_at: expect.any(Date),
      });
      expect(result).toHaveProperty('message');
    });
  });

  describe('registerDeviceToken', () => {
    it('should append a new device token', async () => {
      profilesRepo.findOne.mockResolvedValue({ id: 'user-id', device_tokens: [] });
      profilesRepo.update.mockResolvedValue({});

      const result = await service.registerDeviceToken('user-id', { token: 'token123', platform: 'ios' });

      expect(profilesRepo.update).toHaveBeenCalledWith('user-id', {
        device_tokens: [{ token: 'token123', platform: 'ios' }],
      });
      expect(result).toHaveProperty('message');
    });
  });
});
