import { Injectable, NotFoundException } from '@nestjs/common';
import { CinemasRepository } from './cinemas.repository';

@Injectable()
export class CinemasService {
  constructor(private readonly cinemasRepository: CinemasRepository) {}

  async getAllCinemas() {
    const cinemas = await this.cinemasRepository.getCinemas();
    return cinemas.map((cinema) => ({
      id: cinema.id,
      name: cinema.name,
      address: cinema.address,
      badge: cinema.badge ?? '',
      roomCount: cinema.rooms.length,
      rooms: cinema.rooms,
    }));
  }

  async getCinemaById(id: string) {
    const cinema = await this.cinemasRepository.getCinemaById(id);
    if (!cinema) {
      throw new NotFoundException(`Cinema with id ${id} not found`);
    }

    return {
      id: cinema.id,
      name: cinema.name,
      address: cinema.address,
      badge: cinema.badge ?? '',
      roomCount: cinema.rooms.length,
      rooms: cinema.rooms,
    };
  }
}
