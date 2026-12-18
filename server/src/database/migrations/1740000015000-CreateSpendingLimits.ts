import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSpendingLimits1740000015000 implements MigrationInterface {
  name = 'CreateSpendingLimits1740000015000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "spending_limits" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "categoryId" uuid NOT NULL,
        "period" character varying NOT NULL,
        "amountMinor" integer NOT NULL,
        "alertPercent" integer NOT NULL DEFAULT 80,
        "createdByUserId" uuid NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_spending_limits" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_spending_limits_family_category_period" UNIQUE ("familyId", "categoryId", "period"),
        CONSTRAINT "FK_spending_limits_family" FOREIGN KEY ("familyId") REFERENCES "families"("id"),
        CONSTRAINT "FK_spending_limits_category" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_spending_limits_created_by" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id"),
        CONSTRAINT "CHK_spending_limits_period" CHECK ("period" IN ('month', 'year')),
        CONSTRAINT "CHK_spending_limits_amount" CHECK ("amountMinor" > 0),
        CONSTRAINT "CHK_spending_limits_alert" CHECK ("alertPercent" BETWEEN 1 AND 100)
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_spending_limits_family" ON "spending_limits" ("familyId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "spending_limits"`);
  }
}
