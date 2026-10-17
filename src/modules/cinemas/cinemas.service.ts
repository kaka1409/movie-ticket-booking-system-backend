import { Injectable, NotFoundException } from '@nestjs/common';
import { CinemasRepository } from './cinemas.repository';
import { CinemaWithRoomsResponseSchema } from './schemas/cinema.response.schema';

@Injectable()
export class CinemasService {
  constructor(private readonly cinemasRepository: CinemasRepository) {}

  async getAllCinemas() {
    const cinemas = await this.cinemasRepository.getAllCinemasWithRooms();
    return CinemaWithRoomsResponseSchema.array().parse(cinemas);
  }

  async getCinemaById(id: string) {
    const cinema = await this.cinemasRepository.getCinemaById(id);
    if (!cinema) {
      throw new NotFoundException(`Cinema with id ${id} not found`);
    }

    return CinemaWithRoomsResponseSchema.parse(cinema);
  }
}
