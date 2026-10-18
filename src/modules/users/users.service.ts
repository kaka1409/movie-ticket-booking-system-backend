import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseSchema } from './schemas/user.response.schema';
import { RecipientResponseSchema } from './schemas/recipient.response.schema';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getUserById(id: string) {
    const user = await this.usersRepository.findById(id);

    if (!user) throw new NotFoundException('User not found');
    return UserResponseSchema.parse(user);
  }

  /**
   * Exact-email transfer-recipient lookup. Owner-or-404: an unregistered email
   * and the requester's own email both answer 404 so the endpoint never leaks
   * account existence or enables self-transfer.
   */
  async findRecipientByEmail(email: string, requesterId: string) {
    const recipient = await this.usersRepository.findRecipientByEmail(email);

    if (!recipient || recipient.id === requesterId) {
      throw new NotFoundException('Recipient not found');
    }
    return RecipientResponseSchema.parse(recipient);
  }

  async updateUserById(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.usersRepository.findById(id);

    if (!user) throw new NotFoundException('User not found');

    const updatedUser = await this.usersRepository.update(id, {
      ...(updateUserDto.fullname !== undefined && {
        fullname: updateUserDto.fullname,
      }),
      ...(updateUserDto.phone !== undefined && {
        phone: updateUserDto.phone,
      }),
      ...(updateUserDto.dob !== undefined && { dob: updateUserDto.dob }),
    });

    return UserResponseSchema.parse(updatedUser);
  }
}
