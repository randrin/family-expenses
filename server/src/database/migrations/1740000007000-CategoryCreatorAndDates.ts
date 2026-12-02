import { MigrationInterface, QueryRunner } from 'typeorm';

export class CategoryCreatorAndDates1740000007000 implements MigrationInterface {
  name = 'CategoryCreatorAndDates1740000007000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "CHK_categories_group_matches_direction"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "group"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "CHK_categories_root_has_no_assignee"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "FK_categories_assignee"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "assigneeUserId"`);
    await queryRunner.query(`ALTER TABLE "categories" ADD "createdByUserId" uuid`);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "FK_categories_creator"
      FOREIGN KEY ("createdByUserId") REFERENCES "users" ("id")
    `);
    await queryRunner.query(`ALTER TABLE "categories" ADD "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
    await queryRunner.query(`UPDATE "categories" SET "updatedAt" = "createdAt"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "updatedAt"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "FK_categories_creator"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "createdByUserId"`);
    await queryRunner.query(`ALTER TABLE "categories" ADD "assigneeUserId" uuid`);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "FK_categories_assignee"
      FOREIGN KEY ("assigneeUserId") REFERENCES "users" ("id")
    `);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "CHK_categories_root_has_no_assignee"
      CHECK ("parentId" IS NOT NULL OR "assigneeUserId" IS NULL)
    `);
    await queryRunner.query(`ALTER TABLE "categories" ADD "group" character varying`);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "CHK_categories_group_matches_direction" CHECK (
        ("direction" = 'in' AND "group" IS NULL)
        OR ("direction" = 'out' AND "group" IN ('expense', 'savings', 'tontine', 'investment'))
      )
    `);
  }
}
