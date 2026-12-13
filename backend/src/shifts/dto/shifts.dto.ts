import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator'
import { PaginationQueryDto } from '../../common/pagination.dto'
import { toOptionalBool, trim } from '../../common/transforms'

// POST /points/:id/shifts — организатор создаёт смену (FR-ORG-06, AC-ORG-01)
export class CreateShiftDto {
  @IsDateString({}, { message: 'Укажите время начала.' })
  startsAt!: string

  @IsDateString({}, { message: 'Укажите время окончания.' })
  endsAt!: string

  @IsInt({ message: 'Укажите число мест.' })
  @Min(1, { message: 'Нужно хотя бы одно место.' })
  @Max(100)
  capacity!: number

  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Опишите задачи — не короче 3 символов.' })
  @MaxLength(500)
  tasks!: string
}

// GET /shifts — ближайшие смены для записи
export class ListShiftsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pointId?: number
}

// GET /points/:id/shifts — смены пункта для организатора
export class ListPointShiftsQueryDto extends PaginationQueryDto {
  // true — прошедшие смены
  @IsOptional()
  @Transform(toOptionalBool)
  @IsBoolean()
  past?: boolean
}

// POST /shifts/:id/signups/:signupId/attendance
export class AttendanceDto {
  @IsBoolean({ message: 'Укажите, был ли волонтёр на смене.' })
  present!: boolean
}
