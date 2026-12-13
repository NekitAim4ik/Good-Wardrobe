import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { AuthUser } from '../auth/auth.types'
import { PrismaService } from '../prisma/prisma.service'
import { CreateReportDto } from './dto/create-report.dto'

export interface ReportCreatedDto {
  id: number
  created: boolean // false — ваша жалоба на это объявление уже на рассмотрении, вернули её
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // Жалоба на объявление (FR-LIST-07). Решение и основание модератор фиксирует позже (BR-MOD-01),
  // поэтому здесь только создаём запись со статусом open.
  async createForItem(itemId: number, user: AuthUser, dto: CreateReportDto): Promise<ReportCreatedDto> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, deletedAt: null },
      select: { id: true, ownerId: true, status: true },
    })
    // Скрытые и отклонённые объявления для других людей «не существуют»
    if (!item || ((item.status === 'hidden' || item.status === 'rejected') && item.ownerId !== user.id)) {
      throw new NotFoundException('Объявление не найдено.')
    }
    if (item.ownerId === user.id) {
      throw new BadRequestException('Нельзя пожаловаться на своё объявление.')
    }

    // dealId — жалоба из чата: сделка должна быть по этой вещи, и пользователь — её участник
    if (dto.dealId !== undefined) {
      const deal = await this.prisma.deal.findFirst({
        where: { id: dto.dealId, itemId, OR: [{ giverId: user.id }, { receiverId: user.id }] },
        select: { id: true },
      })
      if (!deal) throw new BadRequestException({ statusCode: 400, message: 'Сделка не найдена.', field: 'dealId' })
    }

    // Одна открытая жалоба от человека на объявление: повторное нажатие не плодит дубли
    const existing = await this.prisma.report.findFirst({
      where: { itemId, reporterId: user.id, status: 'open' },
      select: { id: true },
    })
    if (existing) return { id: existing.id, created: false }

    const report = await this.prisma.report.create({
      data: {
        itemId,
        reporterId: user.id,
        reason: dto.reason,
        comment: dto.comment || null,
        dealId: dto.dealId,
      },
      select: { id: true },
    })
    return { id: report.id, created: true }
  }
}

