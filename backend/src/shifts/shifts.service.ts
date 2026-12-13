import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { AuthUser } from '../auth/auth.types'
import { invalid } from '../common/errors'
import { Page, PaginationQueryDto } from '../common/pagination.dto'
import { PointAccessService } from '../points/point-access.service'
import { PrismaService } from '../prisma/prisma.service'
import { CreateShiftDto, ListPointShiftsQueryDto, ListShiftsQueryDto } from './dto/shifts.dto'
import { MyShiftDto, ShiftAdminDto, ShiftDto } from './shifts.responses'

const HOUR = 60 * 60 * 1000
const MIN_SHIFT_HOURS = 1
const MAX_SHIFT_HOURS = 12
// Отменить запись можно не позже чем за столько часов до начала (FR-ORG-07: «в допустимые сроки»)
const CANCEL_DEADLINE_HOURS = 2
// Места занимают все, кроме отменивших запись
const TAKING_SEAT = ['registered', 'attended', 'absent'] as const

const shiftInclude = {
  point: { select: { id: true, name: true, address: true } },
  signups: { include: { user: { select: { id: true, name: true } } }, orderBy: { id: 'asc' } },
} satisfies Prisma.ShiftInclude

type ShiftFull = Prisma.ShiftGetPayload<{ include: typeof shiftInclude }>

// Добро-баллы: 1 за каждый полный час смены (раздел 3.4 ТЗ)
const hoursOf = (s: { startsAt: Date; endsAt: Date }) => Math.floor((s.endsAt.getTime() - s.startsAt.getTime()) / HOUR)

function toShiftDto(s: ShiftFull, userId?: number): ShiftDto {
  const taken = s.signups.filter((x) => (TAKING_SEAT as readonly string[]).includes(x.status)).length
  const mine = userId === undefined ? undefined : s.signups.find((x) => x.userId === userId)
  return {
    id: s.id,
    point: s.point,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    hours: hoursOf(s),
    capacity: s.capacity,
    taken,
    freeSeats: Math.max(0, s.capacity - taken),
    tasks: s.tasks,
    status: s.status,
    mySignup: mine ? { id: mine.id, status: mine.status, hoursCredited: mine.hoursCredited } : null,
  }
}

