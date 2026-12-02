import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserPlatformRole1740000006000 implements MigrationInterface {
  name = 'AddUserPlatformRole1740000006000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD "platformRole" character varying NOT NULL DEFAULT 'user'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "platformRole"`);
  }
}
