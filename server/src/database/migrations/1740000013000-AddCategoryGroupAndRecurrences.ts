import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoryGroupAndRecurrences1740000013000 implements MigrationInterface {
  name = 'AddCategoryGroupAndRecurrences1740000013000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "categories" ADD "categoryGroup" character varying`);
    await queryRunner.query(
      `UPDATE "categories" SET "categoryGroup" = CASE WHEN "direction" = 'in' THEN 'income' ELSE 'flexible' END`,
    );
    await queryRunner.query(`ALTER TABLE "categories" ALTER COLUMN "categoryGroup" SET NOT NULL`);
    await queryRunner.query(`
      ALTER TABLE "categories" ADD CONSTRAINT "CHK_categories_group" CHECK (
        ("direction" = 'in' AND "categoryGroup" = 'income')
        OR ("direction" = 'out' AND "categoryGroup" IN ('fixed', 'flexible', 'extra', 'savings', 'tontine', 'investment'))
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "recurrences" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "categoryId" uuid NOT NULL,
        "assigneeUserId" uuid,
        "amountMinor" integer NOT NULL,
        "day" integer NOT NULL,
        "startOn" date NOT NULL,
        "endOn" date NOT NULL,
        "createdByUserId" uuid NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_recurrences" PRIMARY KEY ("id"),
        CONSTRAINT "FK_recurrences_family" FOREIGN KEY ("familyId") REFERENCES "families"("id"),
        CONSTRAINT "FK_recurrences_category" FOREIGN KEY ("categoryId") REFERENCES "categories"("id"),
        CONSTRAINT "FK_recurrences_assignee" FOREIGN KEY ("assigneeUserId") REFERENCES "users"("id"),
        CONSTRAINT "FK_recurrences_created_by" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id"),
        CONSTRAINT "CHK_recurrences_amount" CHECK ("amountMinor" > 0),
        CONSTRAINT "CHK_recurrences_day" CHECK ("day" BETWEEN 1 AND 31),
        CONSTRAINT "CHK_recurrences_range" CHECK ("startOn" <= "endOn")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_recurrences_family" ON "recurrences" ("familyId")`);
    await queryRunner.query(`ALTER TABLE "expenses" ADD "recurrenceId" uuid`);
    await queryRunner.query(`
      ALTER TABLE "expenses" ADD CONSTRAINT "FK_expenses_recurrence"
      FOREIGN KEY ("recurrenceId") REFERENCES "recurrences"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_expenses_posted_recurrence_month"
      ON "expenses" ("recurrenceId", (date_trunc('month', "spentOn"::timestamp)))
      WHERE "status" = 'posted' AND "recurrenceId" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_expenses_posted_recurrence_month"`);
    await queryRunner.query(`ALTER TABLE "expenses" DROP CONSTRAINT "FK_expenses_recurrence"`);
    await queryRunner.query(`ALTER TABLE "expenses" DROP COLUMN "recurrenceId"`);
    await queryRunner.query(`DROP INDEX "IDX_recurrences_family"`);
    await queryRunner.query(`DROP TABLE "recurrences"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP CONSTRAINT "CHK_categories_group"`);
    await queryRunner.query(`ALTER TABLE "categories" DROP COLUMN "categoryGroup"`);
  }
}
