import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('MatchmakingModule (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let token1: string;
  let token2: string;
  let pet1Id: string;
  let pet2Id: string;

  beforeAll(async () => {
    jest.setTimeout(30000);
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
      await dataSource.query('TRUNCATE TABLE playdates, matches, swipes, pets, refresh_tokens, profiles CASCADE;');
    }
  });

  beforeEach(async () => {
    // Create User 1 & Pet 1
    await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
      email: 'user1@example.com',
      password: 'Password123!',
      display_name: 'User One',
      account_type: 'pet_owner',
    });
    const login1 = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'user1@example.com',
      password: 'Password123!',
    });
    token1 = login1.body.data.access_token;

    const pet1Res = await request(app.getHttpServer())
      .post('/api/v1/pets')
      .set('Authorization', `Bearer ${token1}`)
      .send({ name: 'Rex', species: 'dog', gender: 'male' });
    pet1Id = pet1Res.body.data.id;

    // Create User 2 & Pet 2
    await request(app.getHttpServer()).post('/api/v1/auth/signup').send({
      email: 'user2@example.com',
      password: 'Password123!',
      display_name: 'User Two',
      account_type: 'pet_owner',
    });
    const login2 = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'user2@example.com',
      password: 'Password123!',
    });
    token2 = login2.body.data.access_token;

    const pet2Res = await request(app.getHttpServer())
      .post('/api/v1/pets')
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Bella', species: 'dog', gender: 'female' });
    pet2Id = pet2Res.body.data.id;
  });

  // ── Test 1: Discover candidates ──────────────────────────────────────────────

  describe('POST /api/v1/matchmaking/discover', () => {
    it('should return candidate cards excluding self and own pets', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/matchmaking/discover')
        .set('Authorization', `Bearer ${token1}`)
        .send({ pet_id: pet1Id })
        .expect(201);

      expect(response.body.status).toBe('success');
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThanOrEqual(1);
      const candidateIds = response.body.data.map((c: { pet: { id: string } }) => c.pet.id);
      expect(candidateIds).toContain(pet2Id);
      expect(response.body.data[0].compatibility_score).toBeDefined();
    });

    // ── Test 2: Ownership enforcement ───────────────────────────────────────

    it('should reject discover for pet owned by another user', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/matchmaking/discover')
        .set('Authorization', `Bearer ${token1}`)
        .send({ pet_id: pet2Id })
        .expect(403);
    });
  });

  // ── Test 3: Pass swipe ───────────────────────────────────────────────────────

  describe('POST /api/v1/matchmaking/swipes', () => {
    it('should register a pass swipe without creating a match', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/matchmaking/swipes')
        .set('Authorization', `Bearer ${token1}`)
        .send({
          swiper_pet_id: pet1Id,
          swiped_pet_id: pet2Id,
          direction: 'pass',
        })
        .expect(201);

      expect(response.body.status).toBe('success');
      expect(response.body.data.is_match).toBe(false);
    });

    // ── Test 4: Mutual like creates match ────────────────────────────────────

    it('should trigger a mutual match when both pets swipe like', async () => {
      const swipe1 = await request(app.getHttpServer())
        .post('/api/v1/matchmaking/swipes')
        .set('Authorization', `Bearer ${token1}`)
        .send({ swiper_pet_id: pet1Id, swiped_pet_id: pet2Id, direction: 'like' })
        .expect(201);

      expect(swipe1.body.data.is_match).toBe(false);

      const swipe2 = await request(app.getHttpServer())
        .post('/api/v1/matchmaking/swipes')
        .set('Authorization', `Bearer ${token2}`)
        .send({ swiper_pet_id: pet2Id, swiped_pet_id: pet1Id, direction: 'like' })
        .expect(201);

      expect(swipe2.body.data.is_match).toBe(true);
      expect(swipe2.body.data.match).toBeDefined();
      expect(swipe2.body.data.match.status).toBe('active');

      const matchesRes = await request(app.getHttpServer())
        .get(`/api/v1/matchmaking/matches/${pet1Id}`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      expect(matchesRes.body.data).toHaveLength(1);
    });
  });

  // ── Test 5: Unmatch ──────────────────────────────────────────────────────────

  describe('DELETE /api/v1/matchmaking/matches/:matchId', () => {
    it('should remove a match after mutual like (unmatch)', async () => {
      // Create mutual match
      await request(app.getHttpServer())
        .post('/api/v1/matchmaking/swipes')
        .set('Authorization', `Bearer ${token1}`)
        .send({ swiper_pet_id: pet1Id, swiped_pet_id: pet2Id, direction: 'like' });

      const swipe2 = await request(app.getHttpServer())
        .post('/api/v1/matchmaking/swipes')
        .set('Authorization', `Bearer ${token2}`)
        .send({ swiper_pet_id: pet2Id, swiped_pet_id: pet1Id, direction: 'like' });

      const matchId = swipe2.body.data.match?.id;
      expect(matchId).toBeDefined();

      // Unmatch
      await request(app.getHttpServer())
        .delete(`/api/v1/matchmaking/matches/${matchId}`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      // Verify match is gone
      const matchesRes = await request(app.getHttpServer())
        .get(`/api/v1/matchmaking/matches/${pet1Id}`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(200);

      const ids = matchesRes.body.data.map((m: { id: string }) => m.id);
      expect(ids).not.toContain(matchId);
    });
  });
});
