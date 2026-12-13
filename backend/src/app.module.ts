import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AuthModule } from './auth/auth.module'
import { JwtAuthGuard } from './auth/guards/jwtauth.guard'
import { RolesGuard } from './auth/guards/roles.guard'
import { CabinetModule } from './cabinet/cabinet.module'
import { CatalogModule } from './catalog/catalog.module'
import { DealsModule } from './deals/deals.module'
import { validateEnv } from './config/env'
import { ItemsModule } from './items/items.module'
import { PointsModule } from './points/points.module'
import { PrismaModule } from './prisma/prisma.module'
import { ReportsModule } from './reports/reports.module'
import { ShiftsModule } from './shifts/shifts.module'
import { UploadsModule } from './uploads/uploads.module'
import { UsersModule } from './users/users.module'

// Новые модули (items, points, deals ...) добавляются в imports.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]), // общий лимит: 60 запросов в минуту с IP
    PrismaModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    UploadsModule,
    ItemsModule,
    DealsModule,
    ReportsModule,
    PointsModule,
    CabinetModule,
    ShiftsModule,
  ],
  providers: [
    // Порядок важен: лимит запросов → проверка токена → проверка роли
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
