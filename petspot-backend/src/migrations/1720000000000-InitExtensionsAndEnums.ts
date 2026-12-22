import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitExtensionsAndEnums1720000000000 implements MigrationInterface {
  name = 'InitExtensionsAndEnums1720000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── PostgreSQL extensions ───────────────────────────────────────────────
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "postgis"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pg_trgm"`);

    // ── Enum types ──────────────────────────────────────────────────────────
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE auth_provider_enum AS ENUM ('email', 'google', 'apple', 'facebook', 'phone');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE account_type_enum AS ENUM ('pet_owner', 'service_provider', 'vendor');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE user_role_enum AS ENUM ('owner', 'service_provider', 'vendor', 'moderator', 'admin');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE pet_species_enum AS ENUM ('dog', 'cat', 'bird', 'rabbit', 'hamster', 'fish', 'reptile', 'other');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE pet_gender_enum AS ENUM ('male', 'female', 'unknown');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE post_type_enum AS ENUM ('photo', 'video', 'text', 'story', 'reel');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE match_type_enum AS ENUM ('playdate', 'breeding', 'friendship');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE swipe_action_enum AS ENUM ('like', 'pass', 'super_like');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE listing_status_enum AS ENUM ('draft', 'active', 'paused', 'sold_out', 'deleted');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE booking_status_enum AS ENUM ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE message_type_enum AS ENUM ('text', 'image', 'voice', 'file', 'location', 'system');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE lost_status_enum AS ENUM ('lost', 'found', 'reunited');
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE notification_type_enum AS ENUM (
          'match', 'message', 'like', 'comment', 'follow',
          'booking_update', 'order_update', 'lost_pet_nearby',
          'system', 'promo'
        );
      EXCEPTION WHEN duplicate_object THEN null; END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TYPE IF EXISTS notification_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS lost_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS message_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS booking_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS listing_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS swipe_action_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS match_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS post_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS pet_gender_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS pet_species_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_role_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS account_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS auth_provider_enum`);
  }
}
