import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        fullName: dto.fullName,
        role: dto.role ?? UserRole.STUDENT,
        nimOrNip: dto.nimOrNip,
        department: dto.department ?? 'Teknik Informatika',
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        nimOrNip: true,
        department: true,
        xp: true,
        level: true,
        streakDays: true,
      },
    });

    const accessToken = this.signToken(user.id, user.email, user.role);
    return { accessToken, user };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email atau kata sandi salah');
    }

    const accessToken = this.signToken(user.id, user.email, user.role);
    const { passwordHash: _removed, ...safeUser } = user;
    return { accessToken, user: safeUser };
  }

  async getMe(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        nimOrNip: true,
        department: true,
        avatarUrl: true,
        xp: true,
        level: true,
        streakDays: true,
        createdAt: true,
      },
    });
  }

  private signToken(userId: string, email: string, role: string) {
    return this.jwtService.sign({ sub: userId, email, role });
  }
}
