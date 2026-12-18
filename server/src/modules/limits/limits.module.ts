import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { SpendingLimit } from '../../entities/spending-limit.entity.js';
import { LimitsController } from './limits.controller.js';
import { LimitsService } from './limits.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([SpendingLimit, Category, Expense, Membership])],
  controllers: [LimitsController],
  providers: [LimitsService],
})
export class LimitsModule {}
