# Spesifikasi API Smart Campus (REST & Socket.io)

- **Base URL Lokal:** `http://localhost:3000/api`
- **Swagger OpenAPI UI:** `http://localhost:3000/api/docs`
- **Autentikasi:** Header `Authorization: Bearer <JWT_ACCESS_TOKEN>` (wajib pada seluruh endpoint kecuali `/health`, `/auth/login`, dan `/auth/register`).

---

## 1. Health & Auth

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Publik | Cek status layanan API (`{ status: "ok" }`) |
| `POST` | `/api/auth/register` | Publik | Registrasi akun (`email`, `password`, `fullName`, `role`, `nimOrNip`, `department`) |
| `POST` | `/api/auth/login` | Publik | Login dan dapatkan `{ accessToken, user }` |
| `GET` | `/api/auth/me` | JWT | Ambil profil pengguna yang sedang login |

Contoh respons `POST /api/auth/login`:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "cl...",
    "email": "budi.santoso@smartcampus.ac.id",
    "fullName": "Budi Santoso",
    "role": "STUDENT",
    "nimOrNip": "220101045",
    "xp": 2450,
    "level": 5,
    "streakDays": 12
  }
}
```

---

## 2. Courses & Kode Undangan

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/courses` | JWT | Daftar mata kuliah yang diikuti/diampu pengguna |
| `GET` | `/api/courses/:id` | JWT | Detail mata kuliah, materi, peserta, & kode undangan |
| `POST` | `/api/courses` | `LECTURER`, `ADMIN` | Buat kelas baru + auto-create grup chat & kode undangan awal |
| `POST` | `/api/courses/:id/invitations` | `LECTURER`, `ADMIN` | Buat kode undangan (`role`, `expiresInHours`, `maxUses`) |
| `POST` | `/api/courses/join` | JWT | Gabung ke kelas via `{ "code": "SEC2026" }` |
| `POST` | `/api/courses/:id/materials` | `LECTURER`, `ADMIN` | Tambah materi kuliah (`title`, `type`, `url`, `weekNumber`) |

---

## 3. Absensi Real-Time (Anti-Titip Absen)

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `POST` | `/api/attendance/sessions` | `LECTURER`, `ADMIN` | Buka sesi absensi GPS + QR Dinamis |
| `GET` | `/api/attendance/sessions/active` | JWT | Daftar sesi absensi yang sedang `ACTIVE` |
| `GET` | `/api/attendance/sessions/:id/qr` | `LECTURER`, `ADMIN` (Pengampu) | Ambil token QR HMAC terbaru beserta sisa detik rotasi |
| `GET` | `/api/attendance/sessions/:id/live` | `LECTURER`, `ADMIN` (Pengampu) | Dashboard rekap kehadiran live (hadir, belum hadir, statistik) |
| `POST` | `/api/attendance/sessions/:id/close` | `LECTURER`, `ADMIN` (Pengampu) | Tutup sesi absensi |
| `POST` | `/api/attendance/check-in` | JWT (Terdaftar di kelas) | Check-in mahasiswa (`sessionId`, `qrToken`, `latitude`, `longitude`, `faceVerified`) |
| `GET` | `/api/attendance/my-history` | JWT | Ringkasan persentase & riwayat kehadiran pribadi |

Contoh body `POST /api/attendance/check-in`:
```json
{
  "sessionId": "seed-session-if301-live",
  "qrToken": "117480100.A1B2C3D4E5F6",
  "latitude": -6.20885,
  "longitude": 106.84562,
  "faceVerified": true
}
```

---

