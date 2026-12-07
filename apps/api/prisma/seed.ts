import {
  AttendanceSessionStatus,
  AttendanceStatus,
  ChatRoomType,
  EnrollmentRole,
  MaterialType,
  MessageType,
  PrismaClient,
  QuestionType,
  QuizMode,
  QuizStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import { resolve } from 'path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const dotenv = require('dotenv');

const rootEnvLocalPath = resolve(__dirname, '../../../.env.local');
if (fs.existsSync(rootEnvLocalPath)) {
  dotenv.config({ path: rootEnvLocalPath, override: true });
}

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Smart Campus database...');

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'admin@smartcampus.ac.id',
      passwordHash,
      fullName: 'Admin Akademik Kampus',
      role: UserRole.ADMIN,
      nimOrNip: 'ADM-001',
      department: 'Direktorat Akademik',
      xp: 500,
      level: 2,
      streakDays: 5,
    },
  });

  const drHendra = await prisma.user.upsert({
    where: { email: 'dr.hendra@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'dr.hendra@smartcampus.ac.id',
      passwordHash,
      fullName: 'Dr. Hendra Wijaya, M.Kom.',
      role: UserRole.LECTURER,
      nimOrNip: '0412088501',
      department: 'Teknik Informatika',
      xp: 3200,
      level: 7,
      streakDays: 20,
    },
  });

  const budi = await prisma.user.upsert({
    where: { email: 'budi.santoso@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'budi.santoso@smartcampus.ac.id',
      passwordHash,
      fullName: 'Budi Santoso',
      role: UserRole.STUDENT,
      nimOrNip: '220101045',
      department: 'Teknik Informatika',
      xp: 2450,
      level: 5,
      streakDays: 12,
    },
  });

  const siti = await prisma.user.upsert({
    where: { email: 'siti.rahma@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'siti.rahma@smartcampus.ac.id',
      passwordHash,
      fullName: 'Siti Rahmawati',
      role: UserRole.STUDENT,
      nimOrNip: '220101012',
      department: 'Teknik Informatika',
      xp: 2890,
      level: 6,
      streakDays: 15,
    },
  });

  const andi = await prisma.user.upsert({
    where: { email: 'andi.pratama@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'andi.pratama@smartcampus.ac.id',
      passwordHash,
      fullName: 'Andi Pratama',
      role: UserRole.STUDENT,
      nimOrNip: '220101078',
      department: 'Teknik Informatika',
      xp: 2620,
      level: 6,
      streakDays: 10,
    },
  });

  const dewi = await prisma.user.upsert({
    where: { email: 'dewi.lestari@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'dewi.lestari@smartcampus.ac.id',
      passwordHash,
      fullName: 'Dewi Lestari',
      role: UserRole.STUDENT,
      nimOrNip: '220101091',
      department: 'Teknik Informatika',
      xp: 2110,
      level: 5,
      streakDays: 8,
    },
  });

  const reza = await prisma.user.upsert({
    where: { email: 'reza.mahendra@smartcampus.ac.id' },
    update: {},
    create: {
      email: 'reza.mahendra@smartcampus.ac.id',
      passwordHash,
      fullName: 'Reza Mahendra',
      role: UserRole.STUDENT,
      nimOrNip: '220101104',
      department: 'Sistem Informasi',
      xp: 1840,
      level: 4,
      streakDays: 6,
    },
  });

  // 2. Courses
  const courseIF301 = await prisma.course.upsert({
    where: { code: 'IF301' },
    update: {},
    create: {
      code: 'IF301',
      title: 'Pemrograman Mobile Lanjut',
      description: 'Pengembangan aplikasi mobile lintas platform dengan React Native, animasi real-time, dan arsitektur offline-first.',
      roomName: 'Lab Mobile R.302',
      scheduleDay: 'Senin & Rabu',
      scheduleTime: '08:00 - 10:30',
      credits: 3,
      colorHex: '#2563EB',
      lecturerId: drHendra.id,
    },
  });

  const courseIF304 = await prisma.course.upsert({
    where: { code: 'IF304' },
    update: {},
    create: {
      code: 'IF304',
      title: 'Kecerdasan Buatan & Machine Learning',
      description: 'Konsep fundamental AI, neural network, klasifikasi, dan penerapan model ML pada aplikasi cerdas.',
      roomName: 'Gedung C R.204',
      scheduleDay: 'Selasa',
      scheduleTime: '10:30 - 13:00',
      credits: 3,
      colorHex: '#7C3AED',
      lecturerId: drHendra.id,
    },
  });

  const courseIF308 = await prisma.course.upsert({
    where: { code: 'IF308' },
    update: {},
    create: {
      code: 'IF308',
      title: 'Rekayasa Perangkat Lunak',
      description: 'Metodologi Agile/Scrum, perancangan sistem berorientasi objek, CI/CD, dan pengujian perangkat lunak.',
      roomName: 'Gedung A R.105',
      scheduleDay: 'Kamis',
      scheduleTime: '13:30 - 16:00',
      credits: 3,
      colorHex: '#059669',
      lecturerId: drHendra.id,
    },
  });

  // Note: Budi is intentionally NOT enrolled in IF312 so user can test joining via code SEC2026!
  const courseIF312 = await prisma.course.upsert({
    where: { code: 'IF312' },
    update: {},
    create: {
      code: 'IF312',
      title: 'Keamanan Jaringan & Cloud',
      description: 'Kriptografi terapan, keamanan API, Zero-Trust Architecture, dan orkestrasi container di Cloud.',
      roomName: 'Lab Cyber R.401',
      scheduleDay: 'Jumat',
      scheduleTime: '09:00 - 11:30',
      credits: 3,
      colorHex: '#EA580C',
      lecturerId: drHendra.id,
    },
  });

  // 3. Enrollments
  const enrolledPairs = [
    { userId: budi.id, courseId: courseIF301.id, role: EnrollmentRole.STUDENT },
    { userId: budi.id, courseId: courseIF304.id, role: EnrollmentRole.STUDENT },
    { userId: budi.id, courseId: courseIF308.id, role: EnrollmentRole.ASSISTANT },
    { userId: siti.id, courseId: courseIF301.id, role: EnrollmentRole.STUDENT },
    { userId: siti.id, courseId: courseIF304.id, role: EnrollmentRole.STUDENT },
    { userId: andi.id, courseId: courseIF301.id, role: EnrollmentRole.STUDENT },
    { userId: dewi.id, courseId: courseIF301.id, role: EnrollmentRole.STUDENT },
    { userId: reza.id, courseId: courseIF301.id, role: EnrollmentRole.STUDENT },
    { userId: siti.id, courseId: courseIF312.id, role: EnrollmentRole.STUDENT },
  ];

  for (const pair of enrolledPairs) {
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: pair.userId, courseId: pair.courseId } },
      update: {},
      create: pair,
    });
  }

  // 4. Invitation Codes
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const invitations = [
    { code: 'MOB2026', courseId: courseIF301.id, createdById: drHendra.id, role: EnrollmentRole.STUDENT, expiresAt: nextMonth, maxUses: 120 },
    { code: 'AIML26', courseId: courseIF304.id, createdById: drHendra.id, role: EnrollmentRole.STUDENT, expiresAt: nextMonth, maxUses: 120 },
    { code: 'RPL2026', courseId: courseIF308.id, createdById: drHendra.id, role: EnrollmentRole.STUDENT, expiresAt: nextMonth, maxUses: 120 },
    { code: 'SEC2026', courseId: courseIF312.id, createdById: drHendra.id, role: EnrollmentRole.STUDENT, expiresAt: nextMonth, maxUses: 120 },
    { code: 'ASST301', courseId: courseIF301.id, createdById: drHendra.id, role: EnrollmentRole.ASSISTANT, expiresAt: nextMonth, maxUses: 5 },
  ];

  for (const inv of invitations) {
    await prisma.invitationCode.upsert({
      where: { code: inv.code },
      update: {},
      create: inv,
    });
  }

  // 5. Course Materials
  const existingMaterials = await prisma.courseMaterial.count({ where: { courseId: courseIF301.id } });
  if (existingMaterials === 0) {
    await prisma.courseMaterial.createMany({
      data: [
        {
          courseId: courseIF301.id,
          title: 'Pertemuan 1: Arsitektur React Native & New Fabric Engine',
          description: 'Pengenalan JSI, TurboModules, dan struktur navigasi modern.',
          type: MaterialType.SLIDE,
          url: 'https://smartcampus.ac.id/materials/if301-week1.pdf',
          weekNumber: 1,
        },
        {
          courseId: courseIF301.id,
          title: 'Pertemuan 2: State Management & Real-Time WebSockets',
          description: 'Implementasi Socket.io dan sinkronisasi data offline-first.',
          type: MaterialType.PDF,
          url: 'https://smartcampus.ac.id/materials/if301-week2.pdf',
          weekNumber: 2,
        },
        {
          courseId: courseIF301.id,
          title: 'Video Lab: Geolocation & Dynamic QR Scanner',
          description: 'Demo praktik integrasi Expo Location dan Expo Camera.',
          type: MaterialType.VIDEO,
          url: 'https://smartcampus.ac.id/videos/if301-lab-qr',
          weekNumber: 3,
        },
        {
          courseId: courseIF304.id,
          title: 'Slide: Supervised Learning & Evaluasi Model',
          description: 'Precision, Recall, F1-Score, dan Confusion Matrix.',
          type: MaterialType.SLIDE,
          url: 'https://smartcampus.ac.id/materials/if304-week1.pdf',
          weekNumber: 1,
        },
      ],
    });
  }

  // 6. Active Attendance Session + Past Session
  const activeSession = await prisma.attendanceSession.upsert({
    where: { id: 'seed-session-if301-live' },
    update: { status: AttendanceSessionStatus.ACTIVE },
    create: {
      id: 'seed-session-if301-live',
      courseId: courseIF301.id,
      lecturerId: drHendra.id,
      title: 'Pertemuan 6 — Real-Time WebSockets & Push Notification',
      roomName: 'Lab Mobile R.302',
      latitude: -6.2088,
      longitude: 106.8456,
      radiusMeters: 50,
      rotationSeconds: 15,
      secretSeed: 'seed-secret-if301-live-2026',
      requireFaceVerify: false,
      status: AttendanceSessionStatus.ACTIVE,
      endsAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    },
  });

  const pastSession = await prisma.attendanceSession.upsert({
    where: { id: 'seed-session-if301-past' },
    update: {},
    create: {
      id: 'seed-session-if301-past',
      courseId: courseIF301.id,
      lecturerId: drHendra.id,
      title: 'Pertemuan 5 — Animasi & Gesture Handler',
      roomName: 'Lab Mobile R.302',
      latitude: -6.2088,
      longitude: 106.8456,
      radiusMeters: 50,
      rotationSeconds: 15,
      secretSeed: 'seed-secret-if301-past-2026',
      requireFaceVerify: true,
      status: AttendanceSessionStatus.CLOSED,
      startedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000),
    },
  });

  // Live session initial check-ins (Siti & Andi already checked in; Budi has NOT yet so he can test!)
  await prisma.attendanceRecord.upsert({
    where: { sessionId_userId: { sessionId: activeSession.id, userId: siti.id } },
    update: {},
    create: {
      sessionId: activeSession.id,
      userId: siti.id,
      status: AttendanceStatus.PRESENT,
      latitude: -6.20885,
      longitude: 106.84562,
      distanceMeters: 6.2,
      faceVerified: true,
      xpAwarded: 50,
    },
  });

  await prisma.attendanceRecord.upsert({
    where: { sessionId_userId: { sessionId: activeSession.id, userId: andi.id } },
    update: {},
    create: {
      sessionId: activeSession.id,
      userId: andi.id,
      status: AttendanceStatus.PRESENT,
      latitude: -6.20892,
      longitude: 106.8457,
      distanceMeters: 16.4,
      faceVerified: false,
      xpAwarded: 50,
    },
  });

  await prisma.attendanceRecord.upsert({
    where: { sessionId_userId: { sessionId: pastSession.id, userId: budi.id } },
    update: {},
    create: {
      sessionId: pastSession.id,
      userId: budi.id,
      status: AttendanceStatus.PRESENT,
      latitude: -6.20884,
      longitude: 106.84563,
      distanceMeters: 5.5,
      faceVerified: true,
      xpAwarded: 50,
    },
  });

  // 7. Quizzes (Interactive Live Quiz + Self-Paced + Battle Trivia)
  const liveQuiz = await prisma.quiz.upsert({
    where: { id: 'seed-quiz-if301-live' },
    update: { joinCode: '482915', enablePowerUps: true, enableRedemption: true },
    create: {
      id: 'seed-quiz-if301-live',
      courseId: courseIF301.id,
      title: 'Kuis Cepat: Arsitektur Real-Time & Socket.io',
      description: 'Mode Wayground: Power-Ups, Join PIN, Multi-Select, Susun Urutan & Redemption!',
      joinCode: '482915',
      mode: QuizMode.LIVE,
      pacingMode: 'STUDENT_PACED',
      enablePowerUps: true,
      enableRedemption: true,
      status: QuizStatus.ACTIVE,
      durationPerQ: 20,
      xpReward: 150,
    },
  });

  const existingQ1 = await prisma.quizQuestion.count({ where: { quizId: liveQuiz.id } });
  if (existingQ1 === 0) {
    await prisma.quizQuestion.createMany({
      data: [
        {
          quizId: liveQuiz.id,
          orderIndex: 1,
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: 'Mengapa QR Code absensi di Smart Campus dirotasi setiap 10–15 detik?',
          options: [
            'Menghemat baterai perangkat dosen',
            'Mencegah foto QR disebarkan ke grup chat (anti-titip absen)',
            'Memperkecil ukuran gambar QR',
            'Menghindari error koneksi Bluetooth',
          ],
          correctAnswer: 'Mencegah foto QR disebarkan ke grup chat (anti-titip absen)',
          points: 100,
          explanation: 'Rotasi cepat dengan token HMAC membuat QR yang difoto langsung kedaluwarsa sebelum sempat dipakai orang lain.',
        },
        {
          quizId: liveQuiz.id,
          orderIndex: 2,
          type: QuestionType.TRUE_FALSE,
          prompt: 'Socket.io memungkinkan server mengirim pembaruan dashboard absensi ke klien secara real-time tanpa HTTP polling berulang.',
          options: ['Benar', 'Salah'],
          correctAnswer: 'Benar',
          points: 100,
          explanation: 'WebSocket menjaga koneksi dua arah (full-duplex) sehingga server dapat mendorong event seketika.',
        },
        {
          quizId: liveQuiz.id,
          orderIndex: 3,
          type: QuestionType.FILL_BLANK,
          prompt: 'Formula matematika standar yang digunakan untuk menghitung jarak lengkung bumi antara dua koordinat GPS adalah [_____].',
          options: [],
          correctAnswer: 'Haversine|haversine formula',
          points: 120,
          explanation: 'Formula Haversine menghitung jarak lingkaran besar di permukaan bola berdasarkan latitude dan longitude.',
        },
        {
          quizId: liveQuiz.id,
          orderIndex: 4,
          type: QuestionType.MULTI_SELECT,
          prompt: 'Pilih SEMUA mekanisme Anti-Titip Absen yang aktif di Smart Campus:',
          options: [
            'Dynamic QR Code rotasi 15 detik',
            'Geofencing GPS radius kelas',
            'Login tanpa password',
            'Verifikasi liveness wajah opsional',
          ],
          correctAnswer: 'Dynamic QR Code rotasi 15 detik||Geofencing GPS radius kelas||Verifikasi liveness wajah opsional',
          points: 150,
          explanation: 'Smart Campus memadukan QR Dinamis HMAC, GPS Haversine, dan opsional Face Liveness.',
        },
        {
          quizId: liveQuiz.id,
          orderIndex: 5,
          type: QuestionType.REORDER,
          prompt: 'Susun urutan alur check-in absensi Smart Campus yang benar (dari awal ke akhir):',
          options: [
            'Dosen membuka sesi & QR Dinamis',
            'Validasi GPS radius ruang kelas',
            'Scan QR Dinamis terbaru',
            'Rekap hadir & tambah XP',
          ],
          correctAnswer: 'Dosen membuka sesi & QR Dinamis||Validasi GPS radius ruang kelas||Scan QR Dinamis terbaru||Rekap hadir & tambah XP',
          points: 150,
          explanation: 'Sesi dibuka dosen -> cek radius GPS -> scan QR dinamis -> tercatat hadir + XP.',
        },
        {
          quizId: liveQuiz.id,
          orderIndex: 6,
          type: QuestionType.POLL,
          prompt: 'Polling Kelas: Topik mana yang ingin dibahas lebih mendalam pada praktikum minggu depan?',
          options: [
            'WebRTC Video Call & Screen Sharing',
            'Animasi Gamifikasi Reanimated',
            'Redis Caching & Leaderboard',
            'Push Notification Firebase',
          ],
          correctAnswer: null,
          points: 50,
          explanation: 'Terima kasih atas partisipasi Anda dalam polling kelas!',
        },
      ],
    });
  }

  const battleQuiz = await prisma.quiz.upsert({
    where: { id: 'seed-quiz-if304-battle' },
    update: { joinCode: '739204', enablePowerUps: true, enableRedemption: true },
    create: {
      id: 'seed-quiz-if304-battle',
      courseId: courseIF304.id,
      title: 'Arena Battle: Dasar Machine Learning & AI',
      description: 'Duel trivia cepat 1v1 melawan rekan sekelas dari bank soal IF304.',
      joinCode: '739204',
      mode: QuizMode.BATTLE,
      pacingMode: 'STUDENT_PACED',
      enablePowerUps: true,
      enableRedemption: true,
      status: QuizStatus.ACTIVE,
      durationPerQ: 15,
      xpReward: 200,
    },
  });

  const existingQ2 = await prisma.quizQuestion.count({ where: { quizId: battleQuiz.id } });
  if (existingQ2 === 0) {
    await prisma.quizQuestion.createMany({
      data: [
        {
          quizId: battleQuiz.id,
          orderIndex: 1,
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: 'Algoritma mana yang termasuk Supervised Learning untuk klasifikasi?',
          options: ['K-Means Clustering', 'Random Forest', 'DBSCAN', 'PCA'],
          correctAnswer: 'Random Forest',
          points: 100,
        },
        {
          quizId: battleQuiz.id,
          orderIndex: 2,
          type: QuestionType.TRUE_FALSE,
          prompt: 'Overfitting terjadi ketika model berkinerja sangat baik pada data latih tetapi buruk pada data uji.',
          options: ['Benar', 'Salah'],
          correctAnswer: 'Benar',
          points: 100,
        },
        {
          quizId: battleQuiz.id,
          orderIndex: 3,
          type: QuestionType.MULTIPLE_CHOICE,
          prompt: 'Fungsi aktivasi yang paling umum dipakai pada hidden layer Deep Neural Network untuk mencegah vanishing gradient adalah...',
          options: ['Sigmoid', 'ReLU', 'Step Function', 'Linear'],
          correctAnswer: 'ReLU',
          points: 100,
        },
      ],
    });
  }

  // 8. Badges & UserBadges
  const badgesData = [
    {
      code: 'ON_TIME_HERO',
      name: 'Pejuang Tepat Waktu',
      description: 'Hadir tepat waktu dalam 5 sesi perkuliahan berturut-turut.',
      iconName: 'flash',
      colorHex: '#F59E0B',
      xpThreshold: 200,
    },
    {
      code: 'STREAK_MASTER',
      name: 'Streak 7 Hari',
      description: 'Menjaga streak kehadiran & aktivitas belajar selama 7 hari.',
      iconName: 'flame',
      colorHex: '#EF4444',
      xpThreshold: 500,
    },
    {
      code: 'QUIZ_CHAMPION',
      name: 'Jawara Kuis',
      description: 'Meraih skor di atas 85% pada Kuis Interaktif Live.',
      iconName: 'trophy',
      colorHex: '#8B5CF6',
      xpThreshold: 1000,
    },
    {
      code: 'ACTIVE_DISCUSSANT',
      name: 'Kontributor Diskusi',
      description: 'Aktif berdiskusi dan membantu teman di ruang obrolan kelas.',
      iconName: 'chatbubbles',
      colorHex: '#06B6D4',
      xpThreshold: 1500,
    },
    {
      code: 'CAMPUS_LEGEND',
      name: 'Legenda Smart Campus',
      description: 'Mencapai total 5.000 XP di semester berjalan.',
      iconName: 'ribbon',
      colorHex: '#10B981',
      xpThreshold: 5000,
    },
  ];

  for (const b of badgesData) {
    const badge = await prisma.badge.upsert({
      where: { code: b.code },
      update: {},
      create: b,
    });
    if (b.xpThreshold <= budi.xp) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId: budi.id, badgeId: badge.id } },
        update: {},
        create: { userId: budi.id, badgeId: badge.id },
      });
    }
  }

  // 9. Chat Rooms & Messages
  const roomIF301 = await prisma.chatRoom.upsert({
    where: { id: 'seed-room-if301' },
    update: {},
    create: {
      id: 'seed-room-if301',
      name: 'IF301 — Pemrograman Mobile Lanjut',
      type: ChatRoomType.COURSE_GROUP,
      courseId: courseIF301.id,
    },
  });

  const roomIF304 = await prisma.chatRoom.upsert({
    where: { id: 'seed-room-if304' },
    update: {},
    create: {
      id: 'seed-room-if304',
      name: 'IF304 — Kecerdasan Buatan & ML',
      type: ChatRoomType.COURSE_GROUP,
      courseId: courseIF304.id,
    },
  });

  const directRoom = await prisma.chatRoom.upsert({
    where: { id: 'seed-room-direct-budi-hendra' },
    update: {},
    create: {
      id: 'seed-room-direct-budi-hendra',
      name: 'Dr. Hendra Wijaya, M.Kom.',
      type: ChatRoomType.DIRECT,
    },
  });

  for (const uid of [drHendra.id, budi.id, siti.id, andi.id, dewi.id, reza.id]) {
    await prisma.chatParticipant.upsert({
      where: { roomId_userId: { roomId: roomIF301.id, userId: uid } },
      update: {},
      create: { roomId: roomIF301.id, userId: uid },
    });
  }
  for (const uid of [drHendra.id, budi.id, siti.id]) {
    await prisma.chatParticipant.upsert({
      where: { roomId_userId: { roomId: roomIF304.id, userId: uid } },
      update: {},
      create: { roomId: roomIF304.id, userId: uid },
    });
  }
  for (const uid of [drHendra.id, budi.id]) {
    await prisma.chatParticipant.upsert({
      where: { roomId_userId: { roomId: directRoom.id, userId: uid } },
      update: {},
      create: { roomId: directRoom.id, userId: uid },
    });
  }

  const msgCount = await prisma.chatMessage.count({ where: { roomId: roomIF301.id } });
  if (msgCount === 0) {
    const parentMsg = await prisma.chatMessage.create({
      data: {
        roomId: roomIF301.id,
        senderId: drHendra.id,
        type: MessageType.TEXT,
        content: 'Selamat pagi semuanya! Sesi absensi QR dinamis untuk Pertemuan 6 sudah dibuka. Silakan scan di Lab R.302 ya.',
      },
    });

    await prisma.chatMessage.create({
      data: {
        roomId: roomIF301.id,
        senderId: siti.id,
        type: MessageType.TEXT,
        content: 'Baik Pak, saya sudah berhasil check-in dengan jarak 6 meter dari ruangan!',
        parentMessageId: parentMsg.id,
      },
    });

    await prisma.chatMessage.create({
      data: {
        roomId: roomIF301.id,
        senderId: drHendra.id,
        type: MessageType.VOICE_NOTE,
        content: 'Penjelasan singkat tugas proyek akhir WebRTC & Socket.io (Voice Note)',
        mediaUrl: 'https://smartcampus.ac.id/audio/vn-if301-briefing.m4a',
        durationSeconds: 34,
      },
    });

    await prisma.chatMessage.create({
      data: {
        roomId: directRoom.id,
        senderId: budi.id,
        type: MessageType.TEXT,
        content: 'Permisi Pak Hendra, saya ingin konsultasi topik tugas akhir modul Anti-Titip Absen.',
      },
    });
  }

  console.log('Seed completed! Demo accounts ready (password: Password123!).');
  console.log({ admin: admin.email, lecturer: drHendra.email, student: budi.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
