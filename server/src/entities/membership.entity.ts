import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type MembershipRole = 'owner' | 'member' | 'child';

@Entity('memberships')
@Index('UQ_memberships_active_user', ['userId'], { unique: true, where: '"leftAt" IS NULL' })
export class Membership {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid' })
  familyId: string;

  @Column({ type: 'varchar' })
  role: MembershipRole;

  @Column({ type: 'varchar', nullable: true })
  relation: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  leftAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
