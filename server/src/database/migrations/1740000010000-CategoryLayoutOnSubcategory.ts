import { MigrationInterface, QueryRunner } from 'typeorm';

export class CategoryLayoutOnSubcategory1740000010000 implements MigrationInterface {
  name = 'CategoryLayoutOnSubcategory1740000010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "category_layouts"
      WHERE "categoryId" IN (SELECT "id" FROM "categories" WHERE "parentId" IS NULL)
    `);
    await queryRunner.query(`ALTER TABLE "category_layouts" DROP CONSTRAINT "UQ_category_layouts_category"`);
    await queryRunner.query(`
      ALTER TABLE "category_layouts"
      ADD CONSTRAINT "UQ_category_layouts_category_member" UNIQUE ("categoryId", "memberUserId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "category_layouts" DROP CONSTRAINT "UQ_category_layouts_category_member"`);
    await queryRunner.query(`
      DELETE FROM "category_layouts" a
      USING "category_layouts" b
      WHERE a."categoryId" = b."categoryId" AND a."id" > b."id"
    `);
    await queryRunner.query(`
      ALTER TABLE "category_layouts"
      ADD CONSTRAINT "UQ_category_layouts_category" UNIQUE ("categoryId")
    `);
  }
}
