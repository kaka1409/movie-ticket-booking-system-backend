import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseSchema } from './schemas/user.response.schema';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getUserById(id: string) {
    const user = await this.usersRepository.findById(id);

    if (!user) throw new NotFoundException('User not found');
    return UserResponseSchema.parse(user);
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
