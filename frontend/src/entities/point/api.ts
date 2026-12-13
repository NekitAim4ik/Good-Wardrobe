import { http } from '../../shared/api/http'
import type { Point, PointQuery } from './model'

// Карта и список пунктов. Доступно гостям.
export function listPoints(query: PointQuery) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  return http<{ items: Point[]; total: number }>(`/points?${params}`)
}
