import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

export type CategoryDirection = 'in' | 'out';
export const CATEGORY_GROUPS = ['fixed', 'flexible', 'extra', 'savings', 'tontine', 'investment', 'income'] as const;
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];

export const SALARY_CATEGORY_NAME = 'Salaire ou Revenus';
export const SALARY_CATEGORY_COLOR = '#0f766e';

@Entity('categories')
@Unique('UQ_categories_family_name', ['familyId', 'name'])
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  familyId: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar', length: 7 })
  color: string;

  @Column({ type: 'varchar' })
  direction: CategoryDirection;

  @Column({ type: 'varchar', name: 'categoryGroup' })
  group: CategoryGroup;

  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Column({ type: 'uuid', nullable: true })
  createdByUserId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
