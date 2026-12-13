import { ItemCondition, PointKind, PointOpType, PointStatus, StaffRole } from '@prisma/client'

export interface MyPointDto {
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

export interface InventoryItemDto {
  id: number
  title: string
  category: { id: number; name: string }
  condition: ItemCondition
  quantity: number // осталось
  initialQuantity: number // принято
  weightKg: number | null
  receivedAt: string
}

export interface OperationDto {
  id: number
  type: PointOpType
  createdAt: string
  performedBy: { id: number; name: string }
  counterpart: { id: number; name: string } | null
  comment: string | null
  pointsDelta: number // у контрагента: + за сдачу, − за выдачу
  lines: { inventoryItemId: number; title: string; category: string; quantity: number }[]
}

export interface ReportDto {
  from: string
  to: string
  intakeItems: number
  issueItems: number
  writeoffItems: number
  operations: number
  pointsAwarded: number
  pointsSpent: number
  stockNow: number // сейчас на складе, штук
  byCategory: { category: string; intake: number; issue: number; writeoff: number }[]
}

export interface StaffDto {
  userId: number
  name: string
  email: string
  role: StaffRole
}
