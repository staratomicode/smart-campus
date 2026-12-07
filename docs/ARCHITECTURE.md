# Arsitektur Sistem Smart Campus

Dokumen ini menjelaskan arsitektur teknis platform pembelajaran kampus **Smart Campus (E-Study)** yang mencakup aplikasi mobile lintas platform (**React Native + Expo + TypeScript**) serta layanan backend real-time (**NestJS + PostgreSQL + Prisma + Redis + Socket.io**).

---

## 1. Ikhtisar Arsitektur Sistem

```mermaid
flowchart TB
    subgraph Client ["Aplikasi Klien (apps/mobile - Expo SDK 52)"]
        UI["UI E-Study (5 Tab: Beranda, Kelas, Arena, Obrolan, Profil)"]
        Demo["Mode Demo Lokal (Fallback Otomatis)"]
        Media["Expo Camera, Expo Location GPS, MediaRecorder Voice Note"]
        SocketClient["Socket.io Client + WebRTC Signaling"]
    end

    subgraph Backend ["Backend API (apps/api - NestJS 10)"]
        REST["REST Controllers (/api/* + Swagger /api/docs)"]
        Auth["JWT Auth + RBAC RolesGuard (ADMIN, LECTURER, STUDENT)"]
        GW["Socket.io RealtimeGateway"]
        Services["Domain Services: Attendance, Courses, Quizzes, Gamification, Chat, Uploads"]
        Static["Static Media Server (/uploads/*)"]
    end

    subgraph Data ["Layer Data & Cache"]
        PG[("PostgreSQL 16 (Prisma ORM)")]
        RD[("Redis 7 (Sorted Set Leaderboard & Cache)")]
        Disk["Volume Storage (apps/api/uploads -> S3/R2 Ready)"]
    end

    UI --> REST
    UI -.-> Demo
    Media --> REST
    SocketClient <--> GW
    REST --> Auth --> Services
    GW --> Services
    Services --> PG
    Services --> RD
    Services --> Disk
    Static --> Disk
```

---

## 2. Entity Relationship Diagram (ERD)

Seluruh skema relasional didefinisikan pada `apps/api/prisma/schema.prisma` (15 tabel inti):

```mermaid
erDiagram
    User ||--o{ Course : "teaches (lecturerId)"
    User ||--o{ Enrollment : "joins"
    User ||--o{ InvitationCode : "creates"
    User ||--o{ AttendanceSession : "opens"
    User ||--o{ AttendanceRecord : "checks in"
    User ||--o{ QuizAttempt : "submits"
    User ||--o{ UserBadge : "earns"
    User ||--o{ ChatParticipant : "joins"
    User ||--o{ ChatMessage : "sends"

    Course ||--o{ Enrollment : "has"
    Course ||--o{ InvitationCode : "has"
    Course ||--o{ CourseMaterial : "contains"
    Course ||--o{ AttendanceSession : "hosts"
    Course ||--o{ Quiz : "contains"
    Course ||--o{ ChatRoom : "owns group room"

    AttendanceSession ||--o{ AttendanceRecord : "records"

    Quiz ||--o{ QuizQuestion : "contains"
    Quiz ||--o{ QuizAttempt : "receives"

    Badge ||--o{ UserBadge : "awarded to"

    ChatRoom ||--o{ ChatParticipant : "has"
    ChatRoom ||--o{ ChatMessage : "contains"
    ChatMessage ||--o{ ChatMessage : "replies (parentMessageId)"

    User {
        string id PK
        string email UK
        string fullName
        UserRole role "ADMIN | LECTURER | STUDENT"
        string nimOrNip
        int xp
        int level
        int streakDays
    }

    Course {
        string id PK
        string code UK
        string title
        string roomName
        string scheduleDay
        string scheduleTime
        int credits
        string lecturerId FK
    }

    InvitationCode {
        string id PK
        string code UK
        string courseId FK
        EnrollmentRole role "STUDENT | ASSISTANT | GUEST_LECTURER"
        datetime expiresAt
        int maxUses
        int usedCount
        boolean isActive
    }

    AttendanceSession {
        string id PK
        string courseId FK
        float latitude
        float longitude
        int radiusMeters "Default 50m"
        int rotationSeconds "Default 15s"
        string secretSeed
        boolean requireFaceVerify
        AttendanceSessionStatus status "ACTIVE | CLOSED"
    }

    AttendanceRecord {
        string id PK
        string sessionId FK
        string userId FK
        AttendanceStatus status "PRESENT | LATE | EXCUSED | ABSENT"
        float distanceMeters
        boolean faceVerified
        int xpAwarded
    }

    Quiz {
        string id PK
        string courseId FK
        string title
        QuizMode mode "LIVE | SELF_PACED | BATTLE"
        QuizStatus status "DRAFT | ACTIVE | FINISHED"
        int durationPerQ
        int xpReward
    }
```

---

## 3. Sequence Diagrams Alur Utama

### 3.1 Absensi Real-Time (Anti-Titip Absen)

