import { PointKind, PointStatus } from '@prisma/client'

export interface PointDto {
  id: number
  name: string
  kind: PointKind
  status: PointStatus
  address: string
  lat: number
  lng: number
  geoVerified: boolean // false — точка на карте приблизительная
  hoursText: string
  phone: string | null
  website: string | null
  canAccept: boolean
  acceptsAllCategories: boolean // «любые вещи»; тогда categories пуст
  categories: { id: number; name: string }[]
  acceptedNote: string | null
  acceptRules: string | null
  canGive: boolean
  giveConditions: string | null
  pointsEnabled: boolean // за сдачу начисляются баллы, выдача — за баллы
  issueCostPoints: number
  isTest: boolean
  distanceKm?: number // только если в запросе были lat и lng
}

export interface PointListDto {
  items: PointDto[]
  total: number
}
