import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { configuration } from './config/configuration.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { DatabaseModule } from './database/database.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { FamiliesModule } from './modules/families/families.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { InvitationsModule } from './modules/invitations/invitations.module.js';
import { MembersModule } from './modules/members/members.module.js';
import { RecurrencesModule } from './modules/recurrences/recurrences.module.js';
import { LimitsModule } from './modules/limits/limits.module.js';
import { TransfersModule } from './modules/transfers/transfers.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    DatabaseModule,
    AuthModule,
    AdminModule,
    FamiliesModule,
    MembersModule,
    InvitationsModule,
    CategoriesModule,
    ExpensesModule,
    LimitsModule,
    RecurrencesModule,
    TransfersModule,
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? '',
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      runtimeMetrics: !Boolean(process.versions?.['webcontainer']),
      serviceId: 'server',
    }),
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
