import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ComboRepository {
  constructor(private readonly prisma: PrismaService) {}

  getCombos() {
    return this.prisma.combo.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }
}
