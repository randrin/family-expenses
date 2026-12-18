import { MigrationInterface, QueryRunner } from 'typeorm';

export class RevokeInvitation1740000012000 implements MigrationInterface {
  name = 'RevokeInvitation1740000012000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invitations" DROP CONSTRAINT "CHK_invitations_status"`);
    await queryRunner.query(
      `ALTER TABLE "invitations" ADD CONSTRAINT "CHK_invitations_status" CHECK ("status" IN ('pending', 'accepted', 'expired', 'revoked'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "invitations" SET "status" = 'expired' WHERE "status" = 'revoked'`);
    await queryRunner.query(`ALTER TABLE "invitations" DROP CONSTRAINT "CHK_invitations_status"`);
    await queryRunner.query(
      `ALTER TABLE "invitations" ADD CONSTRAINT "CHK_invitations_status" CHECK ("status" IN ('pending', 'accepted', 'expired'))`,
    );
  }
}
