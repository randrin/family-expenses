import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInvitations1740000005000 implements MigrationInterface {
  name = 'CreateInvitations1740000005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "invitations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "familyId" uuid NOT NULL,
        "invitedByUserId" uuid NOT NULL,
        "firstName" character varying NOT NULL,
        "lastName" character varying NOT NULL,
        "email" character varying NOT NULL,
        "phone" character varying,
        "token" character varying NOT NULL,
        "status" character varying NOT NULL,
        "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
        "acceptedByUserId" uuid,
        "acceptedAt" TIMESTAMP WITH TIME ZONE,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invitations" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_invitations_token" UNIQUE ("token"),
        CONSTRAINT "FK_invitations_family" FOREIGN KEY ("familyId") REFERENCES "families" ("id"),
        CONSTRAINT "FK_invitations_invited_by" FOREIGN KEY ("invitedByUserId") REFERENCES "users" ("id"),
        CONSTRAINT "FK_invitations_accepted_by" FOREIGN KEY ("acceptedByUserId") REFERENCES "users" ("id"),
        CONSTRAINT "CHK_invitations_status" CHECK ("status" IN ('pending', 'accepted', 'expired'))
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_invitations_pending_email"
      ON "invitations" ("familyId", "email")
      WHERE "status" = 'pending'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "invitations"`);
  }
}
