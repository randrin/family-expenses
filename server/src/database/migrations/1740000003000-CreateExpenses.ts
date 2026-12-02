import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateExpenses1740000003000 implements MigrationInterface {
  name = 'CreateExpenses1740000003000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "expenses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "categoryId" uuid NOT NULL,
        "authorUserId" uuid NOT NULL,
        "assigneeUserId" uuid,
        "amountMinor" integer NOT NULL,
        "currency" char(3) NOT NULL,
        "spentOn" date NOT NULL,
        "status" character varying NOT NULL,
        "note" character varying(500),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "voidedAt" TIMESTAMP,
        CONSTRAINT "PK_expenses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_expenses_family" FOREIGN KEY ("familyId") REFERENCES "families"("id"),
        CONSTRAINT "FK_expenses_category" FOREIGN KEY ("categoryId") REFERENCES "categories"("id"),
        CONSTRAINT "FK_expenses_author" FOREIGN KEY ("authorUserId") REFERENCES "users"("id"),
        CONSTRAINT "FK_expenses_assignee" FOREIGN KEY ("assigneeUserId") REFERENCES "users"("id"),
        CONSTRAINT "CHK_expenses_amount" CHECK ("amountMinor" > 0),
        CONSTRAINT "CHK_expenses_status" CHECK ("status" IN ('posted', 'void'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_expenses_family_spent" ON "expenses" ("familyId", "spentOn")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_expenses_family_spent"`);
    await queryRunner.query(`DROP TABLE "expenses"`);
  }
}
