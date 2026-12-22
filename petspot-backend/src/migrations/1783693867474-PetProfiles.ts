import { MigrationInterface, QueryRunner } from "typeorm";

export class PetProfiles1783693867474 implements MigrationInterface {
    name = 'PetProfiles1783693867474';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "refresh_tokens_user_id_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."idx_profiles_email"`);
        await queryRunner.query(`DROP INDEX "public"."idx_profiles_is_active"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_token"`);
        await queryRunner.query(`CREATE TABLE "breeds" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "species" "public"."pet_species_enum" NOT NULL, "description" text, "average_size" character varying(50), "average_lifespan" character varying(50), "common_traits" jsonb NOT NULL DEFAULT '[]', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e89f6e1fbb29d28623b4feb2b3e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."activity_status_enum" AS ENUM('active', 'looking_for_playmates', 'available_for_breeding', 'retired', 'deceased')`);
        await queryRunner.query(`CREATE TYPE "public"."profile_visibility_enum" AS ENUM('public', 'friends_only', 'private')`);
        await queryRunner.query(`CREATE TABLE "pets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "owner_id" uuid NOT NULL, "name" character varying(100) NOT NULL, "species" "public"."pet_species_enum" NOT NULL, "breed_ids" jsonb NOT NULL DEFAULT '[]', "age" numeric(5,2), "gender" "public"."pet_gender_enum" NOT NULL, "weight" numeric(5,2), "neutered" boolean NOT NULL DEFAULT false, "photos" jsonb NOT NULL DEFAULT '[]', "bio" text, "personality_tags" jsonb NOT NULL DEFAULT '[]', "activity_status" "public"."activity_status_enum" NOT NULL DEFAULT 'active', "visibility" "public"."profile_visibility_enum" NOT NULL DEFAULT 'public', "verification_badges" jsonb NOT NULL DEFAULT '[]', "is_deceased" boolean NOT NULL DEFAULT false, "location" geometry(Point,4326), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d01e9e7b4ada753c826720bee8b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_pets_owner_id" ON "pets"  ("owner_id") `);
        await queryRunner.query(`CREATE INDEX "idx_pets_species" ON "pets"  ("species") `);
        await queryRunner.query(`CREATE INDEX "idx_pets_activity_status" ON "pets"  ("activity_status") `);
        await queryRunner.query(`CREATE INDEX "idx_pets_location" ON "pets" USING gist ("location") `);
        await queryRunner.query(`ALTER TABLE "profiles" DROP CONSTRAINT "profiles_email_key"`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN "email"`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD "email" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD CONSTRAINT "UQ_5b49bd22c967ce2829ca8f17720" UNIQUE ("email")`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN "password_hash"`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD "password_hash" character varying NOT NULL`);
        await queryRunner.query(`ALTER TYPE "public"."account_type_enum" RENAME TO "account_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."profiles_account_type_enum" AS ENUM('pet_owner', 'service_provider', 'vendor')`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" TYPE "public"."profiles_account_type_enum" USING "account_type"::"text"::"public"."profiles_account_type_enum"`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" SET DEFAULT 'pet_owner'`);
        await queryRunner.query(`DROP TYPE "public"."account_type_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."auth_provider_enum" RENAME TO "auth_provider_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."profiles_auth_provider_enum" AS ENUM('email', 'google', 'apple', 'facebook', 'phone')`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" TYPE "public"."profiles_auth_provider_enum" USING "auth_provider"::"text"::"public"."profiles_auth_provider_enum"`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" SET DEFAULT 'email'`);
        await queryRunner.query(`DROP TYPE "public"."auth_provider_enum_old"`);
        await queryRunner.query(`CREATE INDEX "IDX_4542dd2f38a61354a040ba9fd5" ON "refresh_tokens"  ("token") `);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "pets" ADD CONSTRAINT "FK_d6c565fded8031d4cdd54fe1043" FOREIGN KEY ("owner_id") REFERENCES "profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "pets" DROP CONSTRAINT "FK_d6c565fded8031d4cdd54fe1043"`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_4542dd2f38a61354a040ba9fd5"`);
        await queryRunner.query(`CREATE TYPE "public"."auth_provider_enum_old" AS ENUM('email', 'google', 'apple', 'facebook', 'phone')`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" TYPE "public"."auth_provider_enum_old" USING "auth_provider"::"text"::"public"."auth_provider_enum_old"`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "auth_provider" SET DEFAULT 'email'`);
        await queryRunner.query(`DROP TYPE "public"."profiles_auth_provider_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."auth_provider_enum_old" RENAME TO "auth_provider_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."account_type_enum_old" AS ENUM('pet_owner', 'service_provider', 'vendor')`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" TYPE "public"."account_type_enum_old" USING "account_type"::"text"::"public"."account_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "profiles" ALTER COLUMN "account_type" SET DEFAULT 'pet_owner'`);
        await queryRunner.query(`DROP TYPE "public"."profiles_account_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."account_type_enum_old" RENAME TO "account_type_enum"`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN "password_hash"`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD "password_hash" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP CONSTRAINT "UQ_5b49bd22c967ce2829ca8f17720"`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN "email"`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD "email" character varying(255) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD CONSTRAINT "profiles_email_key" UNIQUE ("email")`);
        await queryRunner.query(`DROP INDEX "public"."idx_pets_location"`);
        await queryRunner.query(`DROP INDEX "public"."idx_pets_activity_status"`);
        await queryRunner.query(`DROP INDEX "public"."idx_pets_species"`);
        await queryRunner.query(`DROP INDEX "public"."idx_pets_owner_id"`);
        await queryRunner.query(`DROP TABLE "pets"`);
        await queryRunner.query(`DROP TYPE "public"."profile_visibility_enum"`);
        await queryRunner.query(`DROP TYPE "public"."activity_status_enum"`);
        await queryRunner.query(`DROP TABLE "breeds"`);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_token" ON "refresh_tokens" USING btree ("token") `);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens" USING btree ("user_id") `);
        await queryRunner.query(`CREATE INDEX "idx_profiles_is_active" ON "profiles" USING btree ("is_active") `);
        await queryRunner.query(`CREATE INDEX "idx_profiles_email" ON "profiles" USING btree ("email") `);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
