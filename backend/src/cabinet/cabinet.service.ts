import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Point, PointOpType, Prisma } from '@prisma/client'
import { AuthUser } from '../auth/auth.types'
import { invalid } from '../common/errors'
import { Page } from '../common/pagination.dto'
import { PointAccessService } from '../points/point-access.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  AddStaffDto, IntakeDto, IssueDto, ListInventoryQueryDto, ListOperationsQueryDto, ReportQueryDto, StockLineDto, WriteoffDto,
} from './dto/cabinet.dto'
import { InventoryItemDto, MyPointDto, OperationDto, ReportDto, StaffDto } from './cabinet.responses'

// Сколько обычных баллов получает человек за одну сданную вещь (FR-PTS-03: «1 балл за 1 вещь»).
// Правило едино для всех пунктов: организатор не может менять его на месте (BR-PTS-02).
export const POINTS_PER_ITEM = 1

const opInclude = {
  performedBy: { select: { id: true, name: true } },
  counterpart: { select: { id: true, name: true } },
  lines: { include: { inventoryItem: { select: { title: true, category: { select: { name: true } } } } } },
} satisfies Prisma.PointOperationInclude

type OperationFull = Prisma.PointOperationGetPayload<{ include: typeof opInclude }>

const toOperationDto = (op: OperationFull): OperationDto => ({
  id: op.id,
  type: op.type,
  createdAt: op.createdAt.toISOString(),
  performedBy: op.performedBy,
  counterpart: op.counterpart,
  comment: op.comment,
  pointsDelta: op.pointsDelta,
  lines: op.lines.map((l) => ({
    inventoryItemId: l.inventoryItemId,
    title: l.inventoryItem.title,
    category: l.inventoryItem.category.name,
    quantity: l.quantity,
  })),
})

