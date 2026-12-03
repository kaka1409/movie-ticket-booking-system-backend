import { Module } from '@nestjs/common';
import { AdminUsersController } from './controllers/admin-users.controller';
import { UsersController } from './controllers/users.controller';
import { UsersService } from './users.service';
import { UsersRepository } from './users.repository';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { MediaModule } from 'src/integrations/media/media.module';
import { AuthModule } from 'src/modules/auth/auth.module';

@Module({
  imports: [AdminReadAuthModule, MediaModule, AuthModule],
  controllers: [UsersController, AdminUsersController],
  providers: [UsersService, UsersRepository],
})
export class UsersModule {}
