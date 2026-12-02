import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoryParent1740000002000 implements MigrationInterface {
  name = 'AddCategoryParent1740000002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" ADD "parentId" uuid`);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "FK_categories_parent"
      FOREIGN KEY ("parentId") REFERENCES "categories" ("id")
    `);
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "CHK_categories_parent_not_self"
      CHECK ("parentId" IS NULL OR "parentId" <> "id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "CHK_categories_parent_not_self"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "FK_categories_parent"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "parentId"`);
  }
}
