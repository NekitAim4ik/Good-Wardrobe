import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common'
import { Public } from '../auth/decorators/public.decorator'
import { ListPointsQueryDto } from './dto/list-points-query.dto'
import { PointDto, PointListDto } from './points.responses'
import { PointsService } from './points.service'

// Публичная часть: карта и список пунктов видны всем, в том числе гостям (раздел 2 ТЗ)
@Controller('points')
export class PointsController {
  constructor(private readonly points: PointsService) {}

  @Public()
  @Get()
  list(@Query() query: ListPointsQueryDto): Promise<PointListDto> {
    return this.points.list(query)
  }

  @Public()
  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number): Promise<PointDto> {
    return this.points.get(id)
  }
}
