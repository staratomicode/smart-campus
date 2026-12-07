import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceSessionStatus, AttendanceStatus, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { calculateDistanceMeters } from '../../common/utils/geo.util';
import { generateDynamicQrToken, verifyDynamicQrToken } from '../../common/utils/qr-token.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../auth/decorators/current-user.decorator';
import { GamificationService } from '../gamification/gamification.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CheckInDto, CreateAttendanceSessionDto } from './dto/attendance.dto';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamification: GamificationService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async createSession(lecturerId: string, dto: CreateAttendanceSessionDto, role?: string) {
    const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
    if (!course) {
      throw new NotFoundException('Mata kuliah tidak ditemukan');
    }
    if (role && role !== UserRole.ADMIN && course.lecturerId !== lecturerId) {
      throw new ForbiddenException(
        'Hanya dosen pengampu mata kuliah ini yang dapat membuka sesi absensi',
      );
    }

    const secretSeed = crypto.randomBytes(24).toString('hex');
    const session = await this.prisma.attendanceSession.create({
      data: {
        courseId: dto.courseId,
        lecturerId,
        title: dto.title,
        roomName: dto.roomName ?? course.roomName,
        latitude: dto.latitude,
        longitude: dto.longitude,
        radiusMeters: dto.radiusMeters ?? 50,
        rotationSeconds: dto.rotationSeconds ?? 15,
        secretSeed,
        requireFaceVerify: dto.requireFaceVerify ?? false,
        status: AttendanceSessionStatus.ACTIVE,
        endsAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true } },
      },
    });

    const qr = generateDynamicQrToken(session.id, session.secretSeed, session.rotationSeconds);
    return { ...session, qr };
  }

  async getActiveSessions(userId: string, role: string) {
    const whereClause =
      role === UserRole.LECTURER || role === UserRole.ADMIN
        ? { status: AttendanceSessionStatus.ACTIVE }
        : {
            status: AttendanceSessionStatus.ACTIVE,
            course: { enrollments: { some: { userId } } },
          };

    const sessions = await this.prisma.attendanceSession.findMany({
      where: whereClause,
      include: {
        course: { select: { id: true, code: true, title: true, colorHex: true, roomName: true } },
        lecturer: { select: { id: true, fullName: true } },
        records: { where: { userId }, select: { id: true, status: true, checkedInAt: true } },
        _count: { select: { records: true } },
      },
      orderBy: { startedAt: 'desc' },
    });

    return sessions.map((s) => ({
      ...s,
      alreadyCheckedIn: s.records.length > 0,
      myRecord: s.records[0] ?? null,
    }));
  }

  async getDynamicQr(sessionId: string, user?: AuthUser) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: { course: { select: { code: true, title: true, lecturerId: true } } },
    });

    if (!session) {
      throw new NotFoundException('Sesi absensi tidak ditemukan');
    }
    if (
      user &&
      user.role !== UserRole.ADMIN &&
      session.lecturerId !== user.id &&
      session.course.lecturerId !== user.id
    ) {
      throw new ForbiddenException('Hanya dosen pengampu yang dapat mengakses token QR sesi ini');
    }
    if (session.status !== AttendanceSessionStatus.ACTIVE) {
      throw new BadRequestException('Sesi absensi sudah ditutup');
    }

    const qr = generateDynamicQrToken(session.id, session.secretSeed, session.rotationSeconds);
    return {
      sessionId: session.id,
      course: session.course,
      rotationSeconds: session.rotationSeconds,
      radiusMeters: session.radiusMeters,
      requireFaceVerify: session.requireFaceVerify,
      ...qr,
    };
  }

  async checkIn(userId: string, dto: CheckInDto) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: dto.sessionId },
      include: { course: true },
    });

    if (!session) {
      throw new NotFoundException('Sesi absensi tidak ditemukan');
    }
    if (session.status !== AttendanceSessionStatus.ACTIVE) {
      throw new BadRequestException('Sesi absensi sudah berakhir');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: session.courseId } },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda tidak terdaftar pada mata kuliah ini');
    }

    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { sessionId_userId: { sessionId: session.id, userId } },
    });
    if (existing) {
      throw new ConflictException('Anda sudah melakukan absensi pada sesi ini');
    }

    // 1. Validate rotating HMAC QR token
    const isTokenValid = verifyDynamicQrToken(
      session.id,
      session.secretSeed,
      dto.qrToken,
      session.rotationSeconds,
    );
    if (!isTokenValid) {
      throw new BadRequestException(
        'QR Code tidak valid atau sudah kedaluwarsa. Silakan scan ulang QR terbaru di layar dosen.',
      );
    }

    // 2. Validate GPS Geofencing radius
    const distanceMeters = calculateDistanceMeters(
      session.latitude,
      session.longitude,
      dto.latitude,
      dto.longitude,
    );
    if (distanceMeters > session.radiusMeters) {
      throw new BadRequestException(
        `Lokasi Anda (${Math.round(distanceMeters)}m) di luar radius kelas (${session.radiusMeters}m).`,
      );
    }

    // 3. Optional Biometric / Face Liveness Check
    if (session.requireFaceVerify && !dto.faceVerified) {
      throw new BadRequestException(
        'Sesi ini mewajibkan verifikasi wajah (liveness detection) sebelum check-in.',
      );
    }

    const minutesSinceStart = (Date.now() - session.startedAt.getTime()) / 60000;
    const status = minutesSinceStart > 25 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
    const xpAwarded = status === AttendanceStatus.PRESENT ? 50 : 30;

    const record = await this.prisma.attendanceRecord.create({
      data: {
        sessionId: session.id,
        userId,
        status,
        latitude: dto.latitude,
        longitude: dto.longitude,
        distanceMeters,
        faceVerified: Boolean(dto.faceVerified),
        xpAwarded,
      },
      include: {
        user: {
          select: { id: true, fullName: true, nimOrNip: true, avatarUrl: true },
        },
      },
    });

    const reward = await this.gamification.awardXp(
      userId,
      xpAwarded,
      `Absensi ${session.course.code}`,
      session.courseId,
    );

    // Emit live event to lecturer dashboard
    this.realtime.emitAttendanceCheckedIn(session.id, record);

    return {
      message: `Absensi berhasil tercatat (${status === AttendanceStatus.PRESENT ? 'Tepat Waktu' : 'Terlambat'})`,
      record,
      distanceMeters,
      xpAwarded,
      reward,
    };
  }

  async getLiveDashboard(sessionId: string, user?: AuthUser) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: {
        course: {
          include: {
            enrollments: {
              include: {
                user: { select: { id: true, fullName: true, nimOrNip: true } },
              },
            },
          },
        },
        records: {
          include: {
            user: { select: { id: true, fullName: true, nimOrNip: true } },
          },
          orderBy: { checkedInAt: 'desc' },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Sesi absensi tidak ditemukan');
    }
    if (
      user &&
      user.role !== UserRole.ADMIN &&
      session.lecturerId !== user.id &&
      session.course.lecturerId !== user.id
    ) {
      throw new ForbiddenException('Hanya dosen pengampu yang dapat melihat dashboard sesi ini');
    }

    const totalEnrolled = session.course.enrollments.length;
    const presentIds = new Set(session.records.map((r) => r.userId));
    const missingStudents = session.course.enrollments
      .filter((e) => !presentIds.has(e.userId))
      .map((e) => e.user);

    return {
      session: {
        id: session.id,
        title: session.title,
        roomName: session.roomName,
        status: session.status,
        radiusMeters: session.radiusMeters,
        rotationSeconds: session.rotationSeconds,
        requireFaceVerify: session.requireFaceVerify,
        startedAt: session.startedAt,
        course: { id: session.course.id, code: session.course.code, title: session.course.title },
      },
      stats: {
        totalEnrolled,
        checkedInCount: session.records.length,
        absentCount: Math.max(0, totalEnrolled - session.records.length),
        attendanceRate: totalEnrolled > 0 ? Math.round((session.records.length / totalEnrolled) * 100) : 0,
      },
      records: session.records,
      missingStudents,
    };
  }

  async closeSession(sessionId: string, user?: AuthUser) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: { course: true },
    });
    if (!session) {
      throw new NotFoundException('Sesi absensi tidak ditemukan');
    }
    if (
      user &&
      user.role !== UserRole.ADMIN &&
      session.lecturerId !== user.id &&
      session.course?.lecturerId !== user.id
    ) {
      throw new ForbiddenException('Hanya dosen pengampu yang dapat menutup sesi ini');
    }

    return this.prisma.attendanceSession.update({
      where: { id: sessionId },
      data: { status: AttendanceSessionStatus.CLOSED, endsAt: new Date() },
    });
  }

  async getMyHistory(userId: string) {
    const records = await this.prisma.attendanceRecord.findMany({
      where: { userId },
      include: {
        session: {
          include: {
            course: { select: { code: true, title: true, colorHex: true } },
          },
        },
      },
      orderBy: { checkedInAt: 'desc' },
    });

    const presentCount = records.filter((r) => r.status === AttendanceStatus.PRESENT).length;
    const lateCount = records.filter((r) => r.status === AttendanceStatus.LATE).length;

    return {
      summary: {
        totalSessionsAttended: records.length,
        presentCount,
        lateCount,
        attendancePercentage: records.length > 0 ? Math.min(100, Math.round(((presentCount + lateCount) / Math.max(records.length, 1)) * 100)) : 100,
      },
      records,
    };
  }
}
