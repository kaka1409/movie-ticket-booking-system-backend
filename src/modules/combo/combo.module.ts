import { Module } from '@nestjs/common';
import { ComboController } from './combo.controller';
import { ComboRepository } from './combo.repository';
import { ComboService } from './combo.service';
import { CacheModule } from 'src/common/cache/cache.module';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';

@Module({
  imports: [CacheModule, AdminReadAuthModule],
  controllers: [ComboController],
  providers: [ComboRepository, ComboService],
})
export class ComboModule {}
