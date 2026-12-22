import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('PetsModule (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let token: string;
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

  afterEach(async () => {
    if (dataSource && dataSource.isInitialized) {
      await dataSource.query('TRUNCATE TABLE pets CASCADE;');
      await dataSource.query('TRUNCATE TABLE refresh_tokens CASCADE;');
      await dataSource.query('TRUNCATE TABLE profiles CASCADE;');
    }
  });

  beforeEach(async () => {
    const payload = {
      email: 'owner@example.com',
      password: 'Password123!',
      display_name: 'Pet Owner',
      account_type: 'pet_owner',
    };
    await request(app.getHttpServer()).post('/api/v1/auth/signup').send(payload);

    const loginRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'owner@example.com',
      password: 'Password123!',
    });

    token = loginRes.body.data.access_token;
    userId = loginRes.body.data.user.id;
  });

  // ── Test 1: Create pet ───────────────────────────────────────────────────────

  describe('POST /pets', () => {
    it('should create a new pet', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/pets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Rex',
          species: 'dog',
          gender: 'male',
        })
        .expect(201);

      expect(response.body.status).toBe('success');
      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.name).toBe('Rex');
    });

    // ── Test 2: Validation failure ───────────────────────────────────────────

    it('should reject invalid validation payload', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/pets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: '',
          species: 'dragon',
        })
        .expect(400);
    });

    // ── Test 3: Auth required ────────────────────────────────────────────────

    it('should reject unauthenticated request', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/pets')
        .send({ name: 'Rex', species: 'dog', gender: 'male' })
        .expect(401);
    });
  });

  // ── Test 4: List pets ────────────────────────────────────────────────────────

  describe('GET /pets', () => {
    it('should return the authenticated user\'s pet list', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/pets')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Buddy', species: 'dog', gender: 'male' })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get('/api/v1/pets')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(Array.isArray(response.body.data)).toBeTruthy();
      expect(response.body.data.length).toBeGreaterThanOrEqual(1);
      const names = response.body.data.map((p: { name: string }) => p.name);
      expect(names).toContain('Buddy');
    });
  });

  // ── Test 5: Update pet ───────────────────────────────────────────────────────

  describe('PATCH /pets/:id', () => {
    it('should update pet name and return updated record', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/pets')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'OldName', species: 'cat', gender: 'female' })
        .expect(201);

      const petId = createRes.body.data.id;

      const updateRes = await request(app.getHttpServer())
        .patch(`/api/v1/pets/${petId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'NewName' })
        .expect(200);

      expect(updateRes.body.status).toBe('success');
      expect(updateRes.body.data.name).toBe('NewName');
    });
  });
});
