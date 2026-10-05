import { Module } from '@nestjs/common';
import { CinemasController } from './cinemas.controller';
import { CinemasRepository } from './cinemas.repository';
import { CinemasService } from './cinemas.service';

@Module({
  controllers: [CinemasController],
  providers: [CinemasService, CinemasRepository],
  exports: [CinemasService, CinemasRepository],
})
export class CinemasModule {}
