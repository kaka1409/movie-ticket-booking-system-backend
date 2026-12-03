import { Module } from '@nestjs/common';
import { AdminReadAuthModule } from 'src/common/guards/admin-read-auth.module';
import { ContactController } from './contact.controller';
import { AdminContactMessagesController } from './controllers/admin-contact-messages.controller';
import { ContactRepository } from './contact.repository';
import { ContactService } from './contact.service';

@Module({
  imports: [AdminReadAuthModule],
  controllers: [ContactController, AdminContactMessagesController],
  providers: [ContactService, ContactRepository],
})
export class ContactModule {}
