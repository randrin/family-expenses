import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('category_layouts')
@Unique('UQ_category_layouts_category_member', ['categoryId', 'memberUserId'])
export class CategoryLayout {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  familyId: string;

  @Column({ type: 'uuid' })
  categoryId: string;

  @Column({ type: 'uuid' })
  memberUserId: string;
}
