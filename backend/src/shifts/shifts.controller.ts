import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { AuthUser } from '../auth/auth.types'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { Page, PaginationQueryDto } from '../common/pagination.dto'
import { AttendanceDto, CreateShiftDto, ListPointShiftsQueryDto, ListShiftsQueryDto } from './dto/shifts.dto'
import { MyShiftDto, ShiftAdminDto, ShiftDto } from './shifts.responses'
import { ShiftsService } from './shifts.service'

// Волонтёрские смены (UC-ORG-01). Закрыто входом; роль на пункт проверяется в сервисе.
@Controller()
export class ShiftsController {
  constructor(private readonly shifts: ShiftsService) {}

  // — волонтёр —
  @Get('shifts')
  upcoming(@CurrentUser() user: AuthUser, @Query() q: ListShiftsQueryDto): Promise<Page<ShiftDto>> {
    return this.shifts.listUpcoming(user, q)
  }

  // Стоит раньше любых маршрутов вида shifts/:id
  @Get('shifts/mine')
  mine(@CurrentUser() user: AuthUser, @Query() q: PaginationQueryDto): Promise<Page<MyShiftDto>> {
    return this.shifts.mine(user, q)
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  @Post('shifts/:id/signup')
  signup(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<ShiftDto> {
    return this.shifts.signup(id, user)
  }

  @HttpCode(200)
  @Post('shifts/:id/signup/cancel')
  cancelSignup(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<ShiftDto> {
    return this.shifts.cancelSignup(id, user)
  }

  // — организатор —
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('points/:id/shifts')
  create(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Body() dto: CreateShiftDto): Promise<ShiftAdminDto> {
    return this.shifts.create(id, user, dto)
  }

  @Get('points/:id/shifts')
  listForPoint(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Query() q: ListPointShiftsQueryDto): Promise<Page<ShiftAdminDto>> {
    return this.shifts.listForPoint(id, user, q)
  }

  @HttpCode(200)
  @Post('shifts/:id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<ShiftAdminDto> {
    return this.shifts.cancel(id, user)
  }

  @HttpCode(200)
  @Post('shifts/:id/signups/:signupId/attendance')
  attendance(
    @Param('id', ParseIntPipe) id: number,
    @Param('signupId', ParseIntPipe) signupId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: AttendanceDto,
  ): Promise<ShiftAdminDto> {
    return this.shifts.markAttendance(id, signupId, user, dto.present)
  }
}
