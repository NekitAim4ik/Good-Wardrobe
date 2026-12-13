import { ItemCondition, PointOpType, StaffRole } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEmail, IsEnum, IsInt, IsNumber, IsOptional, IsString, Matches,
  Max, MaxLength, Min, MinLength, ValidateNested, IsDateString,
} from 'class-validator'
import { PaginationQueryDto } from '../../common/pagination.dto'
import { normalizeEmail, toOptionalBool, trim } from '../../common/transforms'

// Идентификатор операции, который браузер генерирует при открытии формы. Повторная отправка той же
// формы (двойной клик, повтор после обрыва сети) не создаёт второй операции (AC-PTS-02, NFR-REL-01).
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/
const REQUEST_ID_MESSAGE = 'Некорректный идентификатор операции.'

export class IntakeLineDto {
  @IsInt({ message: 'Выберите категорию.' })
  @Min(1)
  categoryId!: number

  @Transform(trim)
  @IsString()
  @MinLength(2, { message: 'Опишите вещь — не короче 2 символов.' })
  @MaxLength(100)
  title!: string

  @IsEnum(ItemCondition, { message: 'Выберите состояние.' })
  condition!: ItemCondition

  @IsInt({ message: 'Укажите количество.' })
  @Min(1)
  @Max(100)
  quantity!: number

  // Общий вес партии, кг. Если не взвешивали — не указывается (для экологии тогда берётся оценка по категории)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1000)
  weightKg?: number
}

export class IntakeDto {
  @Matches(REQUEST_ID_PATTERN, { message: REQUEST_ID_MESSAGE })
  requestId!: string

  // Кому начислить баллы за сдачу. Без почты вещи принимаются, но баллы никому не начисляются.
  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Укажите корректную почту.' })
  donorEmail?: string

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  comment?: string

  @IsArray()
  @ArrayMinSize(1, { message: 'Добавьте хотя бы одну вещь.' })
  @ArrayMaxSize(20, { message: 'Не больше 20 позиций за одну операцию.' })
  @ValidateNested({ each: true })
  @Type(() => IntakeLineDto)
  lines!: IntakeLineDto[]
}

export class StockLineDto {
  @IsInt()
  @Min(1)
  inventoryItemId!: number

  @IsInt({ message: 'Укажите количество.' })
  @Min(1)
  @Max(100)
  quantity!: number
}

export class IssueDto {
  @Matches(REQUEST_ID_PATTERN, { message: REQUEST_ID_MESSAGE })
  requestId!: string

  // Кто получает вещи. Обязателен, если выдача идёт за баллы.
  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Укажите корректную почту.' })
  recipientEmail?: string

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  comment?: string

  @IsArray()
  @ArrayMinSize(1, { message: 'Выберите хотя бы одну вещь.' })
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => StockLineDto)
  lines!: StockLineDto[]
}

export class WriteoffDto {
  @Matches(REQUEST_ID_PATTERN, { message: REQUEST_ID_MESSAGE })
  requestId!: string

  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Укажите причину списания.' })
  @MaxLength(300)
  reason!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => StockLineDto)
  lines!: StockLineDto[]
}

export class ListInventoryQueryDto extends PaginationQueryDto {
  // true — показать и то, что уже выдано или списано
  @IsOptional()
  @Transform(toOptionalBool)
  @IsBoolean()
  includeEmpty?: boolean
}

export class ListOperationsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(PointOpType)
  type?: PointOpType
}

export class ReportQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string

  @IsOptional()
  @IsDateString()
  to?: string
}

export class AddStaffDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Укажите корректную почту.' })
  email!: string

  @IsOptional()
  @IsEnum(StaffRole)
  role?: StaffRole
}
