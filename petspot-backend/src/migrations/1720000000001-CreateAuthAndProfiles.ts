import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthAndProfiles1720000000001 implements MigrationInterface {
  name = 'CreateAuthAndProfiles1720000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── profiles (main user table) ─────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email           VARCHAR(255) NOT NULL UNIQUE,
        password_hash   TEXT NOT NULL,
        display_name    VARCHAR(50) NOT NULL,
        avatar_url      TEXT,
        bio             TEXT,
        phone           VARCHAR(20),
        account_type    account_type_enum NOT NULL DEFAULT 'pet_owner',
        auth_provider   auth_provider_enum NOT NULL DEFAULT 'email',
        roles           TEXT NOT NULL DEFAULT 'owner',
        location_city   VARCHAR(100),
        is_verified     BOOLEAN NOT NULL DEFAULT FALSE,
        is_active       BOOLEAN NOT NULL DEFAULT TRUE,
        is_suspended    BOOLEAN NOT NULL DEFAULT FALSE,
        is_private      BOOLEAN NOT NULL DEFAULT FALSE,
        device_tokens   JSONB NOT NULL DEFAULT '[]',
        notification_preferences JSONB NOT NULL DEFAULT '{}',
        followers_count INTEGER NOT NULL DEFAULT 0,
        following_count INTEGER NOT NULL DEFAULT 0,
        pet_count       INTEGER NOT NULL DEFAULT 0,
        two_factor_secret VARCHAR(255),
        last_login_at   TIMESTAMPTZ,
        deleted_at      TIMESTAMPTZ,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Indexes
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON profiles(is_active)`);

    // updated_at auto-trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
      CREATE TRIGGER trg_profiles_updated_at
        BEFORE UPDATE ON profiles
        FOR EACH ROW EXECUTE FUNCTION update_updated_at()
    `);

    // ── refresh_tokens ─────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        token       TEXT NOT NULL UNIQUE,
        expires_at  TIMESTAMPTZ NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token ON refresh_tokens(token)`);

    // ── verification_requests (email / phone OTP) ──────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS verification_requests (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        type        VARCHAR(20) NOT NULL,  -- 'email' | 'phone'
        code_hash   TEXT NOT NULL,
        expires_at  TIMESTAMPTZ NOT NULL,
        used        BOOLEAN NOT NULL DEFAULT FALSE,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_verification_requests_user_id ON verification_requests(user_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS verification_requests`);
    await queryRunner.query(`DROP TABLE IF EXISTS refresh_tokens`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS update_updated_at`);
    await queryRunner.query(`DROP TABLE IF EXISTS profiles`);
  }
}
