import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatRoomType, EnrollmentRole, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCourseDto,
  CreateInvitationDto,
  CreateMaterialDto,
  JoinCourseDto,
} from './dto/courses.dto';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async listCourses(userId: string, role: string) {
    if (role === UserRole.LECTURER || role === UserRole.ADMIN) {
      const where = role === UserRole.LECTURER ? { lecturerId: userId } : {};
      const courses = await this.prisma.course.findMany({
        where,
        include: {
          lecturer: { select: { id: true, fullName: true, nimOrNip: true } },
          _count: { select: { enrollments: true, materials: true, quizzes: true } },
          invitationCodes: {
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            take: 3,
          },
        },
        orderBy: { code: 'asc' },
      });
      return courses.map((c) => ({ ...c, myRole: 'LECTURER' }));
    }

    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId },
      include: {
        course: {
          include: {
            lecturer: { select: { id: true, fullName: true, nimOrNip: true } },
            _count: { select: { enrollments: true, materials: true, quizzes: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    return enrollments.map((e) => ({
      ...e.course,
      myRole: e.role,
      joinedAt: e.joinedAt,
    }));
  }

  async getCourseDetail(courseId: string, userId: string, userRole: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        lecturer: { select: { id: true, fullName: true, email: true, nimOrNip: true } },
        materials: { orderBy: { weekNumber: 'asc' } },
        enrollments: {
          include: {
            user: {
              select: { id: true, fullName: true, email: true, nimOrNip: true, role: true },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
        invitationCodes:
          userRole === UserRole.LECTURER || userRole === UserRole.ADMIN
            ? { orderBy: { createdAt: 'desc' } }
            : false,
        attendanceSessions: {
          orderBy: { startedAt: 'desc' },
          take: 10,
        },
        quizzes: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Mata kuliah tidak ditemukan');
    }

    const myEnrollment = course.enrollments.find((e) => e.userId === userId);
    return {
      ...course,
      myRole: course.lecturerId === userId ? 'LECTURER' : myEnrollment?.role ?? null,
    };
  }

  async createCourse(lecturerId: string, dto: CreateCourseDto) {
    const existing = await this.prisma.course.findUnique({
      where: { code: dto.code.toUpperCase() },
    });
    if (existing) {
      throw new ConflictException(`Kode mata kuliah ${dto.code.toUpperCase()} sudah digunakan`);
    }

    const course = await this.prisma.course.create({
      data: {
        code: dto.code.toUpperCase(),
        title: dto.title,
        description: dto.description,
        roomName: dto.roomName ?? 'Ruang Kuliah Terpadu',
        scheduleDay: dto.scheduleDay ?? 'Senin',
        scheduleTime: dto.scheduleTime ?? '08:00 - 10:30',
        credits: dto.credits ?? 3,
        colorHex: dto.colorHex ?? '#2563EB',
        lecturerId,
      },
    });

    // Auto-create initial invitation code
    const inviteCode = this.generateShortCode();
    await this.prisma.invitationCode.create({
      data: {
        code: inviteCode,
        courseId: course.id,
        createdById: lecturerId,
        role: EnrollmentRole.STUDENT,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        maxUses: 120,
      },
    });

    // Auto-create COURSE_GROUP chat room with lecturer as participant
    await this.prisma.chatRoom.create({
      data: {
        name: `${course.code} — ${course.title}`,
        type: ChatRoomType.COURSE_GROUP,
        courseId: course.id,
        participants: {
          create: { userId: lecturerId },
        },
      },
    });

    return { ...course, initialInvitationCode: inviteCode };
  }

  async createInvitation(courseId: string, userId: string, dto: CreateInvitationDto) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Mata kuliah tidak ditemukan');
    }

    const code = this.generateShortCode();
    const expiresAt = new Date(Date.now() + (dto.expiresInHours ?? 168) * 60 * 60 * 1000);

    return this.prisma.invitationCode.create({
      data: {
        code,
        courseId,
        createdById: userId,
        role: dto.role ?? EnrollmentRole.STUDENT,
        expiresAt,
        maxUses: dto.maxUses ?? 100,
      },
    });
  }

  async joinViaCode(userId: string, dto: JoinCourseDto) {
    const normalizedCode = dto.code.trim().toUpperCase();
    const invitation = await this.prisma.invitationCode.findUnique({
      where: { code: normalizedCode },
      include: { course: true },
    });

    if (!invitation || !invitation.isActive) {
      throw new NotFoundException('Kode undangan tidak valid atau sudah dinonaktifkan');
    }

    if (invitation.expiresAt && invitation.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Kode undangan sudah kedaluwarsa');
    }

    if (invitation.maxUses !== null && invitation.usedCount >= invitation.maxUses) {
      throw new BadRequestException('Kuota kode undangan telah penuh');
    }

    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: invitation.courseId } },
    });

    if (existingEnrollment) {
      throw new ConflictException(`Anda sudah tergabung di kelas ${invitation.course.title}`);
    }

    const enrollment = await this.prisma.enrollment.create({
      data: {
        userId,
        courseId: invitation.courseId,
        role: invitation.role,
      },
      include: { course: true },
    });

    await this.prisma.invitationCode.update({
      where: { id: invitation.id },
      data: { usedCount: { increment: 1 } },
    });

    // Add user to course chat room automatically
    const courseRoom = await this.prisma.chatRoom.findFirst({
      where: { courseId: invitation.courseId, type: ChatRoomType.COURSE_GROUP },
    });
    if (courseRoom) {
      await this.prisma.chatParticipant.upsert({
        where: { roomId_userId: { roomId: courseRoom.id, userId } },
        update: {},
        create: { roomId: courseRoom.id, userId },
      });
    }

    return {
      message: `Berhasil bergabung ke ${invitation.course.title} sebagai ${invitation.role}`,
      enrollment,
    };
  }

  async addMaterial(courseId: string, userId: string, userRole: string, dto: CreateMaterialDto) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Mata kuliah tidak ditemukan');
    if (userRole === UserRole.LECTURER && course.lecturerId !== userId) {
      throw new ForbiddenException('Anda bukan dosen pengampu mata kuliah ini');
    }

    return this.prisma.courseMaterial.create({
      data: {
        courseId,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        url: dto.url,
        weekNumber: dto.weekNumber ?? 1,
      },
    });
  }

  private generateShortCode(): string {
    return crypto.randomBytes(4).toString('hex').slice(0, 7).toUpperCase();
  }
}
