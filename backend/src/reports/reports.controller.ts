import { Body, Controller, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { AuthUser } from '../auth/auth.types'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { CreateReportDto } from './dto/create-report.dto'
import { ReportCreatedDto, ReportsService } from './reports.service'

// POST /items/:id/reports — жалоба на объявление. Нужен вход; 10 жалоб в минуту против спама.
@Controller('items')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post(':id/reports')
  create(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReportDto,
  ): Promise<ReportCreatedDto> {
    return this.reports.createForItem(id, user, dto)
  }
}