## 4. Kuis Interaktif (Wayground) & Analitik

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/quizzes` | JWT | Daftar kuis & arena battle (opsional `?courseId=`) |
| `GET` | `/api/quizzes/join/:pin` | JWT | Gabung ke sesi kuis Wayground via Join PIN 6-digit (`correctAnswer` disembunyikan bagi `STUDENT`) |
| `POST` | `/api/quizzes` | `LECTURER`, `ADMIN` | Buat kuis baru dengan array `questions` & PIN otomatis |
| `GET` | `/api/quizzes/:id` | JWT | Detail kuis (`correctAnswer` & `explanation` disanitasi untuk `STUDENT`) |
| `POST` | `/api/quizzes/:id/check-answer` | JWT | Validasi jawaban per soal secara server-side + dukungan Immunity |
| `POST` | `/api/quizzes/:id/fifty-fifty` | JWT | Eliminasi opsi salah secara server-side untuk Power-Up 50-50 |
| `POST` | `/api/quizzes/:id/host` | `LECTURER`, `ADMIN` | Buka/perbarui panel Host Live (`STUDENT_PACED` / `INSTRUCTOR_PACED`) |
| `GET` | `/api/quizzes/:id/live-matrix` | `LECTURER`, `ADMIN` | Matriks live peserta × soal pada sesi Wayground |
| `POST` | `/api/quizzes/:id/submit` | JWT | Kirim `{ answers, timeSpentSec, bonusScore, maxStreak, redeemedCount, powerUpsUsed }` -> penilaian otomatis + XP |
| `GET` | `/api/quizzes/:id/analytics` | JWT | Statistik per soal & daftar soal paling banyak dijawab salah |

---

## 5. Gamifikasi & Leaderboard

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/gamification/summary` | JWT | XP, level, streak, & daftar lencana (*badges*) |
| `GET` | `/api/gamification/leaderboard` | JWT | Peringkat (`?scope=global\|course&courseId=`) |
| `POST` | `/api/gamification/battle/finish` | JWT | Catat hasil Battle Quiz 1v1 (`won`, `score`, `courseId`) & klaim XP |

---

## 6. Obrolan & Upload Media

| Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/chat/rooms` | JWT | Daftar ruang chat kelas & pribadi |
| `POST` | `/api/chat/rooms/direct` | JWT | Buka ruang chat pribadi (`{ targetUserId }`) |
| `GET` | `/api/chat/rooms/:id/messages` | JWT | Riwayat pesan (mendukung `?parentMessageId=` untuk thread) |
| `POST` | `/api/chat/rooms/:id/messages` | JWT | Kirim pesan (`TEXT`, `VOICE_NOTE`, `FILE`, `CALL_LOG`) |
| `POST` | `/api/uploads` | JWT | Multipart `file` (maks 15MB, whitelist dokumen/gambar aman/audio/video) -> `{ url, filename, mimeType, size }` |

---

## 7. Kontrak Event Real-Time (Socket.io)

Namespace default (`http://localhost:3000`) — **Wajib menyertakan JWT** via `handshake.auth.token` atau header `Authorization: Bearer <token>`:

### Client -> Server
- `attendance:join_session` — `{ sessionId: string }`
- `chat:join_room` — `{ roomId: string }`
- `chat:typing` — `{ roomId: string, userName: string, isTyping: boolean }`
- `quiz:join_live` — `{ quizId: string }`
- `quiz:join_lobby` — `{ quizId: string, userId?: string, fullName?: string }`
- `quiz:answer_progress` — `{ quizId: string, ... }`
- `quiz:host_control` *(Khusus `LECTURER`/`ADMIN`)* — `{ quizId: string, action: 'start' | 'next_question' | 'end', currentQuestionIndex?: number, pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED' }`
- `battle:join` — `{ battleId: string, userName?: string }`
- `battle:score_update` — `{ battleId: string, userId: string, score: number }`
- `call:signal` — `{ roomId: string, type: 'invite' | 'offer' | 'answer' | 'ice-candidate' | 'hangup', fromUserId?: string, fromUserName?: string, callMode?: 'voice' | 'video', data?: unknown }`

### Server -> Client
- `attendance:checked_in` — dikirim ke room `attendance:<sessionId>` dengan objek `AttendanceRecord` terbaru.
- `chat:new_message` — dikirim ke room `chat:<roomId>` dengan objek `ChatMessage` terbaru.
- `chat:typing` — diteruskan ke anggota lain di room `chat:<roomId>`.
- `quiz:leaderboard_update` — dikirim ke room `quiz:<quizId>` saat ada peserta menyelesaikan kuis.
- `call:signal` — diteruskan ke peserta lain di room `chat:<roomId>` untuk negosiasi WebRTC.
