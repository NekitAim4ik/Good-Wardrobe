import type { ItemCondition } from '../item/model'

export type PointKind = 'charity' | 'container' | 'exchange'
export type PointStatus = 'pending' | 'open' | 'temporarily_closed' | 'closed' | 'needs_review'

// Пункт приёма / обмена / выдачи (GET /api/points), см. backend/src/points/points.responses.ts
export interface Point {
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
  acceptsAllCategories: boolean
  categories: { id: number; name: string }[]
  acceptedNote: string | null
  acceptRules: string | null
  canGive: boolean
  giveConditions: string | null
  pointsEnabled: boolean
  issueCostPoints: number
  isTest: boolean
  distanceKm?: number
}

export const kindLabels: Record<PointKind, string> = {
  charity: 'Благотворительная организация',
  container: 'Контейнер для вещей',
  exchange: 'Пункт обмена «Добрый шкаф»',
}

// FR-MAP-06: открытый, временно закрытый, закрытый и требующий проверки пункт различаются
export const pointStatusLabels: Record<PointStatus, string> = {
  pending: 'На проверке',
  open: 'Открыт',
  temporarily_closed: 'Временно закрыт',
  closed: 'Закрыт',
  needs_review: 'Данные требуют проверки',
}

export type PointFilterStatus = Exclude<PointStatus, 'pending'>

export interface PointQuery {
  q?: string
  categoryId?: number
  kind?: PointKind
  canGive?: boolean
  status?: PointFilterStatus
  lat?: number
  lng?: number
  radiusKm?: number
}

export type { ItemCondition }
