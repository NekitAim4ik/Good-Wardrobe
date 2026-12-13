import { Module } from '@nestjs/common'
import { PointsModule } from '../points/points.module'
import { ShiftsController } from './shifts.controller'
import { ShiftsService } from './shifts.service'

@Module({ imports: [PointsModule], controllers: [ShiftsController], providers: [ShiftsService] })
export class ShiftsModule {}
