import { MigrationInterface, QueryRunner } from 'typeorm';

export class MessagingModule1784894350865 implements MigrationInterface {
  name = 'MessagingModule1784894350865';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN CREATE TYPE "thread_type_enum" AS ENUM('direct', 'group'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "thread_context_type_enum" AS ENUM('match', 'booking', 'marketplace', 'general'); EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN CREATE TYPE "message_type_enum" AS ENUM('text', 'image', 'voice', 'location', 'card'); EXCEPTION WHEN duplicate_object THEN null; END $$;

      CREATE TABLE "threads" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "type" "thread_type_enum" NOT NULL DEFAULT 'direct',
        "context_type" "thread_context_type_enum" NOT NULL DEFAULT 'general',
        "context_id" uuid,
        "last_message_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "is_archived" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_threads" PRIMARY KEY ("id")
      );

      CREATE TABLE "thread_participants" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "thread_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "last_read_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "is_muted" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_thread_participants" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_thread_user_pair" UNIQUE ("thread_id", "user_id"),
        CONSTRAINT "FK_thread_participants_thread" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_thread_participants_user" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_thread_participants_thread_id" ON "thread_participants" ("thread_id");
      CREATE INDEX "idx_thread_participants_user_id" ON "thread_participants" ("user_id");

      CREATE TABLE "messages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "thread_id" uuid NOT NULL,
        "sender_id" uuid NOT NULL,
        "type" "message_type_enum" NOT NULL DEFAULT 'text',
        "content" text NOT NULL,
        "media_url" varchar(512),
        "read_by" jsonb NOT NULL DEFAULT '[]',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_messages" PRIMARY KEY ("id"),
        CONSTRAINT "FK_messages_thread" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_messages_sender" FOREIGN KEY ("sender_id") REFERENCES "profiles"("id") ON DELETE CASCADE
      );

      CREATE INDEX "idx_messages_thread_id" ON "messages" ("thread_id");
      CREATE INDEX "idx_messages_sender_id" ON "messages" ("sender_id");
      CREATE INDEX "idx_messages_created_at" ON "messages" ("created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "messages";
      DROP TABLE "thread_participants";
      DROP TABLE "threads";

      DROP TYPE "message_type_enum";
      DROP TYPE "thread_context_type_enum";
      DROP TYPE "thread_type_enum";
    `);
  }
}
