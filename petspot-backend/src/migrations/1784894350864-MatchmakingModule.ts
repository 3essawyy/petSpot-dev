import { MigrationInterface, QueryRunner } from 'typeorm';

export class MatchmakingModule1784894350864 implements MigrationInterface {
  name = 'MatchmakingModule1784894350864';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN CREATE TYPE "swipe_direction_enum" AS ENUM('like', 'pass'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "match_type_enum" AS ENUM('playdate', 'breeding'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "match_status_enum" AS ENUM('active', 'unmatched'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "playdate_status_enum" AS ENUM('proposed', 'confirmed', 'declined', 'completed', 'cancelled'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "breeding_inquiry_status_enum" AS ENUM('pending', 'accepted', 'declined'); EXCEPTION WHEN duplicate_object THEN null; END $$;

      CREATE TABLE "swipes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "swiper_pet_id" uuid NOT NULL,
        "swiped_pet_id" uuid NOT NULL,
        "direction" "swipe_direction_enum" NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_swipes" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_swipes_pair" UNIQUE ("swiper_pet_id", "swiped_pet_id"),
        CONSTRAINT "FK_swipes_swiper" FOREIGN KEY ("swiper_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_swipes_swiped" FOREIGN KEY ("swiped_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_swipes_swiper_id" ON "swipes" ("swiper_pet_id");
      CREATE INDEX "idx_swipes_swiped_id" ON "swipes" ("swiped_pet_id");

      CREATE TABLE "matches" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "pet_a_id" uuid NOT NULL,
        "pet_b_id" uuid NOT NULL,
        "match_type" "match_type_enum" NOT NULL DEFAULT 'playdate',
        "status" "match_status_enum" NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_matches" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_matches_pair" UNIQUE ("pet_a_id", "pet_b_id"),
        CONSTRAINT "FK_matches_pet_a" FOREIGN KEY ("pet_a_id") REFERENCES "pets"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_matches_pet_b" FOREIGN KEY ("pet_b_id") REFERENCES "pets"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_matches_pet_a_id" ON "matches" ("pet_a_id");
      CREATE INDEX "idx_matches_pet_b_id" ON "matches" ("pet_b_id");

      CREATE TABLE "playdates" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "match_id" uuid NOT NULL,
        "proposed_by_pet_id" uuid NOT NULL,
        "location_name" varchar(255) NOT NULL,
        "location_coords" geography(Point,4326),
        "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "status" "playdate_status_enum" NOT NULL DEFAULT 'proposed',
        "rating_a" smallint,
        "rating_b" smallint,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_playdates" PRIMARY KEY ("id"),
        CONSTRAINT "FK_playdates_match" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_playdates_proposer" FOREIGN KEY ("proposed_by_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_playdates_match_id" ON "playdates" ("match_id");

      CREATE TABLE "breeding_inquiries" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "match_id" uuid NOT NULL,
        "proposer_pet_id" uuid NOT NULL,
        "target_pet_id" uuid NOT NULL,
        "message" text NOT NULL,
        "health_cert_url" varchar(512),
        "status" "breeding_inquiry_status_enum" NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_breeding_inquiries" PRIMARY KEY ("id"),
        CONSTRAINT "FK_breeding_inquiries_match" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_breeding_inquiries_proposer" FOREIGN KEY ("proposer_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_breeding_inquiries_target" FOREIGN KEY ("target_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_breeding_inquiries_match_id" ON "breeding_inquiries" ("match_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "breeding_inquiries";
      DROP TABLE "playdates";
      DROP TABLE "matches";
      DROP TABLE "swipes";

      DROP TYPE "breeding_inquiry_status_enum";
      DROP TYPE "playdate_status_enum";
      DROP TYPE "match_status_enum";
      DROP TYPE "match_type_enum";
      DROP TYPE "swipe_direction_enum";
    `);
  }
}
