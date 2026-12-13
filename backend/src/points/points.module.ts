import { Module } from '@nestjs/common'
import { PointAccessService } from './point-access.service'
import { PointsController } from './points.controller'
import { PointsService } from './points.service'

@Module({
  controllers: [PointsController],
  providers: [PointsService, PointAccessService],
  exports: [PointAccessService], // кабинет организатора и смены проверяют права через него
})
export class PointsModule {}
