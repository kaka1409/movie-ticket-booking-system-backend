import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseSchema } from './dto/user.response.schema';

@Injectable()
export class UsersService {
  constructor(private readonly prismaService: PrismaService) {}

  async getUserById(id: string) {
    const user = await this.prismaService.user.findUnique({
      where: { id },
    });

    if (!user) throw new NotFoundException('User not found');
    return UserResponseSchema.parse(user);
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

    return UserResponseSchema.parse(updatedUser);
  }
}
