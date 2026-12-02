import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoryAssignee1740000004000 implements MigrationInterface {
  name = 'AddCategoryAssignee1740000004000';

  public async up(queryRunner: QueryRunner): Promise<void> {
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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "CHK_categories_root_has_no_assignee"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "FK_categories_assignee"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "assigneeUserId"`);
  }
}
