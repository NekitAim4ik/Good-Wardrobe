import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Point, StaffRole } from '@prisma/client'
import { AuthUser } from '../auth/auth.types'
import { PrismaService } from '../prisma/prisma.service'

export type PointAccessLevel = 'staff' | 'organizer'

// Кто может что в пункте (BR-ORG-01, раздел 2 ТЗ): сотрудник — только назначенный пункт,
// администратор — любой. Проверка всегда на сервере (NFR-SEC-03).
@Injectable()
export class PointAccessService {
  constructor(private readonly prisma: PrismaService) {}

  // level 'staff' — организатор или назначенный волонтёр; 'organizer' — только организатор (и админ)
  async require(pointId: number, user: AuthUser, level: PointAccessLevel): Promise<{ point: Point; role: StaffRole | 'admin' }> {
    const point = await this.prisma.point.findUnique({ where: { id: pointId } })
    if (!point) throw new NotFoundException('Пункт не найден.')
    if (user.role === 'admin') return { point, role: 'admin' }

    const staff = await this.prisma.pointStaff.findUnique({ where: { pointId_userId: { pointId, userId: user.id } } })
    if (!staff || (level === 'organizer' && staff.role !== 'organizer')) {
      throw new ForbiddenException('У вас нет доступа к этому действию в пункте.')
    }
    return { point, role: staff.role }
  }
}
