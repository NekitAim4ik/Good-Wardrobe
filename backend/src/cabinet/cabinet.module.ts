import { Module } from '@nestjs/common'
import { PointsModule } from '../points/points.module'
import { CabinetController } from './cabinet.controller'
import { CabinetService } from './cabinet.service'

@Module({ imports: [PointsModule], controllers: [CabinetController], providers: [CabinetService] })
export class CabinetModule {}
