import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ComboRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Public snack step: active combos only. */
  getActiveCombos() {
    return this.prisma.combo.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  getCombos() {
    return this.prisma.combo.findMany({
      orderBy: { createdAt: 'asc' },
      include: { _count: { select: { bookings: true } } },
    });
  }

  getById(id: string) {
    return this.prisma.combo.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });
  }

  getBookingComboCount(comboId: string) {
    return this.prisma.bookingCombo.count({ where: { comboId } });
  }

  createCombo(data: Prisma.ComboCreateInput) {
    return this.prisma.combo.create({ data });
  }

  updateComboById(id: string, data: Prisma.ComboUpdateInput) {
    return this.prisma.combo.update({ where: { id }, data });
  }

  deleteComboById(id: string) {
    return this.prisma.combo.delete({ where: { id } });
  }
}
