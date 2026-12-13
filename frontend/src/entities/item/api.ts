import { http } from '../../shared/api/http'
import type { Page } from '../../shared/api/types'
import type {
  ItemCardData, ItemDetails, NearbyOrigin, NearbyPage, NewItemInput, ReportReason, UploadedPhoto,
} from './model'

// «Вещи рядом»: от координат (геолокация) или от выбранного района. Доступно гостям.
export function getNearbyItems(origin: NearbyOrigin, radiusKm: number, limit = 8) {
  const params = new URLSearchParams({ radiusKm: String(radiusKm), limit: String(limit) })
  if (origin.kind === 'coords') {
    params.set('lat', String(origin.lat))
    params.set('lng', String(origin.lng))
  } else {
    params.set('districtId', String(origin.districtId))
  }
  return http<NearbyPage>(`/items/nearby?${params}`)
}

export interface CatalogQuery {
  q?: string
  categoryId?: number
  condition?: string
  transferFormat?: string
  districtId?: number
  publishedAfter?: string // ISO-дата
  sort?: 'new' | 'old'
  page?: number
  limit?: number
}

// Каталог опубликованных вещей: поиск и фильтры (FR-LIST-04). Доступен гостям.
export function listItems(query: CatalogQuery) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  return http<Page<ItemCardData>>(`/items?${params}`)
}

// «Мои объявления»: все статусы, кроме удалённых
export const listMyItems = (page = 1, limit = 20) => http<Page<ItemCardData>>(`/items/mine?page=${page}&limit=${limit}`)

// Редактирование: сервер принимает только изменённые поля
export const updateItem = (id: number, data: Partial<NewItemInput>) =>
  http<ItemDetails>(`/items/${id}`, { method: 'PATCH', body: data })

export const setItemHidden = (id: number, hidden: boolean) =>
  http<ItemDetails>(`/items/${id}/visibility`, { method: 'POST', body: { hidden } })

export const deleteItem = (id: number) => http<void>(`/items/${id}`, { method: 'DELETE' })

// Жалоба на объявление (нужен вход). created: false — ваша прежняя жалоба ещё на рассмотрении.
export const reportItem = (id: number, data: { reason: ReportReason; comment?: string }) =>
  http<{ id: number; created: boolean }>(`/items/${id}/reports`, { method: 'POST', body: data })

// Карточка вещи. Если пользователь вошёл, в ответе есть блок viewer (клиент сам шлёт токен).
export const getItem = (id: number) => http<ItemDetails>(`/items/${id}`)

export const createItem = (data: NewItemInput) => http<ItemDetails>('/items', { method: 'POST', body: data })

// Загрузка одной фотографии: возвращает ключ для photoKeys и адрес для показа
export function uploadPhoto(file: File) {
  const form = new FormData()
  form.append('file', file)
  return http<UploadedPhoto>('/uploads', { method: 'POST', body: form })
}
