import { ItemSource, TransferFormat } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import { IsEnum, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator'
import { PaginationQueryDto } from '../../common/pagination.dto'

const toNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined ? undefined : Number(value)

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
