import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class MovieFormatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  getActiveFormats() {
    return this.prisma.format.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }

  getFormats() {
    return this.prisma.format.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { showtimes: true } } },
    });
  }

  getById(id: string) {
    return this.prisma.format.findUnique({ where: { id } });
  }

  getByName(name: string) {
    return this.prisma.format.findUnique({ where: { name } });
  }

  getShowtimeCount(formatId: string) {
    return this.prisma.showtime.count({ where: { formatId } });
  }

  createFormat(data: Prisma.FormatCreateInput) {
    return this.prisma.format.create({ data });
  }

  updateFormatById(id: string, data: Prisma.FormatUpdateInput) {
    return this.prisma.format.update({ where: { id }, data });
  }

  /** FK `showtime.format_id` is Restrict — the count decides delete vs 409. */
  deleteFormatById(id: string) {
    return this.prisma.format.delete({ where: { id } });
  }
}
