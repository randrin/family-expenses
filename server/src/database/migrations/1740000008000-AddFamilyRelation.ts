import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFamilyRelation1740000008000 implements MigrationInterface {
  name = 'AddFamilyRelation1740000008000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invitations" ADD "relation" character varying`);
    await queryRunner.query(`ALTER TABLE "memberships" ADD "relation" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "memberships" DROP COLUMN "relation"`);
    await queryRunner.query(`ALTER TABLE "invitations" DROP COLUMN "relation"`);
  }
}
