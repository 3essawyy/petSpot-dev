import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('UsersModule (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let accessToken: string;
  let userId: string;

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

  beforeEach(async () => {
    if (dataSource && dataSource.isInitialized) {
      await dataSource.query('TRUNCATE TABLE refresh_tokens CASCADE;');
      await dataSource.query('TRUNCATE TABLE profiles CASCADE;');
    }

    await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
      email: 'user_integration@example.com',
      password: 'Password123!',
      display_name: 'Integration User',
      account_type: 'pet_owner',
    });

    const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'user_integration@example.com',
      password: 'Password123!',
    });

    accessToken = loginRes.body.data.access_token;
    userId = loginRes.body.data.user.id;
  });

  // ── Test 1: GET /users/me ────────────────────────────────────────────────────

  describe('GET /users/me', () => {
    it('should return the current users profile', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(response.body.data.id).toBe(userId);
      expect(response.body.data.email).toBe('user_integration@example.com');
      expect(response.body.data.display_name).toBe('Integration User');
    });

    // ── Test 2: Unauthenticated rejected ────────────────────────────────────

    it('should reject unauthenticated requests with 401', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .expect(401);
    });
  });

  // ── Test 3 & 4: PATCH /users/me ─────────────────────────────────────────────

  describe('PATCH /users/me', () => {
    it('should update the profile display_name and bio', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          display_name: 'Updated Name',
          bio: 'This is a test bio',
        })
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(response.body.data.display_name).toBe('Updated Name');
      expect(response.body.data.bio).toBe('This is a test bio');
    });

    // ── Test 4: Verify update persists via GET /users/me ────────────────────

    it('should reflect the update when fetching GET /users/me after PATCH', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ display_name: 'PersistCheck', bio: 'Persisted bio' })
        .expect(200);

      const getRes = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(getRes.body.data.display_name).toBe('PersistCheck');
      expect(getRes.body.data.bio).toBe('Persisted bio');
    });
  });

  // ── Test 5: PATCH /users/me rejects unauthenticated ─────────────────────────

  describe('PATCH /users/me (auth guard)', () => {
    it('should reject PATCH /users/me when no auth token is provided', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/users/me')
        .send({ display_name: 'No Auth' })
        .expect(401);
    });
  });
});
