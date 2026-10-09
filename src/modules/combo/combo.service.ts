import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ComboService {
  constructor(private readonly prisma: PrismaService) {}

  /** All combos (snake-order per FE ComboItem). Prices as plain numbers. */
  getAllCombos() {
    return this.prisma.combo
      .findMany({ orderBy: { createdAt: 'asc' } })
      .then((combos) =>
        combos.map((combo) => ({
          id: combo.id,
          name: combo.name,
          description: combo.description,
          price: Number(combo.price),
          image: combo.image,
          tag: combo.tag,
        })),
      );
  }
}
