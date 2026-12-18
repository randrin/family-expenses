import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddChildProfile1740000014000 implements MigrationInterface {
  name = 'AddChildProfile1740000014000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE "memberships" DROP CONSTRAINT "CHK_memberships_role"`);
    await queryRunner.query(
      `ALTER TABLE "memberships" ADD CONSTRAINT "CHK_memberships_role" CHECK ("role" IN ('owner', 'member', 'child'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "memberships" WHERE "role" = 'child'`);
    await queryRunner.query(`ALTER TABLE "memberships" DROP CONSTRAINT "CHK_memberships_role"`);
    await queryRunner.query(
      `ALTER TABLE "memberships" ADD CONSTRAINT "CHK_memberships_role" CHECK ("role" IN ('owner', 'member'))`,
    );
    await queryRunner.query(`UPDATE "users" SET "email" = "id"::text || '@profiles.invalid' WHERE "email" IS NULL`);
    await queryRunner.query(`UPDATE "users" SET "password" = 'disabled' WHERE "password" IS NULL`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "password" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" SET NOT NULL`);
  }
}
