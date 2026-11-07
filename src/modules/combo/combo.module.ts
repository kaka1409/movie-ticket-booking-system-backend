import { Module } from '@nestjs/common';
import { AdminCombosController } from './controllers/admin-combos.controller';
import { ComboController } from './controllers/combo.controller';
import { ComboRepository } from './combo.repository';
import { ComboService } from './combo.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [ComboController, AdminCombosController],
  providers: [ComboRepository, ComboService],
})
export class ComboModule {}
