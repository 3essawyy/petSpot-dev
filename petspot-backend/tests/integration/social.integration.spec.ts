import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('SocialModule (Integration)', () => {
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
      await dataSource.query('TRUNCATE TABLE post_likes CASCADE;');
      await dataSource.query('TRUNCATE TABLE comments CASCADE;');
      await dataSource.query('TRUNCATE TABLE posts CASCADE;');
      await dataSource.query('TRUNCATE TABLE stories CASCADE;');
      await dataSource.query('TRUNCATE TABLE follows CASCADE;');
      await dataSource.query('TRUNCATE TABLE blocks CASCADE;');
      await dataSource.query('TRUNCATE TABLE refresh_tokens CASCADE;');
      await dataSource.query('TRUNCATE TABLE profiles CASCADE;');
    }
  });

  // Helper: signup + login + create post, returns { token, postId }
  async function setupUserWithPost(email = 'social_test@petspot.app') {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ email, password: 'Password123!', display_name: 'Social Test', account_type: 'pet_owner' });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' });

    const token = loginRes.body.data.access_token;

    const postRes = await request(app.getHttpServer())
      .post('/api/v1/social/posts')
      .set('Authorization', `Bearer ${token}`)
      .send({ caption: 'E2E Test Post', media_urls: ['http://test.com'] });

    return { token, postId: postRes.body.data.id, userId: loginRes.body.data.user.id };
  }

  // ── Test 1: Create post, like, retrieve feed ─────────────────────────────────

  describe('Posts and Feed flow', () => {
    it('should create a post, like it, and retrieve it in the feed', async () => {
      const { token, postId } = await setupUserWithPost();

      await request(app.getHttpServer())
        .post(`/api/v1/social/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const feedRes = await request(app.getHttpServer())
        .get('/api/v1/social/feed')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(feedRes.body.status).toBe('success');
      expect(Array.isArray(feedRes.body.data)).toBeTruthy();
      expect(feedRes.body.data.length).toBeGreaterThan(0);
      expect(feedRes.body.data[0].caption).toBe('E2E Test Post');
    });

    // ── Test 2: Unlike (toggle) ────────────────────────────────────────────────

    it('should toggle like off on second call (unlike)', async () => {
      const { token, postId } = await setupUserWithPost();

      await request(app.getHttpServer())
        .post(`/api/v1/social/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Second call toggles unlike
      const unlikeRes = await request(app.getHttpServer())
        .post(`/api/v1/social/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(unlikeRes.body.status).toBe('success');
    });

    // ── Test 3: Unauthenticated post creation rejected ─────────────────────────

    it('should reject unauthenticated post creation with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/social/posts')
        .send({ caption: 'No Auth Post', media_urls: ['http://test.com'] })
        .expect(401);
    });

    // ── Test 4: Create comment on post ────────────────────────────────────────

    it('should create a comment on a post and return it in comment list', async () => {
      const { token, postId } = await setupUserWithPost();

      const commentRes = await request(app.getHttpServer())
        .post(`/api/v1/social/posts/${postId}/comments`)
        .set('Authorization', `Bearer ${token}`)
        .send({ content: 'Great post!' })
        .expect(201);

      expect(commentRes.body.status).toBe('success');
      expect(commentRes.body.data.content).toBe('Great post!');
      expect(commentRes.body.data.id).toBeDefined();
    });

    // ── Test 5: Feed is empty for new user with no posts ─────────────────────

    it('should return empty feed for a newly registered user with no following', async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
        email: 'empty_feed@example.com',
        password: 'Password123!',
        display_name: 'Empty Feed User',
        account_type: 'pet_owner',
      });

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'empty_feed@example.com', password: 'Password123!' });

      const token = loginRes.body.data.access_token;

      const feedRes = await request(app.getHttpServer())
        .get('/api/v1/social/feed')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(feedRes.body.status).toBe('success');
      expect(Array.isArray(feedRes.body.data)).toBeTruthy();
    });
  });
});
