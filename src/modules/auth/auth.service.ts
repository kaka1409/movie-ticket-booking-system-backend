import {
  Injectable, ConflictException, UnauthorizedException
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcrypt'
import { PrismaService } from 'src/database/prisma/prisma.service'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    // Check if email already existed or not
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingEmail) throw new ConflictException('Email already exists');

    // Hashing password for security
    const passwordHash = await bcrypt.hash(dto.password, 10);

    await this.prisma.user.create({
      data: {
        fullname: dto.fullname,
        email: dto.email,
        passwordHash: passwordHash,
      },
    });

    return { message: 'User registered successfully' };
  }

  async login(dto: LoginDto) {
    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) throw new UnauthorizedException('Invalid email or password');

    // Password Hash comparison
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isValid) throw new UnauthorizedException('Invalid email or password');

    const payload = {
      sub: user.id,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.mapUser(user),
    };
  }

  async logout() {
    // TODO
  }

  async refreshToken(refreshToken: string) {
    // TODO
  }

  private mapUser(user: any) {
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
