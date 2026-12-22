import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('AuthModule (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DB_DATABASE = 'petspot_test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();

    dataSource = app.get(DataSource);
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  afterEach(async () => {
    if (dataSource && dataSource.isInitialized) {
      await dataSource.query('TRUNCATE TABLE refresh_tokens CASCADE;');
      await dataSource.query('TRUNCATE TABLE profiles CASCADE;');
    }
  });

  // ── Test 1: Signup ───────────────────────────────────────────────────────────

  describe('POST /auth/signup', () => {
    it('should create a new user profile', async () => {
      const payload = {
        email: 'test@example.com',
        password: 'Password123!',
        display_name: 'Integration Test User',
        account_type: 'pet_owner',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/signup')
        .send(payload)
        .expect(201);

      expect(response.body.status).toBe('success');
      expect(response.body.data.user).toBeDefined();
      expect(response.body.data.user.email).toBe('test@example.com');
      expect(response.body.data.message).toBeDefined();
    });

    // ── Test 2: Duplicate email ────────────────────────────────────────────────

    it('should reject duplicate emails with 409 Conflict', async () => {
      const payload = {
        email: 'duplicate@example.com',
        password: 'Password123!',
        display_name: 'Test',
        account_type: 'pet_owner',
      };

      await request(app.getHttpServer()).post('/api/v1/auth/signup').send(payload).expect(201);
      await dataSource.query("UPDATE profiles SET is_verified = true WHERE email = 'duplicate@example.com';");

      await request(app.getHttpServer())
        .post('/api/v1/auth/signup')
        .send(payload)
        .expect(409);
    });
  });

  // ── Test 3 & 4: Login ────────────────────────────────────────────────────────

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
        email: 'login@example.com',
        password: 'Password123!',
        display_name: 'Login Test',
        account_type: 'pet_owner',
      });
    });

    it('should login and return tokens', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: 'login@example.com',
          password: 'Password123!',
        })
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(response.body.data.access_token).toBeDefined();
      expect(response.body.data.refresh_token).toBeDefined();
      expect(response.body.data.user).toBeDefined();
    });

    it('should reject wrong password with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: 'login@example.com',
          password: 'WrongPassword!',
        })
        .expect(401);
    });
  });

  // ── Test 5: Refresh Token ────────────────────────────────────────────────────

  describe('POST /auth/refresh', () => {
    it('should return a new access token given a valid refresh token', async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
        email: 'refresh@example.com',
        password: 'Password123!',
        display_name: 'Refresh Test',
        account_type: 'pet_owner',
      });

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'refresh@example.com', password: 'Password123!' })
        .expect(200);

      const refreshToken = loginRes.body.data.refresh_token;
      expect(refreshToken).toBeDefined();

      const refreshRes = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refresh_token: refreshToken })
        .expect(200);

      expect(refreshRes.body.status).toBe('success');
      expect(refreshRes.body.data.access_token).toBeDefined();
      expect(refreshRes.body.data.refresh_token).toBeDefined();
    });
  });
});
