import { http } from '../../shared/api/http'
import type { Page } from '../../shared/api/types'
import type { CancelReason, ChatMessage, DealCreated, DealDetails, DealRole, DealStatus, DealSummary } from './model'

// «Написать автору»: создаёт сделку и первое сообщение
export const createDeal = (itemId: number, message: string) =>
  http<DealCreated>('/deals', { method: 'POST', body: { itemId, message } })

export function listDeals(params: { role?: DealRole; status?: DealStatus; page?: number } = {}) {
  const q = new URLSearchParams()
  if (params.role) q.set('role', params.role)
  if (params.status) q.set('status', params.status)
  if (params.page) q.set('page', String(params.page))
  const qs = q.toString()
  return http<Page<DealSummary>>(`/deals${qs ? `?${qs}` : ''}`)
}

export const getDeal = (id: number) => http<DealDetails>(`/deals/${id}`)

// Без after — последние сообщения, с after — только новые
export const listMessages = (id: number, after?: number) =>
  http<ChatMessage[]>(`/deals/${id}/messages${after ? `?after=${after}` : ''}`)

export const sendMessage = (id: number, body: string) =>
  http<ChatMessage>(`/deals/${id}/messages`, { method: 'POST', body: { body } })

// Действия участников. Каждое возвращает обновлённую сделку.
export const acceptDeal = (id: number, data: { meetingAt?: string; meetingNote?: string }) =>
  http<DealDetails>(`/deals/${id}/accept`, { method: 'POST', body: data })
export const handoverDeal = (id: number) => http<DealDetails>(`/deals/${id}/handover`, { method: 'POST' })
export const confirmDeal = (id: number) => http<DealDetails>(`/deals/${id}/confirm`, { method: 'POST' })
export const cancelDeal = (id: number, data: { reason: CancelReason; comment?: string }) =>
  http<DealDetails>(`/deals/${id}/cancel`, { method: 'POST', body: data })

// Отзыв о собеседнике после завершённой сделки (1..5 и необязательный текст). Возвращает обновлённую сделку.
export const createReview = (id: number, data: { rating: number; text?: string }) =>
  http<DealDetails>(`/deals/${id}/review`, { method: 'POST', body: data })
