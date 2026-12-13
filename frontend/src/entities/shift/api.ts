import { http } from '../../shared/api/http'
import type { Page } from '../../shared/api/types'
import type { MyShift, Shift, ShiftAdmin } from './model'

// Волонтёр
export const listUpcomingShifts = (page = 1) => http<Page<Shift>>(`/shifts?page=${page}&limit=20`)
export const listMyShifts = (page = 1) => http<Page<MyShift>>(`/shifts/mine?page=${page}&limit=20`)
export const signupForShift = (id: number) => http<Shift>(`/shifts/${id}/signup`, { method: 'POST' })
export const cancelSignup = (id: number) => http<Shift>(`/shifts/${id}/signup/cancel`, { method: 'POST' })

// Организатор
export const listPointShifts = (pointId: number, past: boolean) =>
  http<Page<ShiftAdmin>>(`/points/${pointId}/shifts?past=${past}&limit=20`)
export const createShift = (pointId: number, data: { startsAt: string; endsAt: string; capacity: number; tasks: string }) =>
  http<ShiftAdmin>(`/points/${pointId}/shifts`, { method: 'POST', body: data })
export const cancelShift = (id: number) => http<ShiftAdmin>(`/shifts/${id}/cancel`, { method: 'POST' })
export const markAttendance = (shiftId: number, signupId: number, present: boolean) =>
  http<ShiftAdmin>(`/shifts/${shiftId}/signups/${signupId}/attendance`, { method: 'POST', body: { present } })
