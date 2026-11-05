import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UsersRepository } from './users.repository';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { MediaModule } from 'src/integrations/media/media.module';

@Module({
  imports: [AdminReadAuthModule, MediaModule],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
})
export class UsersModule {}
