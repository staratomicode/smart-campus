import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';

function createInMemoryPrisma() {
  let idCounter = 1;
  const nextId = (prefix: string) => `${prefix}-${idCounter++}`;

  const users: any[] = [];
  const courses: any[] = [];
  const enrollments: any[] = [];
  const invitationCodes: any[] = [];
  const chatRooms: any[] = [];
  const chatParticipants: any[] = [];
  const attendanceSessions: any[] = [];
  const attendanceRecords: any[] = [];
  const badges: any[] = [
    {
      id: 'badge-1',
      code: 'ON_TIME_HERO',
      name: 'Pejuang Tepat Waktu',
      xpThreshold: 50,
    },
  ];
  const userBadges: any[] = [];

  const applySelect = (obj: any, select?: Record<string, boolean>) => {
    if (!obj || !select) return obj;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = obj[k];
    }
    return out;
  };

  return {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    user: {
      findUnique: async ({ where, select }: any) => {
        const found = users.find(
          (u) => (where.id && u.id === where.id) || (where.email && u.email === where.email),
        );
        return found ? applySelect(found, select) : null;
      },
      create: async ({ data, select }: any) => {
        const record = {
          id: nextId('usr'),
          xp: 0,
          level: 1,
          streakDays: 0,
          lastActiveAt: null,
          createdAt: new Date(),
          ...data,
        };
        users.push(record);
        return applySelect(record, select);
      },
      update: async ({ where, data, select }: any) => {
        const idx = users.findIndex((u) => u.id === where.id);
        if (idx === -1) return null;
        users[idx] = { ...users[idx], ...data };
        return applySelect(users[idx], select);
      },
    },
    course: {
      findUnique: async ({ where }: any) =>
        courses.find(
          (c) => (where.id && c.id === where.id) || (where.code && c.code === where.code),
        ) ?? null,
      create: async ({ data }: any) => {
        const record = { id: nextId('crs'), createdAt: new Date(), ...data };
        courses.push(record);
        return record;
      },
    },
    invitationCode: {
      create: async ({ data }: any) => {
        const record = { id: nextId('inv'), isActive: true, usedCount: 0, ...data };
        invitationCodes.push(record);
        return record;
      },
      findUnique: async ({ where, include }: any) => {
        const found = invitationCodes.find((i) => i.code === where.code);
        if (!found) return null;
        if (include?.course) {
          return { ...found, course: courses.find((c) => c.id === found.courseId) };
        }
        return found;
      },
      update: async ({ where, data }: any) => {
        const idx = invitationCodes.findIndex((i) => i.id === where.id);
        if (idx >= 0 && data.usedCount?.increment) {
          invitationCodes[idx].usedCount += data.usedCount.increment;
        }
        return invitationCodes[idx];
      },
    },
    enrollment: {
      findUnique: async ({ where }: any) =>
        enrollments.find(
          (e) =>
            e.userId === where.userId_courseId?.userId &&
            e.courseId === where.userId_courseId?.courseId,
        ) ?? null,
      create: async ({ data, include }: any) => {
        const record = { id: nextId('enr'), joinedAt: new Date(), ...data };
        enrollments.push(record);
        if (include?.course) {
          return { ...record, course: courses.find((c) => c.id === record.courseId) };
        }
        return record;
      },
    },
    chatRoom: {
      create: async ({ data }: any) => {
        const record = { id: nextId('room'), ...data };
        chatRooms.push(record);
        if (data.participants?.create?.userId) {
          chatParticipants.push({
            id: nextId('cp'),
            roomId: record.id,
            userId: data.participants.create.userId,
          });
        }
        return record;
      },
      findFirst: async ({ where }: any) =>
        chatRooms.find(
          (r) =>
            (!where.courseId || r.courseId === where.courseId) &&
            (!where.type || r.type === where.type),
        ) ?? null,
    },
    chatParticipant: {
      upsert: async ({ where, create }: any) => {
        const existing = chatParticipants.find(
          (p) =>
            p.roomId === where.roomId_userId.roomId &&
            p.userId === where.roomId_userId.userId,
        );
        if (existing) return existing;
        const record = { id: nextId('cp'), ...create };
        chatParticipants.push(record);
        return record;
      },
    },
    attendanceSession: {
      create: async ({ data, include }: any) => {
        const record = { id: nextId('sess'), startedAt: new Date(), ...data };
        attendanceSessions.push(record);
        if (include?.course) {
          const course = courses.find((c) => c.id === record.courseId);
          return { ...record, course };
        }
        return record;
      },
      findUnique: async ({ where, include }: any) => {
        const found = attendanceSessions.find((s) => s.id === where.id);
        if (!found) return null;
        if (include?.course) {
          const course = courses.find((c) => c.id === found.courseId);
          const courseEnrollments = enrollments
            .filter((e) => e.courseId === found.courseId)
            .map((e) => ({
              ...e,
              user: users.find((u) => u.id === e.userId),
            }));
          return {
            ...found,
            course: course ? { ...course, enrollments: courseEnrollments } : null,
            records: attendanceRecords.filter((r) => r.sessionId === found.id),
          };
        }
        return found;
      },
    },
    attendanceRecord: {
      findUnique: async ({ where }: any) =>
        attendanceRecords.find(
          (r) =>
            r.sessionId === where.sessionId_userId?.sessionId &&
            r.userId === where.sessionId_userId?.userId,
        ) ?? null,
      create: async ({ data, include }: any) => {
        const record = { id: nextId('rec'), checkedInAt: new Date(), ...data };
        attendanceRecords.push(record);
        if (include?.user) {
          const u = users.find((usr) => usr.id === record.userId);
          return {
            ...record,
            user: u ? { id: u.id, fullName: u.fullName, nimOrNip: u.nimOrNip } : null,
          };
        }
        return record;
      },
    },
    badge: {
      findMany: async ({ where }: any) =>
        badges.filter((b) =>
          where?.xpThreshold?.lte !== undefined ? b.xpThreshold <= where.xpThreshold.lte : true,
        ),
    },
    userBadge: {
      findUnique: async ({ where }: any) =>
        userBadges.find(
          (ub) =>
            ub.userId === where.userId_badgeId?.userId &&
            ub.badgeId === where.userId_badgeId?.badgeId,
        ) ?? null,
      create: async ({ data }: any) => {
        const record = { id: nextId('ub'), earnedAt: new Date(), ...data };
        userBadges.push(record);
        return record;
      },
    },
  };
}

