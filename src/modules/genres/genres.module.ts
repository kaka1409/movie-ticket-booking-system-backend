import { Module } from '@nestjs/common';
import { AdminGenresController } from './controllers/admin-genres.controller';
import { GenresController } from './controllers/genres.controller';
import { GenresService } from './genres.service';
import { GenresRepository } from './genres.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [GenresController, AdminGenresController],
  providers: [GenresService, GenresRepository],
  exports: [GenresService],
})
export class GenresModule {}
