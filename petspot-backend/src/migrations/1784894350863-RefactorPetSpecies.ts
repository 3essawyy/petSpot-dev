import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorPetSpecies1784894350863 implements MigrationInterface {
    name = 'RefactorPetSpecies1784894350863';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."pet_species_enum" RENAME TO "pet_species_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."pet_species_enum" AS ENUM('dog', 'cat', 'bird', 'fish')`);
        await queryRunner.query(`ALTER TABLE "breeds" ALTER COLUMN "species" TYPE "public"."pet_species_enum" USING "species"::"text"::"public"."pet_species_enum"`);
        await queryRunner.query(`ALTER TABLE "pets" ALTER COLUMN "species" TYPE "public"."pet_species_enum" USING "species"::"text"::"public"."pet_species_enum"`);
        await queryRunner.query(`DROP TYPE "public"."pet_species_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."pet_species_enum" RENAME TO "pet_species_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."pet_species_enum" AS ENUM('dog', 'cat', 'bird', 'rabbit', 'hamster', 'fish', 'reptile', 'other')`);
        await queryRunner.query(`ALTER TABLE "breeds" ALTER COLUMN "species" TYPE "public"."pet_species_enum" USING "species"::"text"::"public"."pet_species_enum"`);
        await queryRunner.query(`ALTER TABLE "pets" ALTER COLUMN "species" TYPE "public"."pet_species_enum" USING "species"::"text"::"public"."pet_species_enum"`);
        await queryRunner.query(`DROP TYPE "public"."pet_species_enum_old"`);
    }

}
