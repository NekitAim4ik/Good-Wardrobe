import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { AuthUser } from '../auth/auth.types'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { Page } from '../common/pagination.dto'
import {
  AddStaffDto, IntakeDto, IssueDto, ListInventoryQueryDto, ListOperationsQueryDto, ReportQueryDto, WriteoffDto,
} from './dto/cabinet.dto'
import { InventoryItemDto, MyPointDto, OperationDto, ReportDto, StaffDto } from './cabinet.responses'
import { CabinetService } from './cabinet.service'

// Кабинет организатора и волонтёра (раздел 5.10 ТЗ). Все маршруты закрыты входом;
// права на конкретный пункт проверяет PointAccessService внутри сервиса.
@Controller()
export class CabinetController {
  constructor(private readonly cabinet: CabinetService) {}

  @Get('my/points')
  myPoints(@CurrentUser() user: AuthUser): Promise<MyPointDto[]> {
    return this.cabinet.myPoints(user)
  }

  @Get('points/:id/inventory')
  inventory(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Query() q: ListInventoryQueryDto): Promise<Page<InventoryItemDto>> {
    return this.cabinet.inventory(id, user, q)
  }

  @Get('points/:id/operations')
  operations(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Query() q: ListOperationsQueryDto): Promise<Page<OperationDto>> {
    return this.cabinet.operations(id, user, q)
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('points/:id/intake')
  intake(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: IntakeDto): Promise<OperationDto> {
    return this.cabinet.intake(id, user, dto)
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('points/:id/issue')
  issue(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: IssueDto): Promise<OperationDto> {
    return this.cabinet.issue(id, user, dto)
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('points/:id/writeoff')
  writeoff(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: WriteoffDto): Promise<OperationDto> {
    return this.cabinet.writeoff(id, user, dto)
  }

  @Get('points/:id/report')
  report(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Query() q: ReportQueryDto): Promise<ReportDto> {
    return this.cabinet.report(id, user, q)
  }

  @Get('points/:id/staff')
  staff(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<StaffDto[]> {
    return this.cabinet.staff(id, user)
  }

  @HttpCode(200)
  @Post('points/:id/staff')
  addStaff(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: AddStaffDto): Promise<StaffDto[]> {
    return this.cabinet.addStaff(id, user, dto)
  }

  @Delete('points/:id/staff/:userId')
  removeStaff(@Param('id', ParseIntPipe) id: number, @Param('userId', ParseIntPipe) userId: number, @CurrentUser() user: AuthUser): Promise<StaffDto[]> {
    return this.cabinet.removeStaff(id, user, userId)
  }
}
