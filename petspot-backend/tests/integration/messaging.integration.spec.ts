import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('MessagingModule (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let token1: string;
  let user1Id: string;
  let token2: string;
  let user2Id: string;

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
      await dataSource.query('TRUNCATE TABLE messages, thread_participants, threads, refresh_tokens, profiles CASCADE;');
    }
  });

  beforeEach(async () => {
    const res1 = await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
      email: 'user1@example.com',
      password: 'Password123!',
      display_name: 'Alice',
      account_type: 'pet_owner',
    });
    user1Id = res1.body.data.user.id;

    const login1 = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'user1@example.com',
      password: 'Password123!',
    });
    token1 = login1.body.data.access_token;

    const res2 = await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
      email: 'user2@example.com',
      password: 'Password123!',
      display_name: 'Bob',
      account_type: 'pet_owner',
    });
    user2Id = res2.body.data.user.id;

    const login2 = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'user2@example.com',
      password: 'Password123!',
    });
    token2 = login2.body.data.access_token;
  });

  // ── Test 1: Full thread flow ─────────────────────────────────────────────────

  describe('Direct Thread Creation & Messaging Flow', () => {
    it('should create thread, send message, list history, and mark as read', async () => {
      const threadRes = await request(app.getHttpServer())
        .post('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token1}`)
        .send({ recipient_user_id: user2Id })
        .expect(201);

      expect(threadRes.body.status).toBe('success');
      const threadId = threadRes.body.data.id;
      expect(threadId).toBeDefined();

      const msgRes = await request(app.getHttpServer())
        .post('/api/v1/messaging/messages')
        .set('Authorization', `Bearer ${token1}`)
        .send({ thread_id: threadId, content: 'Hello Bob! How is your dog?' })
        .expect(201);

      expect(msgRes.body.data.content).toBe('Hello Bob! How is your dog?');

      const bobThreads = await request(app.getHttpServer())
        .get('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      expect(bobThreads.body.data).toHaveLength(1);
      expect(bobThreads.body.data[0].id).toBe(threadId);

      const historyRes = await request(app.getHttpServer())
        .get(`/api/v1/messaging/threads/${threadId}/messages`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      expect(historyRes.body.data).toHaveLength(1);
      expect(historyRes.body.data[0].content).toBe('Hello Bob! How is your dog?');

      await request(app.getHttpServer())
        .patch(`/api/v1/messaging/threads/${threadId}/read`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);
    });

    // ── Test 2: Self-message rejected ────────────────────────────────────────

    it('should reject creating a thread with oneself', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token1}`)
        .send({ recipient_user_id: user1Id })
        .expect(400);
    });

    // ── Test 3: Empty thread list for new user ────────────────────────────────

    it('should return empty thread list for a user with no conversations', async () => {
      const threadsRes = await request(app.getHttpServer())
        .get('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(threadsRes.body.status).toBe('success');
      expect(Array.isArray(threadsRes.body.data)).toBeTruthy();
      expect(threadsRes.body.data).toHaveLength(0);
    });

    // ── Test 4: Multiple messages in thread ───────────────────────────────────

    it('should append multiple messages to a thread and return all in history', async () => {
      const threadRes = await request(app.getHttpServer())
        .post('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token1}`)
        .send({ recipient_user_id: user2Id })
        .expect(201);

      const threadId = threadRes.body.data.id;

      await request(app.getHttpServer())
        .post('/api/v1/messaging/messages')
        .set('Authorization', `Bearer ${token1}`)
        .send({ thread_id: threadId, content: 'First message' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/messaging/messages')
        .set('Authorization', `Bearer ${token2}`)
        .send({ thread_id: threadId, content: 'Second message reply' })
        .expect(201);

      const historyRes = await request(app.getHttpServer())
        .get(`/api/v1/messaging/threads/${threadId}/messages`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(historyRes.body.data.length).toBeGreaterThanOrEqual(2);
      const contents = historyRes.body.data.map((m: { content: string }) => m.content);
      expect(contents).toContain('First message');
      expect(contents).toContain('Second message reply');
    });

    // ── Test 5: Mark-as-read is idempotent ────────────────────────────────────

    it('should handle mark-as-read idempotently (calling twice returns 200 both times)', async () => {
      const threadRes = await request(app.getHttpServer())
        .post('/api/v1/messaging/threads')
        .set('Authorization', `Bearer ${token1}`)
        .send({ recipient_user_id: user2Id })
        .expect(201);

      const threadId = threadRes.body.data.id;

      await request(app.getHttpServer())
        .patch(`/api/v1/messaging/threads/${threadId}/read`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);

      // Call again — should still return 200 (idempotent)
      await request(app.getHttpServer())
        .patch(`/api/v1/messaging/threads/${threadId}/read`)
        .set('Authorization', `Bearer ${token2}`)
        .expect(200);
    });
  });
});
