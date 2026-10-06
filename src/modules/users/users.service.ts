import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { User } from 'src/generated/prisma/client';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prismaService: PrismaService) {}

  async getUserById(id: string) {
    const user = await this.prismaService.user.findUnique({
      where: { id },
    });

    if (!user) throw new NotFoundException('User not found');
    return this.mapUser(user);
  }

  async updateUserById(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.prismaService.user.findUnique({
      where: { id },
    });

    if (!user) throw new NotFoundException('User not found');

    const updatedUser = await this.prismaService.user.update({
      where: { id },
      data: {
        ...(updateUserDto.fullname !== undefined && {
          fullname: updateUserDto.fullname,
        }),
        ...(updateUserDto.phone !== undefined && {
          phone: updateUserDto.phone,
        }),
        ...(updateUserDto.dob !== undefined && { dob: updateUserDto.dob }),
      },
    });

    return this.mapUser(updatedUser);
  }

  private mapUser(user: User) {
    return {
      id: user.id,
      name: user.fullname,
      email: user.email,
      phone: user.phone,
      dob: user.dob,
      avatarUrl: user.avatarUrl,
      role: user.role,
    };
  }
}
