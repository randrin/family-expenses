import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity.js';
import { CategoryLayout } from '../../entities/category-layout.entity.js';
import { Family } from '../../entities/family.entity.js';
import { Membership } from '../../entities/membership.entity.js';
import { User } from '../../entities/user.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { CategoryLayoutsService } from './category-layouts.service.js';
import { FamiliesController } from './families.controller.js';
import { FamiliesService } from './families.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Family, Membership, Category, CategoryLayout, User]), AuthModule],
  controllers: [FamiliesController],
  providers: [FamiliesService, CategoryLayoutsService],
})
export class FamiliesModule {}
