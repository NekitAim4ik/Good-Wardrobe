import type { Page } from '../../shared/api/types'

export type ItemSource = 'direct' | 'point'

// ───────── Данные с сервера (GET /api/items/:id), см. backend/src/items/items.responses.ts ─────────

export type ItemStatus = 'published' | 'reserved' | 'transferred' | 'hidden' | 'rejected'
export type ItemCondition = 'brand_new' | 'excellent' | 'good' | 'fair'
export type TransferFormat = 'gift' | 'exchange'

export interface PublicUser {
  id: number
  name: string
  completedDeals: number
  memberSince: string // ISO-дата
}

export interface ItemDetails {
  id: number
  title: string
  source: ItemSource
  status: ItemStatus
  category: { id: number; name: string }
  condition: ItemCondition
  transferFormat: TransferFormat
  district: { id: number; name: string }
  coverUrl: string | null
  publishedAt: string
  description: string
  wantedInReturn: string | null
  quantity: number
  weightKg: number | null
  meetingNote: string | null
  photos: string[]
  owner: PublicUser
  // Что можно делать именно этому зрителю — кнопки на карточке строятся из этого блока
  viewer: {
    isOwner: boolean
    canRequest: boolean
    activeDealId: number | null
    activeDealStatus: string | null
  }
}

// ───────── «Вещи рядом» (GET /api/items/nearby), см. backend/src/items/items.responses.ts ─────────

// Карточка вещи в списках: каталог (GET /items), «Мои объявления» (GET /items/mine), «Вещи рядом»
export interface ItemCardData {
  id: number
  title: string
  source: ItemSource
  status: ItemStatus
  category: { id: number; name: string }
  condition: ItemCondition
  transferFormat: TransferFormat
  district: { id: number; name: string }
  coverUrl: string | null
  publishedAt: string
}

export interface NearbyItem extends ItemCardData {
  distanceKm: number // до центра района вещи, а не до адреса автора
}

export interface NearbyPage extends Page<NearbyItem> {
  radiusKm: number
  origin: { kind: 'coords' | 'district'; district: { id: number; name: string } | null }
}

// Центр поиска: координаты браузера (в памяти, не сохраняются) либо выбранный район
export type NearbyOrigin = { kind: 'coords'; lat: number; lng: number } | { kind: 'district'; districtId: number }

export const conditionLabels: Record<ItemCondition, string> = {
  brand_new: 'Новое',
  excellent: 'Отличное',
  good: 'Хорошее',
  fair: 'Удовлетворительное',
}

export const formatLabels: Record<TransferFormat, string> = {
  gift: 'Отдам даром',
  exchange: 'Обмен',
}

export const statusLabels: Record<ItemStatus, string> = {
  published: 'Опубликовано',
  reserved: 'Зарезервировано',
  transferred: 'Передано',
  hidden: 'Скрыто',
  rejected: 'Отклонено',
}

export type ReportReason = 'prohibited_item' | 'fake_or_scam' | 'offensive' | 'spam' | 'other'

export const reportReasonLabels: Record<ReportReason, string> = {
  prohibited_item: 'Запрещённая или опасная вещь',
  fake_or_scam: 'Обман или мошенничество',
  offensive: 'Оскорбительное содержание',
  spam: 'Спам или реклама',
  other: 'Другое',
}

// Пояснение для объявлений, которые не опубликованы
export const statusNotices: Partial<Record<ItemStatus, string>> = {
  reserved: 'Вещь зарезервирована: автор уже договорился с другим человеком.',
  transferred: 'Эту вещь уже передали новому владельцу.',
  hidden: 'Объявление скрыто — его видите только вы.',
  rejected: 'Объявление отклонено модератором и не показывается в каталоге.',
}

// Тело POST /api/items. Лимиты совпадают с backend/src/items/items.constants.ts.
export interface NewItemInput {
  title: string
  description: string
  categoryId: number
  condition: ItemCondition
  transferFormat: TransferFormat
  wantedInReturn?: string
  quantity: number
  weightKg?: number | null // null при редактировании — очистить вес
  districtId: number
  meetingNote?: string
  photoKeys: string[] // ключи файлов, полученные от POST /api/uploads; первый — обложка
}

export const ITEM_LIMITS = {
  titleMin: 3, titleMax: 100,
  descriptionMin: 10, descriptionMax: 2000,
  wantedMax: 300, meetingNoteMax: 300,
  quantityMax: 100, weightMaxKg: 1000,
  photosMin: 1, photosMax: 5,
} as const

export const PHOTO_RULES = {
  maxBytes: 5 * 1024 * 1024,
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
} as const

export interface UploadedPhoto {
  key: string
  url: string
}
