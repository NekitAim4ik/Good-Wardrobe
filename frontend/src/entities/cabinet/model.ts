import type { ItemCondition } from '../item/model'
import type { PointKind, PointStatus } from '../point/model'

export type StaffRole = 'organizer' | 'volunteer'
export type OpType = 'intake' | 'issue' | 'writeoff'

// Пункт, где работает пользователь (GET /api/my/points)
export interface MyPoint {
  id: number
  name: string
  address: string
  kind: PointKind
  status: PointStatus
  isTest: boolean
  canAccept: boolean
  canGive: boolean
  pointsEnabled: boolean
  issueCostPoints: number
  staffRole: StaffRole | 'admin'
}

export interface InventoryItem {
  id: number
  title: string
  category: { id: number; name: string }
  condition: ItemCondition
  quantity: number
  initialQuantity: number
  weightKg: number | null
  receivedAt: string
}

export interface Operation {
  id: number
  type: OpType
  createdAt: string
  performedBy: { id: number; name: string }
  counterpart: { id: number; name: string } | null
  comment: string | null
  pointsDelta: number
  lines: { inventoryItemId: number; title: string; category: string; quantity: number }[]
}

export interface Report {
  from: string
  to: string
  intakeItems: number
  issueItems: number
  writeoffItems: number
  operations: number
  pointsAwarded: number
  pointsSpent: number
  stockNow: number
  byCategory: { category: string; intake: number; issue: number; writeoff: number }[]
}

export interface StaffMember {
  userId: number
  name: string
  email: string
  role: StaffRole
}

export interface IntakeLineInput {
  categoryId: number
  title: string
  condition: ItemCondition
  quantity: number
  weightKg?: number
}

export const opTypeLabels: Record<OpType, string> = { intake: 'Приём', issue: 'Выдача', writeoff: 'Списание' }
export const staffRoleLabels: Record<StaffRole | 'admin', string> = {
  organizer: 'организатор', volunteer: 'волонтёр', admin: 'администратор',
}
