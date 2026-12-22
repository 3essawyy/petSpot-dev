/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { AuthService } from './auth.service';
import { Profile, AccountType, UserRole } from './entities/profile.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { MailService } from '../mail/mail.service';

// Mock dependencies
jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
  verify: jest.fn(),
  decode: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let profilesRepo: any;
  let refreshTokensRepo: any;
  let configService: any;
  let mailService: any;

  beforeEach(async () => {
    profilesRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest.fn(),
      update: jest.fn(),
    };

    refreshTokensRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest.fn(),
      delete: jest.fn(),
    };

    configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'JWT_SECRET') return 'secret';
        if (key === 'JWT_REFRESH_SECRET') return 'refresh_secret';
        if (key === 'JWT_EXPIRY') return '1h';
        if (key === 'JWT_REFRESH_EXPIRY') return '30d';
        return null;
      }),
    };

    mailService = {
      sendVerificationEmail: jest.fn().mockImplementation(() => Promise.resolve()),
      sendPasswordResetEmail: jest.fn().mockImplementation(() => Promise.resolve()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(Profile),
          useValue: profilesRepo,
        },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: refreshTokensRepo,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
        {
          provide: MailService,
          useValue: mailService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('signup', () => {
    it('should successfully create a new user profile', async () => {
      profilesRepo.findOne.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock<any>).mockResolvedValue('hashed_password');
      profilesRepo.save.mockResolvedValue({ id: 'user-id', email: 'test@test.com', display_name: 'Test' });

      const result = await service.signup({
        email: 'test@test.com',
        password: 'password123',
        display_name: 'Test',
        account_type: AccountType.PET_OWNER,
      });

      expect(profilesRepo.findOne).toHaveBeenCalledWith({ where: { email: 'test@test.com' } });
      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 12);
      expect(profilesRepo.create).toHaveBeenCalled();
      expect(profilesRepo.save).toHaveBeenCalled();
      expect(result.user).toEqual({ id: 'user-id', email: 'test@test.com', display_name: 'Test' });
    });

    it('should throw ConflictException if email already exists', async () => {
      profilesRepo.findOne.mockResolvedValue({ id: 'existing-id', is_verified: true });

      await expect(
        service.signup({
          email: 'test@test.com',
          password: 'password123',
          display_name: 'Test',
          account_type: AccountType.PET_OWNER,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('should successfully log in and return tokens', async () => {
      const mockProfile = {
        id: 'user-id',
        email: 'test@test.com',
        password_hash: 'hashed_password',
        is_active: true,
        is_suspended: false,
        display_name: 'Test',
        roles: [UserRole.OWNER],
        account_type: AccountType.PET_OWNER,
      };

      profilesRepo.findOne.mockResolvedValue(mockProfile);
      (bcrypt.compare as jest.Mock<any>).mockResolvedValue(true);
      (jwt.sign as jest.Mock<any>).mockReturnValue('mocked_token');
      (jwt.decode as jest.Mock<any>).mockReturnValue({ exp: 123456789 });
      refreshTokensRepo.save.mockResolvedValue({});
      profilesRepo.update.mockResolvedValue({});

      const result = await service.login({ email: 'test@test.com', password: 'password123' });

      expect(profilesRepo.findOne).toHaveBeenCalledWith({ where: { email: 'test@test.com' } });
      expect(bcrypt.compare).toHaveBeenCalledWith('password123', 'hashed_password');
      expect(jwt.sign).toHaveBeenCalledTimes(2);
      expect(refreshTokensRepo.save).toHaveBeenCalled();
      expect(profilesRepo.update).toHaveBeenCalledWith('user-id', { last_login_at: expect.any(Date) });
      expect(result).toHaveProperty('access_token', 'mocked_token');
      expect(result).toHaveProperty('refresh_token', 'mocked_token');
      expect(result).toHaveProperty('expires_at', 123456789);
      expect(result.user).toBeDefined();
    });

    it('should throw UnauthorizedException on invalid credentials', async () => {
      profilesRepo.findOne.mockResolvedValue(null);

      await expect(
        service.login({ email: 'test@test.com', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw ForbiddenException if account is inactive', async () => {
      const mockProfile = {
        id: 'user-id',
        password_hash: 'hashed_password',
        is_active: false,
      };

      profilesRepo.findOne.mockResolvedValue(mockProfile);
      (bcrypt.compare as jest.Mock<any>).mockResolvedValue(true);

      await expect(
        service.login({ email: 'test@test.com', password: 'password123' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('refreshToken', () => {
    it('should issue new tokens if refresh token is valid', async () => {
      (jwt.verify as jest.Mock).mockReturnValue({ sub: 'user-id' });
      refreshTokensRepo.findOne.mockResolvedValue({ id: 'token-id', expires_at: new Date(Date.now() + 10000) });
      profilesRepo.findOne.mockResolvedValue({ id: 'user-id' });
      refreshTokensRepo.delete.mockResolvedValue({});
      (jwt.sign as jest.Mock).mockReturnValue('new_mocked_token');
      (jwt.decode as jest.Mock).mockReturnValue({ exp: 123456789 });
      refreshTokensRepo.save.mockResolvedValue({});

      const result = await service.refreshToken({ refresh_token: 'valid_token' });

      expect(jwt.verify).toHaveBeenCalledWith('valid_token', 'refresh_secret');
      expect(refreshTokensRepo.findOne).toHaveBeenCalled();
      expect(profilesRepo.findOne).toHaveBeenCalledWith({ where: { id: 'user-id' } });
      expect(refreshTokensRepo.delete).toHaveBeenCalledWith({ id: 'token-id' });
      expect(result).toHaveProperty('access_token', 'new_mocked_token');
    });

    it('should throw UnauthorizedException if refresh token is invalid', async () => {
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('invalid');
      });

      await expect(service.refreshToken({ refresh_token: 'invalid_token' })).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('should delete refresh tokens and device tokens if allDevices is true', async () => {
      refreshTokensRepo.delete.mockResolvedValue({});
      profilesRepo.update.mockResolvedValue({});

      await service.logout('user-id', 'access_token', true);

      expect(refreshTokensRepo.delete).toHaveBeenCalledWith({ user_id: 'user-id' });
      expect(profilesRepo.update).toHaveBeenCalledWith('user-id', { device_tokens: [] });
    });
  });
});
