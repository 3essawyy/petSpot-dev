import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUsernameToProfiles1786734327957 implements MigrationInterface {
    name = 'AddUsernameToProfiles1786734327957'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "matches" DROP CONSTRAINT "FK_matches_pet_a"`);
        await queryRunner.query(`ALTER TABLE "matches" DROP CONSTRAINT "FK_matches_pet_b"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_breeding_inquiries_match"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_breeding_inquiries_proposer"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_breeding_inquiries_target"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP CONSTRAINT "FK_playdates_match"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP CONSTRAINT "FK_playdates_proposer"`);
        await queryRunner.query(`ALTER TABLE "swipes" DROP CONSTRAINT "FK_swipes_swiper"`);
        await queryRunner.query(`ALTER TABLE "swipes" DROP CONSTRAINT "FK_swipes_swiped"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" DROP CONSTRAINT "FK_thread_participants_thread"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" DROP CONSTRAINT "FK_thread_participants_user"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_messages_thread"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_messages_sender"`);
        await queryRunner.query(`ALTER TABLE "matches" DROP CONSTRAINT "UQ_matches_pair"`);
        await queryRunner.query(`ALTER TABLE "swipes" DROP CONSTRAINT "UQ_swipes_pair"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" DROP CONSTRAINT "UQ_thread_user_pair"`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD "username" character varying(30) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profiles" ADD CONSTRAINT "UQ_d1ea35db5be7c08520d70dc03f8" UNIQUE ("username")`);
        await queryRunner.query(`ALTER TYPE "public"."match_type_enum" RENAME TO "match_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."match_type_enum" AS ENUM('playdate', 'breeding')`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" TYPE "public"."match_type_enum" USING "match_type"::"text"::"public"."match_type_enum"`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" SET DEFAULT 'playdate'`);
        await queryRunner.query(`DROP TYPE "public"."match_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP COLUMN "location_coords"`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD "location_coords" geometry(Point,4326)`);
        await queryRunner.query(`ALTER TYPE "public"."message_type_enum" RENAME TO "message_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."message_type_enum" AS ENUM('text', 'image', 'voice', 'location', 'card')`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" TYPE "public"."message_type_enum" USING "type"::"text"::"public"."message_type_enum"`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" SET DEFAULT 'text'`);
        await queryRunner.query(`DROP TYPE "public"."message_type_enum_old"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "idx_matches_pet_pair" ON "matches"  ("pet_a_id", "pet_b_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "idx_swipes_swiper_swiped" ON "swipes"  ("swiper_pet_id", "swiped_pet_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "idx_thread_participants_thread_user" ON "thread_participants"  ("thread_id", "user_id") `);
        await queryRunner.query(`ALTER TABLE "matches" ADD CONSTRAINT "FK_7685660c1c6d3939ae0928fd6bb" FOREIGN KEY ("pet_a_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "matches" ADD CONSTRAINT "FK_ae2b92e17890195017c41d18669" FOREIGN KEY ("pet_b_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_d477ee0bd2a078ab221d672b508" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_942d762365a5ceee7fe8caa5cd5" FOREIGN KEY ("proposer_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_5708b3a0843e09c2a72f5dbf6e1" FOREIGN KEY ("target_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD CONSTRAINT "FK_f9118c33081890981b4638728f6" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD CONSTRAINT "FK_7a84d89d0d6ff105727a7d5f74a" FOREIGN KEY ("proposed_by_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "swipes" ADD CONSTRAINT "FK_e53199e54cda53f93720b68f55d" FOREIGN KEY ("swiper_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "swipes" ADD CONSTRAINT "FK_b492cb9da50e74a908af355562f" FOREIGN KEY ("swiped_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "thread_participants" ADD CONSTRAINT "FK_c0b642fb1e69a2d51ad4a427635" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "thread_participants" ADD CONSTRAINT "FK_61f9bbd46493dd7274f039a77af" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_bb3af7f695d50083e6523290d41" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_22133395bd13b970ccd0c34ab22" FOREIGN KEY ("sender_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_22133395bd13b970ccd0c34ab22"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_bb3af7f695d50083e6523290d41"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" DROP CONSTRAINT "FK_61f9bbd46493dd7274f039a77af"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" DROP CONSTRAINT "FK_c0b642fb1e69a2d51ad4a427635"`);
        await queryRunner.query(`ALTER TABLE "swipes" DROP CONSTRAINT "FK_b492cb9da50e74a908af355562f"`);
        await queryRunner.query(`ALTER TABLE "swipes" DROP CONSTRAINT "FK_e53199e54cda53f93720b68f55d"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP CONSTRAINT "FK_7a84d89d0d6ff105727a7d5f74a"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP CONSTRAINT "FK_f9118c33081890981b4638728f6"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_5708b3a0843e09c2a72f5dbf6e1"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_942d762365a5ceee7fe8caa5cd5"`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" DROP CONSTRAINT "FK_d477ee0bd2a078ab221d672b508"`);
        await queryRunner.query(`ALTER TABLE "matches" DROP CONSTRAINT "FK_ae2b92e17890195017c41d18669"`);
        await queryRunner.query(`ALTER TABLE "matches" DROP CONSTRAINT "FK_7685660c1c6d3939ae0928fd6bb"`);
        await queryRunner.query(`DROP INDEX "public"."idx_thread_participants_thread_user"`);
        await queryRunner.query(`DROP INDEX "public"."idx_swipes_swiper_swiped"`);
        await queryRunner.query(`DROP INDEX "public"."idx_matches_pet_pair"`);
        await queryRunner.query(`CREATE TYPE "public"."message_type_enum_old" AS ENUM('text', 'image', 'voice', 'file', 'location', 'system')`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" TYPE "public"."message_type_enum_old" USING "type"::"text"::"public"."message_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" SET DEFAULT 'text'`);
        await queryRunner.query(`DROP TYPE "public"."message_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."message_type_enum_old" RENAME TO "message_type_enum"`);
        await queryRunner.query(`ALTER TABLE "playdates" DROP COLUMN "location_coords"`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD "location_coords" geography(Point,4326)`);
        await queryRunner.query(`CREATE TYPE "public"."match_type_enum_old" AS ENUM('playdate', 'breeding', 'friendship')`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" TYPE "public"."match_type_enum_old" USING "match_type"::"text"::"public"."match_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "matches" ALTER COLUMN "match_type" SET DEFAULT 'playdate'`);
        await queryRunner.query(`DROP TYPE "public"."match_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."match_type_enum_old" RENAME TO "match_type_enum"`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP CONSTRAINT "UQ_d1ea35db5be7c08520d70dc03f8"`);
        await queryRunner.query(`ALTER TABLE "profiles" DROP COLUMN "username"`);
        await queryRunner.query(`ALTER TABLE "thread_participants" ADD CONSTRAINT "UQ_thread_user_pair" UNIQUE ("thread_id", "user_id")`);
        await queryRunner.query(`ALTER TABLE "swipes" ADD CONSTRAINT "UQ_swipes_pair" UNIQUE ("swiper_pet_id", "swiped_pet_id")`);
        await queryRunner.query(`ALTER TABLE "matches" ADD CONSTRAINT "UQ_matches_pair" UNIQUE ("pet_a_id", "pet_b_id")`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_messages_sender" FOREIGN KEY ("sender_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_messages_thread" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "thread_participants" ADD CONSTRAINT "FK_thread_participants_user" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "thread_participants" ADD CONSTRAINT "FK_thread_participants_thread" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "swipes" ADD CONSTRAINT "FK_swipes_swiped" FOREIGN KEY ("swiped_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "swipes" ADD CONSTRAINT "FK_swipes_swiper" FOREIGN KEY ("swiper_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD CONSTRAINT "FK_playdates_proposer" FOREIGN KEY ("proposed_by_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "playdates" ADD CONSTRAINT "FK_playdates_match" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_breeding_inquiries_target" FOREIGN KEY ("target_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_breeding_inquiries_proposer" FOREIGN KEY ("proposer_pet_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "breeding_inquiries" ADD CONSTRAINT "FK_breeding_inquiries_match" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "matches" ADD CONSTRAINT "FK_matches_pet_b" FOREIGN KEY ("pet_b_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "matches" ADD CONSTRAINT "FK_matches_pet_a" FOREIGN KEY ("pet_a_id") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
