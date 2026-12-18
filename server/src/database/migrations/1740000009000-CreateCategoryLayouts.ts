import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCategoryLayouts1740000009000 implements MigrationInterface {
  name = 'CreateCategoryLayouts1740000009000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "category_layouts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "categoryId" uuid NOT NULL,
        "memberUserId" uuid NOT NULL,
        CONSTRAINT "PK_category_layouts" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_category_layouts_category" UNIQUE ("categoryId"),
        CONSTRAINT "FK_category_layouts_family" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_category_layouts_category" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_category_layouts_member" FOREIGN KEY ("memberUserId") REFERENCES "users"("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_category_layouts_family" ON "category_layouts" ("familyId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_category_layouts_family"`);
    await queryRunner.query(`DROP TABLE "category_layouts"`);
  }
}
