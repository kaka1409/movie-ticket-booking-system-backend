import { Module } from '@nestjs/common';
import { CastMembersController } from './controllers/cast-members.controller';
import { MovieCastController } from './controllers/movie-cast.controller';
import { CastService } from './cast.service';
import { CastRepository } from './cast.repository';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [CastMembersController, MovieCastController],
  providers: [CastService, CastRepository],
  exports: [CastService],
})
export class CastModule {}
