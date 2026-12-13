import { ShiftStatus, SignupStatus } from '@prisma/client'

export interface ShiftDto {
  id: number
  point: { id: number; name: string; address: string }
  startsAt: string
  endsAt: string
  hours: number // за сколько часов начисляются Добро-баллы (1 час — 1 балл)
  capacity: number
  taken: number // занято мест
  freeSeats: number
  tasks: string
  status: ShiftStatus
  mySignup: { id: number; status: SignupStatus; hoursCredited: number | null } | null
}

export interface ShiftSignupDto {
  id: number
  userId: number
  name: string
  status: SignupStatus
  hoursCredited: number | null
}

// Смена в кабинете организатора: со списком записавшихся
export interface ShiftAdminDto extends ShiftDto {
  signups: ShiftSignupDto[]
}

export interface MyShiftDto {
  signupId: number
  status: SignupStatus
  hoursCredited: number | null
  shift: Omit<ShiftDto, 'mySignup'> & { status: ShiftStatus }
}
