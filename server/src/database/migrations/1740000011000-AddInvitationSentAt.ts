import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvitationSentAt1740000011000 implements MigrationInterface {
  name = 'AddInvitationSentAt1740000011000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invitations" ADD "sentAt" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`UPDATE "invitations" SET "sentAt" = "createdAt"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invitations" DROP COLUMN "sentAt"`);
  }
}