@Injectable()
export class ShiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: PointAccessService,
  ) {}

  // ───────────── Организатор ─────────────

  async create(pointId: number, user: AuthUser, dto: CreateShiftDto): Promise<ShiftAdminDto> {
    await this.access.require(pointId, user, 'organizer')
    const startsAt = new Date(dto.startsAt)
    const endsAt = new Date(dto.endsAt)
    if (startsAt <= new Date()) throw invalid('Смена должна начинаться в будущем.', 'startsAt')
    const hours = (endsAt.getTime() - startsAt.getTime()) / HOUR
    if (hours < MIN_SHIFT_HOURS) throw invalid(`Смена — не короче ${MIN_SHIFT_HOURS} часа.`, 'endsAt')
    if (hours > MAX_SHIFT_HOURS) throw invalid(`Смена — не длиннее ${MAX_SHIFT_HOURS} часов.`, 'endsAt')

    const shift = await this.prisma.shift.create({
      data: { pointId, startsAt, endsAt, capacity: dto.capacity, tasks: dto.tasks, createdById: user.id },
      include: shiftInclude,
    })
    return this.toAdminDto(shift)
  }

  async listForPoint(pointId: number, user: AuthUser, q: ListPointShiftsQueryDto): Promise<Page<ShiftAdminDto>> {
    await this.access.require(pointId, user, 'organizer')
    const now = new Date()
    const where: Prisma.ShiftWhereInput = { pointId, ...(q.past ? { endsAt: { lte: now } } : { endsAt: { gt: now } }) }
    const [rows, total] = await Promise.all([
      this.prisma.shift.findMany({
        where, include: shiftInclude, orderBy: { startsAt: q.past ? 'desc' : 'asc' },
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.shift.count({ where }),
    ])
    return { items: rows.map((s) => this.toAdminDto(s)), page: q.page, limit: q.limit, total }
  }

  // Отмена смены до начала: записавшиеся получают уведомление (UC-ORG-01)
  async cancel(id: number, user: AuthUser): Promise<ShiftAdminDto> {
    const shift = await this.loadForOrganizer(id, user)
    if (shift.status === 'cancelled') return this.toAdminDto(shift)
    if (shift.startsAt <= new Date()) throw new ConflictException('Смена уже началась — отменить её нельзя.')

    await this.prisma.$transaction(async (tx) => {
      await tx.shift.update({ where: { id }, data: { status: 'cancelled' } })
      const registered = shift.signups.filter((s) => s.status === 'registered')
      if (registered.length > 0) {
        await tx.notification.createMany({ data: registered.map((s) => ({ userId: s.userId, type: 'shift_cancelled' as const })) })
      }
    })
    return this.toAdminDto(await this.loadShift(id))
  }

  // Отметка участия (FR-ORG-08, AC-ORG-02). «Был» начисляет Добро-баллы: 1 за каждый час смены, один раз.
  async markAttendance(shiftId: number, signupId: number, user: AuthUser, present: boolean): Promise<ShiftAdminDto> {
    const shift = await this.loadForOrganizer(shiftId, user)
    if (shift.status === 'cancelled') throw new ConflictException('Смена отменена.')
    if (shift.startsAt > new Date()) throw new ConflictException('Смена ещё не началась: отметить участие можно после начала.')

    const signup = shift.signups.find((s) => s.id === signupId)
    if (!signup) throw new NotFoundException('Запись не найдена.')
    if (signup.status === 'cancelled') throw new ConflictException('Волонтёр отменил запись на эту смену.')

    if (!present) {
      if (signup.status === 'attended') throw new ConflictException('Участие уже подтверждено и баллы начислены.')
      await this.prisma.shiftSignup.update({ where: { id: signupId }, data: { status: 'absent' } })
      return this.toAdminDto(await this.loadShift(shiftId))
    }

    if (signup.status === 'attended') return this.toAdminDto(shift) // повторное нажатие — ничего не меняем

    const hours = hoursOf(shift)
    await this.prisma.$transaction(async (tx) => {
      // Переход в «attended» только из registered/absent: второй параллельный запрос получит count = 0
      const { count } = await tx.shiftSignup.updateMany({
        where: { id: signupId, status: { in: ['registered', 'absent'] } },
        data: { status: 'attended', hoursCredited: hours },
      })
      if (count === 0) return
      await tx.user.update({ where: { id: signup.userId }, data: { dobroPoints: { increment: hours } } })
      await tx.pointsEntry.create({
        data: {
          userId: signup.userId, currency: 'dobro', amount: hours, reason: 'volunteer_shift',
          operationKey: `shift_signup:${signupId}:volunteer_shift`, createdById: user.id,
          comment: `Смена в пункте «${shift.point.name}», ${hours} ч`,
        },
      })
      await tx.notification.create({ data: { userId: signup.userId, type: 'points_changed' } })
    })
    return this.toAdminDto(await this.loadShift(shiftId))
  }

  // ───────────── Волонтёр ─────────────

  // Ближайшие смены с местами. Видны всем вошедшим; записаться может только волонтёр.
  async listUpcoming(user: AuthUser, q: ListShiftsQueryDto): Promise<Page<ShiftDto>> {
    const where: Prisma.ShiftWhereInput = {
      status: 'planned', endsAt: { gt: new Date() }, ...(q.pointId ? { pointId: q.pointId } : {}),
    }
    const [rows, total] = await Promise.all([
      this.prisma.shift.findMany({ where, include: shiftInclude, orderBy: { startsAt: 'asc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.shift.count({ where }),
    ])
    return { items: rows.map((s) => toShiftDto(s, user.id)), page: q.page, limit: q.limit, total }
  }

  async mine(user: AuthUser, q: PaginationQueryDto): Promise<Page<MyShiftDto>> {
    const where: Prisma.ShiftSignupWhereInput = { userId: user.id }
    const [rows, total] = await Promise.all([
      this.prisma.shiftSignup.findMany({
        where, include: { shift: { include: shiftInclude } }, orderBy: { shift: { startsAt: 'desc' } },
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.shiftSignup.count({ where }),
    ])
    const items = rows.map((r) => {
      const { mySignup: _omit, ...shift } = toShiftDto(r.shift, user.id)
      void _omit
      return { signupId: r.id, status: r.status, hoursCredited: r.hoursCredited, shift }
    })
    return { items, page: q.page, limit: q.limit, total }
  }

  async signup(shiftId: number, user: AuthUser): Promise<ShiftDto> {
    if (user.role !== 'volunteer') throw new ForbiddenException('Записаться на смену могут только волонтёры.')

    await this.prisma.$transaction(async (tx) => {
      // Блокируем строку смены: два одновременных «записаться» не займут одно последнее место
      await tx.$queryRaw`SELECT "id" FROM "Shift" WHERE "id" = ${shiftId} FOR UPDATE`
      const shift = await tx.shift.findUnique({ where: { id: shiftId }, include: { signups: true } })
      if (!shift) throw new NotFoundException('Смена не найдена.')
      if (shift.status === 'cancelled') throw new ConflictException('Смена отменена.')
      if (shift.startsAt <= new Date()) throw new ConflictException('Смена уже началась.')

      const mine = shift.signups.find((s) => s.userId === user.id)
      if (mine && mine.status !== 'cancelled') return // уже записан — повтор ничего не меняет

      const taken = shift.signups.filter((s) => (TAKING_SEAT as readonly string[]).includes(s.status)).length
      if (taken >= shift.capacity) throw new ConflictException('Свободных мест не осталось.')

      if (mine) await tx.shiftSignup.update({ where: { id: mine.id }, data: { status: 'registered' } })
      else await tx.shiftSignup.create({ data: { shiftId, userId: user.id } })
    })
    return toShiftDto(await this.loadShift(shiftId), user.id)
  }

  async cancelSignup(shiftId: number, user: AuthUser): Promise<ShiftDto> {
    const shift = await this.loadShift(shiftId)
    const mine = shift.signups.find((s) => s.userId === user.id)
    if (!mine || mine.status === 'cancelled') return toShiftDto(shift, user.id)
    if (mine.status !== 'registered') throw new ConflictException('Участие в этой смене уже отмечено — отменить запись нельзя.')
    if (shift.startsAt.getTime() - Date.now() < CANCEL_DEADLINE_HOURS * HOUR) {
      throw new ConflictException(`Отменить запись можно не позже чем за ${CANCEL_DEADLINE_HOURS} ч до начала.`)
    }
    await this.prisma.shiftSignup.update({ where: { id: mine.id }, data: { status: 'cancelled' } })
    return toShiftDto(await this.loadShift(shiftId), user.id)
  }

  // ───────────── Вспомогательное ─────────────

  private toAdminDto(s: ShiftFull): ShiftAdminDto {
    return {
      ...toShiftDto(s),
      signups: s.signups.map((x) => ({
        id: x.id, userId: x.user.id, name: x.user.name, status: x.status, hoursCredited: x.hoursCredited,
      })),
    }
  }

  private async loadShift(id: number): Promise<ShiftFull> {
    const shift = await this.prisma.shift.findUnique({ where: { id }, include: shiftInclude })
    if (!shift) throw new NotFoundException('Смена не найдена.')
    return shift
  }

  // Смена существует и пользователь — организатор её пункта (BR-ORG-01: чужую смену менять нельзя)
  private async loadForOrganizer(id: number, user: AuthUser): Promise<ShiftFull> {
    const shift = await this.loadShift(id)
    await this.access.require(shift.pointId, user, 'organizer')
    return shift
  }
}
