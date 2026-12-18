import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity.js';
import { Expense } from '../../entities/expense.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { Recurrence } from '../../entities/recurrence.entity.js';
import { RecurrencesController } from './recurrences.controller.js';
import { RecurrencesService } from './recurrences.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Recurrence, Expense, Family, Membership, Category])],
  controllers: [RecurrencesController],
  providers: [RecurrencesService],
})
export class RecurrencesModule {}
