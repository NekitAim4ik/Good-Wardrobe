import { http } from '../../shared/api/http'
import type { ItemDetails, NearbyOrigin, NearbyPage, NewItemInput, UploadedPhoto } from './model'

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

export const getItem = (id: number) => http<ItemDetails>(`/items/${id}`)

export const createItem = (data: NewItemInput) => http<ItemDetails>('/items', { method: 'POST', body: data })

export function uploadPhoto(file: File) {
  const form = new FormData()
  form.append('file', file)
  return http<UploadedPhoto>('/uploads', { method: 'POST', body: form })
}