describe('Smart Campus HTTP E2E Workflow', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const mockPrisma = createInMemoryPrisma();
    const zsetStore = new Map<string, Map<string, number>>();
    const mockRedis = {
      onModuleInit: jest.fn(),
      onModuleDestroy: jest.fn(),
      set: jest.fn(),
      get: jest.fn().mockResolvedValue(null),
      del: jest.fn(),
      zadd: jest.fn(async (k: string, score: number, member: string) => {
        if (!zsetStore.has(k)) zsetStore.set(k, new Map());
        zsetStore.get(k)!.set(member, score);
      }),
      zrevrangeWithScores: jest.fn().mockResolvedValue([]),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(RedisService)
      .useValue(mockRedis)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.listen(0);
    const addr = app.getHttpServer().address();
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('executes full Auth -> RBAC -> Course Invite -> Anti-Titip Absen E2E flow', async () => {
    // 1. Health Check
    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');

    // 2. Register Lecturer & Student
    const lecRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dosen.e2e@smartcampus.ac.id',
        password: 'Password123!',
        fullName: 'Dr. E2E Lecturer',
        role: 'LECTURER',
      }),
    });
    expect(lecRes.status).toBe(201);
    const lecData = await lecRes.json();
    expect(lecData.accessToken).toBeTruthy();

    const stuRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'mhs.e2e@smartcampus.ac.id',
        password: 'Password123!',
        fullName: 'Mahasiswa E2E',
        role: 'STUDENT',
        nimOrNip: '22010999',
      }),
    });
    expect(stuRes.status).toBe(201);
    const stuData = await stuRes.json();

    // 3. Unauthenticated /me rejected, authenticated /me succeeds
    const unauthMe = await fetch(`${baseUrl}/auth/me`);
    expect(unauthMe.status).toBe(401);

    const authMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${stuData.accessToken}` },
    });
    expect(authMe.status).toBe(200);

    // 4. RBAC: Student cannot create course (403); Lecturer creates course (201)
    const forbiddenCourse = await fetch(`${baseUrl}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({ code: 'IF999', title: 'Unauthorized Course' }),
    });
    expect(forbiddenCourse.status).toBe(403);

    const createdCourseRes = await fetch(`${baseUrl}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lecData.accessToken}`,
      },
      body: JSON.stringify({ code: 'IF901', title: 'Sistem Terintegrasi E2E' }),
    });
    expect(createdCourseRes.status).toBe(201);
    const createdCourse = await createdCourseRes.json();
    expect(createdCourse.initialInvitationCode).toBeTruthy();

    // 5. Student joins via invitation code
    const joinRes = await fetch(`${baseUrl}/courses/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({ code: createdCourse.initialInvitationCode }),
    });
    expect(joinRes.status).toBe(201);

    // 6. Lecturer starts Real-Time Attendance Session
    const sessRes = await fetch(`${baseUrl}/attendance/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lecData.accessToken}`,
      },
      body: JSON.stringify({
        courseId: createdCourse.id,
        title: 'Pertemuan E2E Live',
        latitude: -6.2088,
        longitude: 106.8456,
        radiusMeters: 50,
        rotationSeconds: 15,
      }),
    });
    expect(sessRes.status).toBe(201);
    const session = await sessRes.json();
    expect(session.qr?.token).toBeTruthy();

    // 6b. P0 Security: Student cannot access lecturer-only dynamic QR or live dashboard endpoints
    const stuQrRes = await fetch(`${baseUrl}/attendance/sessions/${session.id}/qr`, {
      headers: { Authorization: `Bearer ${stuData.accessToken}` },
    });
    expect(stuQrRes.status).toBe(403);

    const stuLiveRes = await fetch(`${baseUrl}/attendance/sessions/${session.id}/live`, {
      headers: { Authorization: `Bearer ${stuData.accessToken}` },
    });
    expect(stuLiveRes.status).toBe(403);

    // 6c. P0 Security: Course lecturer can fetch dynamic QR
    const lecQrRes = await fetch(`${baseUrl}/attendance/sessions/${session.id}/qr`, {
      headers: { Authorization: `Bearer ${lecData.accessToken}` },
    });
    expect(lecQrRes.status).toBe(200);
    const lecQrJson = await lecQrRes.json();
    expect(lecQrJson.token).toBeTruthy();

    // 6d. P0 Security: Unenrolled student with valid QR + valid GPS is rejected (403)
    const outsiderRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'outsider.e2e@smartcampus.ac.id',
        password: 'Password123!',
        fullName: 'Outsider Student',
        role: 'STUDENT',
        nimOrNip: '22010888',
      }),
    });
    expect(outsiderRes.status).toBe(201);
    const outsiderData = await outsiderRes.json();

    const outsiderCheckIn = await fetch(`${baseUrl}/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${outsiderData.accessToken}`,
      },
      body: JSON.stringify({
        sessionId: session.id,
        qrToken: session.qr.token,
        latitude: -6.20885,
        longitude: 106.84562,
      }),
    });
    expect(outsiderCheckIn.status).toBe(403);

    // 7a. Reject tampered QR token
    const badQrRes = await fetch(`${baseUrl}/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({
        sessionId: session.id,
        qrToken: '999999.INVALIDTOKEN',
        latitude: -6.20882,
        longitude: 106.84562,
      }),
    });
    expect(badQrRes.status).toBe(400);

    // 7b. Reject out-of-radius GPS (~500m away)
    const farGpsRes = await fetch(`${baseUrl}/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({
        sessionId: session.id,
        qrToken: session.qr.token,
        latitude: -6.2133,
        longitude: 106.8456,
      }),
    });
    expect(farGpsRes.status).toBe(400);

    // 7c. Accept valid QR + within 50m radius
    const validCheckIn = await fetch(`${baseUrl}/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({
        sessionId: session.id,
        qrToken: session.qr.token,
        latitude: -6.20885,
        longitude: 106.84562,
      }),
    });
    expect(validCheckIn.status).toBe(201);
    const checkInJson = await validCheckIn.json();
    expect(checkInJson.xpAwarded).toBe(50);

    // 7d. Reject duplicate check-in
    const dupCheckIn = await fetch(`${baseUrl}/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stuData.accessToken}`,
      },
      body: JSON.stringify({
        sessionId: session.id,
        qrToken: session.qr.token,
        latitude: -6.20885,
        longitude: 106.84562,
      }),
    });
    expect(dupCheckIn.status).toBe(409);
  });
});