@Injectable()
export class CabinetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: PointAccessService,
  ) {}

  // ───────────── Мои пункты ─────────────

  async myPoints(user: AuthUser): Promise<MyPointDto[]> {
    const select = {
      id: true, name: true, address: true, kind: true, status: true, isTest: true,
      canAccept: true, canGive: true, pointsEnabled: true, issueCostPoints: true,
    } satisfies Prisma.PointSelect

    if (user.role === 'admin') {
      const all = await this.prisma.point.findMany({ select, orderBy: { name: 'asc' } })
      return all.map((p) => ({ ...p, staffRole: 'admin' as const }))
    }
    const rows = await this.prisma.pointStaff.findMany({
      where: { userId: user.id },
      include: { point: { select } },
      orderBy: { point: { name: 'asc' } },
    })
    return rows.map((r) => ({ ...r.point, staffRole: r.role }))
  }

  // ───────────── Склад ─────────────

  async inventory(pointId: number, user: AuthUser, q: ListInventoryQueryDto): Promise<Page<InventoryItemDto>> {
    await this.access.require(pointId, user, 'staff')
    const where: Prisma.InventoryItemWhereInput = { pointId, ...(q.includeEmpty ? {} : { quantity: { gt: 0 } }) }
    const [rows, total] = await Promise.all([
      this.prisma.inventoryItem.findMany({
        where,
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.inventoryItem.count({ where }),
    ])
    return {
      items: rows.map((i) => ({
        id: i.id, title: i.title, category: i.category, condition: i.condition,
        quantity: i.quantity, initialQuantity: i.initialQuantity, weightKg: i.weightKg,
        receivedAt: i.createdAt.toISOString(),
      })),
      page: q.page, limit: q.limit, total,
    }
  }

  // ───────────── Приём (UC-POINT-01) ─────────────

  async intake(pointId: number, user: AuthUser, dto: IntakeDto): Promise<OperationDto> {
    const { point } = await this.access.require(pointId, user, 'staff')
    this.assertWorking(point)
    if (!point.canAccept) throw new ConflictException('Этот пункт не принимает вещи.')

    const repeated = await this.findRepeated(dto.requestId, pointId, 'intake')
    if (repeated) return repeated

    await this.assertCategoriesAccepted(point, dto.lines.map((l) => l.categoryId))
    const donor = dto.donorEmail ? await this.findUserByEmail(dto.donorEmail, 'donorEmail') : null
    if (donor && donor.id === user.id) {
      throw invalid('Нельзя начислять баллы самому себе.', 'donorEmail')
    }

    const totalItems = dto.lines.reduce((sum, l) => sum + l.quantity, 0)
    // Баллы только если пункт в балльной программе и известно, кому их начислить
    const points = point.pointsEnabled && donor ? totalItems * POINTS_PER_ITEM : 0

    try {
      const op = await this.prisma.$transaction(async (tx) => {
        const created = await tx.pointOperation.create({
          data: {
            pointId, type: 'intake', performedById: user.id, counterpartId: donor?.id ?? null,
            requestId: dto.requestId, comment: dto.comment || null, pointsDelta: points,
          },
        })
        for (const line of dto.lines) {
          const item = await tx.inventoryItem.create({
            data: {
              pointId, categoryId: line.categoryId, title: line.title, condition: line.condition,
              initialQuantity: line.quantity, quantity: line.quantity, weightKg: line.weightKg ?? null,
              intakeOperationId: created.id,
            },
          })
          await tx.pointOperationLine.create({ data: { operationId: created.id, inventoryItemId: item.id, quantity: line.quantity } })
        }
        if (donor && points > 0) {
          await tx.user.update({ where: { id: donor.id }, data: { points: { increment: points } } })
          await tx.pointsEntry.create({
            data: {
              userId: donor.id, amount: points, reason: 'drop_off', operationKey: `op:${created.id}:drop_off`,
              createdById: user.id, pointOperationId: created.id, comment: `Сдача в пункт «${point.name}»`,
            },
          })
          await tx.notification.create({ data: { userId: donor.id, type: 'points_changed' } })
        }
        return created
      })
      return this.loadOperation(op.id)
    } catch (e) {
      return this.handleDuplicate(e, dto.requestId, pointId, 'intake')
    }
  }

  // ───────────── Выдача (FR-PTS-04, FR-PTS-05) ─────────────

  async issue(pointId: number, user: AuthUser, dto: IssueDto): Promise<OperationDto> {
    const { point } = await this.access.require(pointId, user, 'staff')
    this.assertWorking(point)
    if (!point.canGive) throw new ConflictException('Этот пункт не выдаёт вещи.')

    const repeated = await this.findRepeated(dto.requestId, pointId, 'issue')
    if (repeated) return repeated

    const lines = this.mergeLines(dto.lines)
    const totalItems = lines.reduce((sum, l) => sum + l.quantity, 0)
    const cost = point.pointsEnabled ? totalItems * point.issueCostPoints : 0

    const recipient = dto.recipientEmail ? await this.findUserByEmail(dto.recipientEmail, 'recipientEmail') : null
    if (cost > 0 && !recipient) {
      throw invalid(`Выдача идёт за баллы (${cost}): укажите почту получателя.`, 'recipientEmail')
    }
    if (recipient && recipient.id === user.id) throw invalid('Нельзя выдавать вещи самому себе.', 'recipientEmail')

    try {
      const op = await this.prisma.$transaction(async (tx) => {
        const created = await tx.pointOperation.create({
          data: {
            pointId, type: 'issue', performedById: user.id, counterpartId: recipient?.id ?? null,
            requestId: dto.requestId, comment: dto.comment || null, pointsDelta: recipient ? -cost : 0,
          },
        })
        await this.takeFromStock(tx, pointId, created.id, lines)
        if (recipient && cost > 0) {
          // Условное списание: баланс не может стать отрицательным, при нехватке вся операция откатывается
          const { count } = await tx.user.updateMany({
            where: { id: recipient.id, points: { gte: cost } },
            data: { points: { decrement: cost } },
          })
          if (count === 0) throw new ConflictException(`Недостаточно баллов: для выдачи нужно ${cost}.`)
          await tx.pointsEntry.create({
            data: {
              userId: recipient.id, amount: -cost, reason: 'pickup', operationKey: `op:${created.id}:pickup`,
              createdById: user.id, pointOperationId: created.id, comment: `Получение в пункте «${point.name}»`,
            },
          })
          await tx.notification.create({ data: { userId: recipient.id, type: 'points_changed' } })
        }
        return created
      })
      return this.loadOperation(op.id)
    } catch (e) {
      return this.handleDuplicate(e, dto.requestId, pointId, 'issue')
    }
  }

  // ───────────── Списание (только организатор) ─────────────

  async writeoff(pointId: number, user: AuthUser, dto: WriteoffDto): Promise<OperationDto> {
    await this.access.require(pointId, user, 'organizer')

    const repeated = await this.findRepeated(dto.requestId, pointId, 'writeoff')
    if (repeated) return repeated

    const lines = this.mergeLines(dto.lines)
    try {
      const op = await this.prisma.$transaction(async (tx) => {
        const created = await tx.pointOperation.create({
          data: { pointId, type: 'writeoff', performedById: user.id, requestId: dto.requestId, comment: dto.reason },
        })
        await this.takeFromStock(tx, pointId, created.id, lines)
        return created
      })
      return this.loadOperation(op.id)
    } catch (e) {
      return this.handleDuplicate(e, dto.requestId, pointId, 'writeoff')
    }
  }

  // ───────────── История и отчёт (FR-ORG-05, FR-ORG-09) ─────────────

  async operations(pointId: number, user: AuthUser, q: ListOperationsQueryDto): Promise<Page<OperationDto>> {
    await this.access.require(pointId, user, 'staff')
    const where: Prisma.PointOperationWhereInput = { pointId, ...(q.type ? { type: q.type } : {}) }
    const [rows, total] = await Promise.all([
      this.prisma.pointOperation.findMany({
        where, include: opInclude, orderBy: { id: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.pointOperation.count({ where }),
    ])
    return { items: rows.map(toOperationDto), page: q.page, limit: q.limit, total }
  }

  async report(pointId: number, user: AuthUser, q: ReportQueryDto): Promise<ReportDto> {
    await this.access.require(pointId, user, 'organizer')

    const to = q.to ? new Date(q.to) : new Date()
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000)
    if (from > to) throw invalid('Начало периода позже конца.', 'from')
    // Если конец периода задан датой без времени, включаем этот день целиком
    const toExclusive = q.to && !q.to.includes('T') ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : to

    const [ops, lines, stock] = await Promise.all([
      this.prisma.pointOperation.findMany({
        where: { pointId, createdAt: { gte: from, lt: toExclusive } },
        select: { type: true, pointsDelta: true },
      }),
      this.prisma.pointOperationLine.findMany({
        where: { operation: { pointId, createdAt: { gte: from, lt: toExclusive } } },
        select: { quantity: true, operation: { select: { type: true } }, inventoryItem: { select: { category: { select: { name: true } } } } },
      }),
      this.prisma.inventoryItem.aggregate({ where: { pointId }, _sum: { quantity: true } }),
    ])

    const total = { intake: 0, issue: 0, writeoff: 0 }
    const byCategory = new Map<string, { category: string; intake: number; issue: number; writeoff: number }>()
    for (const l of lines) {
      const name = l.inventoryItem.category.name
      const row = byCategory.get(name) ?? { category: name, intake: 0, issue: 0, writeoff: 0 }
      row[l.operation.type] += l.quantity
      total[l.operation.type] += l.quantity
      byCategory.set(name, row)
    }

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      intakeItems: total.intake,
      issueItems: total.issue,
      writeoffItems: total.writeoff,
      operations: ops.length,
      pointsAwarded: ops.filter((o) => o.type === 'intake').reduce((s, o) => s + o.pointsDelta, 0),
      pointsSpent: -ops.filter((o) => o.type === 'issue').reduce((s, o) => s + o.pointsDelta, 0),
      stockNow: stock._sum.quantity ?? 0,
      byCategory: [...byCategory.values()].sort((a, b) => b.intake - a.intake),
    }
  }

  // ───────────── Команда пункта ─────────────

  async staff(pointId: number, user: AuthUser): Promise<StaffDto[]> {
    await this.access.require(pointId, user, 'organizer')
    const rows = await this.prisma.pointStaff.findMany({
      where: { pointId }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { id: 'asc' },
    })
    return rows.map((r) => ({ userId: r.user.id, name: r.user.name, email: r.user.email, role: r.role }))
  }

  // Организатор допускает волонтёров; назначать организаторов может только администратор
  async addStaff(pointId: number, user: AuthUser, dto: AddStaffDto): Promise<StaffDto[]> {
    await this.access.require(pointId, user, 'organizer')
    const role = dto.role ?? 'volunteer'
    if (role === 'organizer' && user.role !== 'admin') {
      throw new ForbiddenException('Назначать организаторов может только администратор.')
    }
    const target = await this.findUserByEmail(dto.email, 'email')
    if (target.role === 'admin' || target.role === 'user') {
      throw invalid('Добавить можно только пользователя с ролью волонтёра или организатора.', 'email')
    }
    try {
      await this.prisma.pointStaff.create({ data: { pointId, userId: target.id, role } })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Этот человек уже работает в пункте.')
      }
      throw e
    }
    return this.staff(pointId, user)
  }

  async removeStaff(pointId: number, user: AuthUser, userId: number): Promise<StaffDto[]> {
    await this.access.require(pointId, user, 'organizer')
    const target = await this.prisma.pointStaff.findUnique({ where: { pointId_userId: { pointId, userId } } })
    if (!target) throw new NotFoundException('Сотрудник не найден.')
    if (target.role === 'organizer' && user.role !== 'admin') {
      throw new ForbiddenException('Убрать организатора может только администратор.')
    }
    await this.prisma.pointStaff.delete({ where: { id: target.id } })
    return this.staff(pointId, user)
  }

  // ───────────── Вспомогательное ─────────────

  // Принимать и выдавать можно только в работающем пункте
  private assertWorking(point: Point) {
    if (point.status !== 'open' && point.status !== 'needs_review') {
      throw new ConflictException('Пункт сейчас не работает: операции недоступны.')
    }
  }

  private async assertCategoriesAccepted(point: Point, categoryIds: number[]) {
    const unique = [...new Set(categoryIds)]
    const categories = await this.prisma.category.findMany({
      where: { id: { in: unique }, isActive: true }, select: { id: true, name: true },
    })
    if (categories.length !== unique.length) throw invalid('Выбрана неизвестная категория.', 'categoryId')
    if (point.acceptsAllCategories) return
    const accepted = await this.prisma.point.findUnique({ where: { id: point.id }, select: { categories: { select: { id: true } } } })
    const ok = new Set(accepted?.categories.map((c) => c.id))
    const bad = categories.find((c) => !ok.has(c.id))
    if (bad) throw invalid(`Пункт не принимает категорию «${bad.name}».`, 'categoryId')
  }

  private async findUserByEmail(email: string, field: string) {
    const found = await this.prisma.user.findUnique({ where: { email }, select: { id: true, role: true, name: true } })
    if (!found) throw invalid('Пользователь с такой почтой не найден.', field)
    return found
  }

  // Одна и та же вещь в двух строках — это одна строка с суммой
  private mergeLines(lines: StockLineDto[]): StockLineDto[] {
    const merged = new Map<number, number>()
    for (const l of lines) merged.set(l.inventoryItemId, (merged.get(l.inventoryItemId) ?? 0) + l.quantity)
    return [...merged].map(([inventoryItemId, quantity]) => ({ inventoryItemId, quantity }))
  }

  // Атомарно забирает вещи со склада пункта и пишет строки операции. Нехватка остатка откатывает всё.
  private async takeFromStock(tx: Prisma.TransactionClient, pointId: number, operationId: number, lines: StockLineDto[]) {
    for (const line of lines) {
      const { count } = await tx.inventoryItem.updateMany({
        where: { id: line.inventoryItemId, pointId, quantity: { gte: line.quantity } },
        data: { quantity: { decrement: line.quantity } },
      })
      if (count === 0) {
        throw new ConflictException('Вещей уже нет в нужном количестве или позиция не из этого пункта. Обновите список.')
      }
      await tx.pointOperationLine.create({ data: { operationId, inventoryItemId: line.inventoryItemId, quantity: line.quantity } })
    }
  }

  private async loadOperation(id: number): Promise<OperationDto> {
    const op = await this.prisma.pointOperation.findUniqueOrThrow({ where: { id }, include: opInclude })
    return toOperationDto(op)
  }

  // Операция с таким requestId уже есть — возвращаем её, а не создаём вторую
  private async findRepeated(requestId: string, pointId: number, type: PointOpType): Promise<OperationDto | null> {
    const existing = await this.prisma.pointOperation.findUnique({ where: { requestId }, include: opInclude })
    if (!existing) return null
    if (existing.pointId !== pointId || existing.type !== type) {
      throw new ConflictException('Этот идентификатор операции уже использован.')
    }
    return toOperationDto(existing)
  }

  // Две одинаковые отправки пришли одновременно: вторая упёрлась в уникальный индекс requestId
  private async handleDuplicate(e: unknown, requestId: string, pointId: number, type: PointOpType): Promise<OperationDto> {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const repeated = await this.findRepeated(requestId, pointId, type)
      if (repeated) return repeated
    }
    throw e
  }
}