```mermaid
sequenceDiagram
    actor Dosen
    participant AppDosen as Mobile Dosen
    participant API as NestJS AttendanceService
    participant GW as Socket.io Gateway
    participant DB as PostgreSQL + Redis
    actor Mhs as Mahasiswa
    participant AppMhs as Mobile Mahasiswa

    Dosen->>AppDosen: Buka Sesi Absensi (GPS + Radius 50m)
    AppDosen->>API: POST /api/attendance/sessions
    API->>DB: Simpan AttendanceSession + secretSeed
    API-->>AppDosen: Kembalikan sessionId & Token QR Dinamis (15s)
    AppDosen->>GW: emit("attendance:join_session", { sessionId })

    loop Setiap 15 detik
        AppDosen->>API: GET /api/attendance/sessions/:id/qr
        API-->>AppDosen: HMAC-SHA256 Token baru + countdown
    end

    Mhs->>AppMhs: Scan QR Dosen + Ambil Koordinat GPS
    AppMhs->>API: POST /api/attendance/check-in { sessionId, qrToken, lat, lng, faceVerified }
    API->>API: verifyDynamicQrToken (current + 1 grace window)
    API->>API: calculateDistanceMeters (Haversine <= radiusMeters)
    API->>DB: Simpan AttendanceRecord & Tambah XP/Streak/Badge
    API->>GW: emitAttendanceCheckedIn(sessionId, record)
    GW-->>AppDosen: event "attendance:checked_in" (Update Live Dashboard seketika)
    API-->>AppMhs: 201 Created (+50 XP & status PRESENT/LATE)
```

### 3.2 Gabung Kelas via Kode Undangan

```mermaid
sequenceDiagram
    actor Mhs as Mahasiswa
    participant App as Mobile App
    participant API as NestJS CoursesService
    participant DB as PostgreSQL

    Mhs->>App: Masukkan Kode (contoh: SEC2026)
    App->>API: POST /api/courses/join { code: "SEC2026" }
    API->>DB: Cari InvitationCode & cek isActive, expiresAt, maxUses
    API->>DB: Buat Enrollment (role sesuai undangan) & increment usedCount
    API->>DB: Tambahkan user ke ChatRoom COURSE_GROUP terkait
    API-->>App: 201 Created ("Berhasil bergabung sebagai STUDENT")
```

### 3.3 Kuis Interaktif Live & Update Leaderboard

```mermaid
sequenceDiagram
    actor Mhs as Mahasiswa
    participant App as Mobile Arena
    participant API as NestJS QuizzesService
    participant Gamify as GamificationService
    participant Redis as Redis Sorted Set
    participant GW as Socket.io Gateway

    Mhs->>App: Jawab soal (MC / True-False / Isian / Polling)
    App->>API: POST /api/quizzes/:id/submit { answers, timeSpentSec }
    API->>API: evaluateAnswers() -> skor, akurasi, & XP
    API->>Gamify: awardXp(userId, xpEarned)
    Gamify->>Redis: ZADD leaderboard:global <newXp> <userId>
    API->>GW: emitQuizLeaderboardUpdate(quizId, payload)
    GW-->>App: event "quiz:leaderboard_update"
    API-->>App: Hasil skor, akurasi, & XP reward
```

### 3.4 Obrolan Kelas, Voice Note & Signaling WebRTC Call

```mermaid
sequenceDiagram
    actor A as Pengirim / Penelepon
    actor B as Penerima / Peserta Kelas
    participant API as NestJS ChatService
    participant GW as Socket.io Gateway

    A->>API: POST /api/uploads (File / Audio Voice Note)
    API-->>A: { url: "/uploads/..." }
    A->>API: POST /api/chat/rooms/:id/messages { type: "VOICE_NOTE", mediaUrl, durationSeconds }
    API->>GW: emitChatMessage(roomId, message)
    GW-->>B: event "chat:new_message"

    Note over A,B: Panggilan Suara / Video WebRTC
    A->>GW: emit("call:signal", { roomId, type: "invite", callMode: "video" })
    GW-->>B: forward "call:signal" (invite / offer / answer / ice-candidate / hangup)
```

---

## 4. Keamanan, Integritas & Skalabilitas

1. **Autentikasi & Otorisasi**: JWT Bearer (`JwtAuthGuard`) dipadukan dengan `@Roles(...)` (`RolesGuard`) untuk membatasi aksi sensitif Dosen/Admin (membuat kelas, kode undangan, sesi absensi, kuis).
2. **Anti-Titip Absen Berlapis**:
   - **HMAC-SHA256 Time-Window Token** (`qr-token.util.ts`): Mencegah foto QR disebarkan ke grup chat karena token kedaluwarsa dalam 15 detik (+ 1 jendela toleransi latensi jaringan).
   - **Geofencing Haversine** (`geo.util.ts`): Memastikan jarak perangkat berada di dalam radius kelas (default 50m).
   - **Uniqueness Constraint**: `@@unique([sessionId, userId])` di database mencegah check-in ganda.
3. **Skalabilitas**:
   - Leaderboard global & per kelas menggunakan **Redis Sorted Set** (`ZADD`, `ZREVRANGE`) dengan graceful fallback memori lokal bila Redis offline.
   - Untuk deployment multi-instance NestJS di jam masuk kuliah serentak, `RealtimeGateway` siap dipasangkan dengan `@socket.io/redis-adapter`.
