import { ItemSource, TransferFormat } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import { IsEnum, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator'
import { PaginationQueryDto } from '../../common/pagination.dto'

// Пустая строка в query (?lat=) — это «не передано», а не 0
const toNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined ? undefined : Number(value)

// GET /items/nearby — «Вещи рядом». Открыт гостям.
// Центр поиска задаётся одним из двух способов:
//   1) lat + lng — геолокация браузера (только с разрешения пользователя, FR-MAP-05);
//   2) districtId — район, выбранный вручную (запасной путь, если геолокацию не дали).
// Если переданы оба, используются координаты. Проверка «одно из двух» — в ItemsService.nearby.
// Расстояние считается до центра района вещи, а не до адреса автора (BR-LIST-02).
export class ListNearbyQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(toNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  lat?: number

  @IsOptional()
  @Transform(toNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  lng?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  districtId?: number

  // Радиус поиска, км
  @IsOptional()
  @Transform(toNumber)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.5)
  @Max(100)
  radiusKm: number = 10

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number

  @IsOptional()
  @IsEnum(TransferFormat)
  transferFormat?: TransferFormat

  @IsOptional()
  @IsEnum(ItemSource)
  source?: ItemSource
}
