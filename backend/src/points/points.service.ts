import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { haversineKm } from '../common/geo'
import { invalid } from '../common/errors'
import { PrismaService } from '../prisma/prisma.service'
import { ListPointsQueryDto } from './dto/list-points-query.dto'
import { PointDto, PointListDto } from './points.responses'

const MAX_POINTS = 300 // защита от «выдать всё»: пунктов на карте города — десятки

export const pointInclude = {
  categories: { select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.PointInclude

type PointWithCategories = Prisma.PointGetPayload<{ include: typeof pointInclude }>

export function toPointDto(p: PointWithCategories, distanceKm?: number): PointDto {
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    status: p.status,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    geoVerified: p.geoVerified,
    hoursText: p.hoursText,
    phone: p.phone,
    website: p.website,
    canAccept: p.canAccept,
    acceptsAllCategories: p.acceptsAllCategories,
    categories: p.categories,
    acceptedNote: p.acceptedNote,
    acceptRules: p.acceptRules,
    canGive: p.canGive,
    giveConditions: p.giveConditions,
    pointsEnabled: p.pointsEnabled,
    issueCostPoints: p.issueCostPoints,
    isTest: p.isTest,
    ...(distanceKm === undefined ? {} : { distanceKm: Math.round(distanceKm * 10) / 10 }),
  }
}

@Injectable()
export class PointsService {
  constructor(private readonly prisma: PrismaService) {}

  // Список для карты и таблицы. Фильтры: категория, формат, «можно забрать», статус, расстояние, текст.
  async list(query: ListPointsQueryDto): Promise<PointListDto> {
    const hasLat = query.lat !== undefined
    const hasLng = query.lng !== undefined
    if (hasLat !== hasLng) throw invalid('Передайте обе координаты: lat и lng.', hasLat ? 'lng' : 'lat')

    const and: Prisma.PointWhereInput[] = []
    if (query.categoryId) {
      // Пункт подходит, если принимает любые вещи или именно эту категорию
      and.push({ canAccept: true, OR: [{ acceptsAllCategories: true }, { categories: { some: { id: query.categoryId } } }] })
    }
    if (query.q) {
      and.push({ OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { address: { contains: query.q, mode: 'insensitive' } }] })
    }

    const rows = await this.prisma.point.findMany({
      where: {
        status: query.status ?? { not: 'pending' },
        kind: query.kind,
        canGive: query.canGive ? true : undefined,
        AND: and,
      },
      include: pointInclude,
      orderBy: { name: 'asc' },
      take: MAX_POINTS,
    })

    if (query.lat === undefined || query.lng === undefined) {
      return { items: rows.map((p) => toPointDto(p)), total: rows.length }
    }

    const { lat, lng, radiusKm } = query
    const items = rows
      .map((p) => ({ p, km: haversineKm(lat, lng, p.lat, p.lng) }))
      .filter(({ km }) => radiusKm === undefined || km <= radiusKm)
      .sort((a, b) => a.km - b.km)
      .map(({ p, km }) => toPointDto(p, km))
    return { items, total: items.length }
  }

  // Карточка пункта: адрес, часы работы, контакты, принимаемые вещи (FR-MAP-03)
  async get(id: number): Promise<PointDto> {
    const point = await this.prisma.point.findFirst({ where: { id, status: { not: 'pending' } }, include: pointInclude })
    if (!point) throw new NotFoundException('Пункт не найден.')
    return toPointDto(point)
  }
}
