import { Module } from '@nestjs/common';
import { ComboController } from './combo.controller';
import { ComboRepository } from './combo.repository';
import { ComboService } from './combo.service';
import { CacheModule } from 'src/common/cache/cache.module';

@Module({
  imports: [CacheModule],
  controllers: [ComboController],
  providers: [ComboRepository, ComboService],
})
export class ComboModule {}
