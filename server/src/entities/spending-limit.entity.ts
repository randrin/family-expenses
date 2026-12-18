import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

export const LIMIT_PERIODS = ['month', 'year'] as const;
export type LimitPeriod = (typeof LIMIT_PERIODS)[number];

@Entity('spending_limits')
@Unique('UQ_spending_limits_family_category_period', ['familyId', 'categoryId', 'period'])
export class SpendingLimit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  familyId: string;

  @Column({ type: 'uuid' })
  categoryId: string;

  @Column({ type: 'varchar' })
  period: LimitPeriod;

  @Column({ type: 'int' })
  amountMinor: number;

  @Column({ type: 'int', default: 80 })
  alertPercent: number;

  @Column({ type: 'uuid' })
  createdByUserId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
