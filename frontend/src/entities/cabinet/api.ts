import { http } from '../../shared/api/http'
import type { Page } from '../../shared/api/types'
import type { InventoryItem, IntakeLineInput, MyPoint, OpType, Operation, Report, StaffMember, StaffRole } from './model'

export const getMyPoints = () => http<MyPoint[]>('/my/points')

export const getInventory = (pointId: number, page = 1, limit = 50) =>
  http<Page<InventoryItem>>(`/points/${pointId}/inventory?page=${page}&limit=${limit}`)

export const getOperations = (pointId: number, page = 1, type?: OpType) =>
  http<Page<Operation>>(`/points/${pointId}/operations?page=${page}&limit=20${type ? `&type=${type}` : ''}`)

// requestId делает операцию идемпотентной: повтор той же формы не создаёт вторую запись и второе начисление
export const intake = (pointId: number, data: { requestId: string; donorEmail?: string; comment?: string; lines: IntakeLineInput[] }) =>
  http<Operation>(`/points/${pointId}/intake`, { method: 'POST', body: data })

export const issue = (pointId: number, data: { requestId: string; recipientEmail?: string; comment?: string; lines: { inventoryItemId: number; quantity: number }[] }) =>
  http<Operation>(`/points/${pointId}/issue`, { method: 'POST', body: data })

export const writeoff = (pointId: number, data: { requestId: string; reason: string; lines: { inventoryItemId: number; quantity: number }[] }) =>
  http<Operation>(`/points/${pointId}/writeoff`, { method: 'POST', body: data })

export const getReport = (pointId: number, from: string, to: string) =>
  http<Report>(`/points/${pointId}/report?from=${from}&to=${to}`)

export const getStaff = (pointId: number) => http<StaffMember[]>(`/points/${pointId}/staff`)
export const addStaff = (pointId: number, email: string, role: StaffRole = 'volunteer') =>
  http<StaffMember[]>(`/points/${pointId}/staff`, { method: 'POST', body: { email, role } })
export const removeStaff = (pointId: number, userId: number) =>
  http<StaffMember[]>(`/points/${pointId}/staff/${userId}`, { method: 'DELETE' })
