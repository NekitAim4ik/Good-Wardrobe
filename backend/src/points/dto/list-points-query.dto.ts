import { PointKind } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { toOptionalBool, toOptionalNumber, trim } from '../../common/transforms'

// Статусы, которые можно запросить публично (pending — «на проверке» — наружу не виден)
export const PUBLIC_POINT_STATUSES = ['open', 'temporarily_closed', 'closed', 'needs_review'] as const

// GET /points — карта и список пунктов (FR-MAP-01, FR-MAP-04, AC-LOC-01..03). Открыт гостям.
// Геолокация необязательна: без lat/lng работает поиск по названию и адресу (q), AC-LOC-03.
export class ListPointsQueryDto {
  // Поиск по названию и адресу: «Московская», «Каравелла»
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number

  @IsOptional()
  @IsEnum(PointKind)
  kind?: PointKind

  // true — только пункты, где можно забрать вещи
  @IsOptional()
  @Transform(toOptionalBool)
  @IsBoolean()
  canGive?: boolean

  @IsOptional()
  @IsIn(PUBLIC_POINT_STATUSES)
  status?: (typeof PUBLIC_POINT_STATUSES)[number]

  // Если переданы lat и lng — считаем расстояния и сортируем от ближних к дальним
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  lat?: number

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  lng?: number

  // Радиус, км (только вместе с lat/lng); без него показываем все пункты с расстоянием
  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.5)
  @Max(500)
  radiusKm?: number
}
