export type ShiftStatus = 'planned' | 'cancelled'
export type SignupStatus = 'registered' | 'cancelled' | 'attended' | 'absent'

export interface Shift {
  id: number
  point: { id: number; name: string; address: string }
  startsAt: string
  endsAt: string
  hours: number // 1 час смены = 1 Добро-балл
  capacity: number
  taken: number
  freeSeats: number
  tasks: string
  status: ShiftStatus
  mySignup: { id: number; status: SignupStatus; hoursCredited: number | null } | null
}

export interface ShiftSignup {
  id: number
  userId: number
  name: string
  status: SignupStatus
  hoursCredited: number | null
}

// Смена в кабинете организатора: со списком записавшихся
export interface ShiftAdmin extends Shift {
  signups: ShiftSignup[]
}

export interface MyShift {
  signupId: number
  status: SignupStatus
  hoursCredited: number | null
  shift: Omit<Shift, 'mySignup'>
}

export const signupStatusLabels: Record<SignupStatus, string> = {
  registered: 'Записан',
  cancelled: 'Запись отменена',
  attended: 'Участие подтверждено',
  absent: 'Не пришёл',
}
