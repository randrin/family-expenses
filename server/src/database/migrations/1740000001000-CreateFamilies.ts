import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFamilies1740000001000 implements MigrationInterface {
  name = 'CreateFamilies1740000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "families" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "country" character varying NOT NULL,
        "address" character varying NOT NULL,
        "currency" character(3) NOT NULL,
        "code" character(5) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_families" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_families_code" UNIQUE ("code")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "memberships" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "familyId" uuid NOT NULL,
        "role" character varying NOT NULL,
        "leftAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_memberships" PRIMARY KEY ("id"),
        CONSTRAINT "FK_memberships_user" FOREIGN KEY ("userId") REFERENCES "users" ("id"),
        CONSTRAINT "FK_memberships_family" FOREIGN KEY ("familyId") REFERENCES "families" ("id"),
        CONSTRAINT "CHK_memberships_role" CHECK ("role" IN ('owner', 'member'))
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_memberships_active_user"
      ON "memberships" ("userId")
      WHERE "leftAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "name" character varying NOT NULL,
        "color" character varying(7) NOT NULL,
        "direction" character varying NOT NULL,
        "group" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_categories_family" FOREIGN KEY ("familyId") REFERENCES "families" ("id"),
        CONSTRAINT "UQ_categories_family_name" UNIQUE ("familyId", "name"),
        CONSTRAINT "CHK_categories_group_matches_direction" CHECK (
          ("direction" = 'in' AND "group" IS NULL)
          OR ("direction" = 'out' AND "group" IN ('expense', 'savings', 'tontine', 'investment'))
        )
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "categories"`);
    await queryRunner.query(`DROP TABLE "memberships"`);
    await queryRunner.query(`DROP TABLE "families"`);
  }
}
