import 'reflect-metadata';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { Category } from '../entities/category.entity.js';
import { CategoryLayout } from '../entities/category-layout.entity.js';
import { Expense } from '../entities/expense.entity.js';
import { Family } from '../entities/family.entity.js';
import { Invitation } from '../entities/invitation.entity.js';
import { Membership } from '../entities/membership.entity.js';
import { Recurrence } from '../entities/recurrence.entity.js';
import { SpendingLimit } from '../entities/spending-limit.entity.js';
import { User } from '../entities/user.entity.js';

const databaseDir = dirname(fileURLToPath(import.meta.url));

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [User, Family, Membership, Category, CategoryLayout, Expense, Invitation, Recurrence, SpendingLimit],
  migrations: [join(databaseDir, 'migrations', '*.js'), join(databaseDir, 'migrations', '*.ts')],
  synchronize: false,
});
