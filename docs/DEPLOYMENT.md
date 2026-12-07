# Panduan Build APK Android (EAS) & Deploy Produksi

Panduan ini mencakup langkah-langkah membangun installer **Android `.apk`** / **`.aab`** dengan **Expo Application Services (EAS)** serta men-deploy backend **NestJS + PostgreSQL + Redis** ke server produksi.

---

## 1. Build Android APK & App Bundle (EAS Build)

Konfigurasi build tersedia pada `apps/mobile/eas.json` dan `apps/mobile/app.json` (`com.smartcampus.estudy`).

### Prasyarat
1. Akun Expo gratis di https://expo.dev.
2. Pastikan URL produksi backend sudah diisi di `apps/mobile/eas.json` bagian `build.preview.env` dan `build.production.env`:
   - `EXPO_PUBLIC_API_URL=https://api-kampus-anda.com/api`
   - `EXPO_PUBLIC_SOCKET_URL=https://api-kampus-anda.com`

### Langkah Build APK (Beta Testing di HP Android)
```powershell
cd apps/mobile
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```
Setelah selesai, EAS akan memberikan tautan unduhan file **`.apk`** yang bisa langsung diinstal ke perangkat Android mahasiswa/dosen untuk pengujian QR Code & GPS nyata.

### Langkah Build Play Store (`.aab`) & iOS (`.ipa`)
```powershell
# Android App Bundle (.aab)
npx eas-cli build --platform android --profile production

# iOS (.ipa)
npx eas-cli build --platform ios --profile production
```

---

## 2. Deploy Backend Produksi (VPS / Server Kampus)

Gunakan `docker-compose.prod.yml` untuk menjalankan PostgreSQL 16, Redis 7, NestJS API, dan **Caddy** (reverse proxy HTTPS otomatis + dukungan WebSocket Socket.io) secara persisten.

### Langkah Deploy di VPS Linux
1. Salin `.env.production.example` menjadi `.env` lalu isi kredensial aman serta `API_DOMAIN`:
   ```bash
   cp .env.production.example .env
   # Ubah POSTGRES_PASSWORD dan JWT_SECRET dengan nilai acak (mis. openssl rand -hex 32)
   ```
2. Jalankan stack produksi:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env up -d --build
   ```
3. Isi data awal (opsional untuk demo):
   ```bash
   docker exec -it smartcampus-api-prod npx prisma db seed
   ```
4. **HTTPS & WebSocket Otomatis:** Caddy sudah disertakan di dalam `docker-compose.prod.yml` (`deploy/Caddyfile`), sehingga Anda tidak perlu memasang atau mengatur Nginx secara manual untuk TLS Let's Encrypt maupun header `Upgrade`/`Connection` WebSocket Socket.io.

---

## 3. Deploy 100% Gratis Tanpa Kartu Kredit (Render Free + Neon/Supabase + Upstash)

Opsi ini menjalankan backend NestJS + Socket.io di **Render Free Web Service** tanpa memerlukan kartu kredit sama sekali.

> [!NOTE]
> Pada paket **Render Free**, service akan otomatis *sleep* setelah 15 menit tidak ada aktivitas (*cold start* sekitar 30–50 detik pada request pertama), dan disk lokal bersifat *ephemeral*. Oleh karena itu, database diletakkan di **Neon/Supabase** dan upload file diarahkan ke **Supabase Storage**.

### 1. Siapkan Database PostgreSQL Gratis
Pilih salah satu layanan berikut (keduanya tanpa kartu kredit):
- **Neon (Direkomendasikan):** Buat proyek baru di https://neon.tech -> salin **Connection String** PostgreSQL (`postgresql://...?sslmode=require`). Data tidak terhapus dan tidak di-*pause* permanen saat idle.
- **Supabase:** Buat proyek di https://supabase.com -> buka **Project Settings -> Database** -> salin URI PostgreSQL. *(Catatan: proyek Supabase gratis akan otomatis di-*pause* jika tidak ada aktivitas selama 7 hari, dan dapat diaktifkan kembali dari dashboard).*

### 2. Siapkan Storage File Persisten (Supabase Storage)
Agar file materi dan *voice note* tidak hilang saat container Render restart:
1. Buat proyek gratis di https://supabase.com (bisa memakai proyek yang sama dengan database).
2. Buka menu **Storage -> Create a new bucket**, beri nama `smart-campus-uploads`, lalu aktifkan opsi **Public bucket**.
3. Buka **Project Settings -> API Keys**, lalu salin:
   - **Project URL** -> untuk `SUPABASE_URL`
   - **Secret key** (`sb_secret_...`, atau pada tab Legacy API Keys: **`service_role`**) -> untuk `SUPABASE_SECRET_KEY` (atau `SUPABASE_SERVICE_ROLE_KEY`)

*(Catatan: Jangan gunakan `Publishable key` / `anon` untuk backend upload karena ditolak oleh RLS default Supabase Storage. Jika `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` dikosongkan, API otomatis menyimpan file ke disk lokal `/uploads/`, namun file akan terhapus setiap kali container Render restart).*

### 3. Siapkan Redis Gratis (Opsional)
- Daftar gratis di https://upstash.com -> buat database Redis -> salin URL TLS (`rediss://default:...@....upstash.io:6379`) untuk `REDIS_URL`.
- **Atau kosongkan `REDIS_URL`**: backend otomatis memakai *in-memory fallback* di [redis.service.ts](../apps/api/src/redis/redis.service.ts) selama berjalan di 1 instance.

### 4. Deploy ke Render.com via Blueprint (`render.yaml`)
File `render.yaml` sudah dikonfigurasi dengan `plan: free`:
1. Push kode proyek Anda ke GitHub.
2. Buka dashboard https://dashboard.render.com -> **New + -> Blueprint** -> pilih repositori Anda.
3. Saat diminta mengisi *Environment Variables* (`sync: false`):
   - `DATABASE_URL`: tempel connection string **pooled** (`-pooler`) Neon / Supabase untuk trafik query aplikasi.
   - `DATABASE_URL_UNPOOLED`: tempel connection string **direct** (tanpa `-pooler`) Neon / Supabase untuk `prisma db push` / migrasi.
   - `REDIS_URL`: tempel URL `rediss://...` Upstash (atau kosongkan).
   - `CORS_ORIGINS`: kosongkan (agar aplikasi mobile diizinkan).
   - `SUPABASE_URL`: tempel Project URL Supabase.
   - `SUPABASE_SECRET_KEY`: tempel Secret key (`sb_secret_...` atau `service_role`) Supabase.
4. Tunggu proses build Docker selesai dan status berubah menjadi **Live** (healthcheck `/api/health`).
5. *(Opsional)* Isi data demo lewat **Shell** di dashboard Render (atau jalankan lokal dengan `DATABASE_URL` mengarah ke Neon/Supabase):
   ```bash
   npx prisma db seed
   ```

### 5. Hubungkan Aplikasi Mobile
Salin URL publik Render Anda (mis. `https://smart-campus-api.onrender.com`) ke `apps/mobile/eas.json` pada profil `preview` dan `production`:
- `EXPO_PUBLIC_API_URL`: `https://<nama-service>.onrender.com/api`
- `EXPO_PUBLIC_SOCKET_URL`: `https://<nama-service>.onrender.com`

Setelah itu build APK Android sesuai panduan pada **Bagian 1**.

---

## 4. Deploy Gratis di Oracle Cloud Always Free (Rekomendasi)

Opsi ini menjalankan seluruh backend (`PostgreSQL 16 + Redis 7 + NestJS API + Socket.io + Caddy HTTPS`) 24/7 tanpa *cold start* dengan biaya Rp0.

### 1. Buat Akun Oracle Cloud
- Daftar di https://cloud.oracle.com (Oracle Cloud Free Tier).
- Diperlukan kartu debit/kredit berlogo Visa/Mastercard **hanya untuk verifikasi identitas** (tidak ada tagihan selama Anda hanya memakai resource berlabel **Always Free Eligible**).

### 2. Buat Compute Instance (VPS)
- Masuk ke menu **Compute -> Instances -> Create Instance**.
- **Image:** Pilih **Canonical Ubuntu 22.04** atau **24.04**.
- **Shape (pilih yang berlabel Always Free Eligible):**
  - Direkomendasikan: `VM.Standard.A1.Flex` (ARM Ampere, misalnya **2 OCPU & 12 GB RAM**).
  - Alternatif (jika kapasitas ARM di region sedang penuh): `VM.Standard.E2.1.Micro` (AMD, 1 GB RAM — skrip setup otomatis membuat swap 2 GB).
- **Networking:** Pastikan **Assign a public IPv4 address** aktif.
- **SSH Keys:** Unggah public key SSH Anda (atau buat pasangan key baru dan simpan private key `.key` dengan aman).

### 3. Buka Port HTTP & HTTPS di VCN Security List
- Buka halaman detail instance -> klik **Subnet** -> klik **Default Security List**.
- Tambahkan **Ingress Rules** berikut:
  - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `80`
  - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `443`
  - Source CIDR `0.0.0.0/0`, IP Protocol **UDP**, Destination Port Range `443`

### 4. SSH ke VPS & Jalankan Skrip Setup Awal
```bash
ssh ubuntu@<IP_PUBLIK_VPS>
git clone <URL_REPOSITORI_ANDA> smart-campus
cd smart-campus
bash scripts/vps-setup.sh
```
*(Jika tidak memakai `git clone`, Anda bisa mengunggah folder proyek lewat `scp` atau `rsync`).*
Setelah `vps-setup.sh` selesai, **logout lalu SSH ulang** agar hak akses grup `docker` aktif.

### 5. Isi `.env` dan Jalankan Deploy
```bash
cp .env.production.example .env
nano .env
```
Isi bagian penting berikut:
- `API_DOMAIN`: gunakan domain Anda sendiri yang sudah diarahkan ke IP VPS, atau tanpa domain berbayar gunakan `api.<IP-dengan-tanda-strip>.sslip.io` (contoh `api.123-45-67-89.sslip.io`) / subdomain gratis DuckDNS.
- `ACME_EMAIL`: email aktif untuk sertifikat Let's Encrypt.
- `POSTGRES_PASSWORD` & `JWT_SECRET`: buat nilai acak dengan `openssl rand -hex 32`.

Lalu jalankan deploy:
```bash
bash scripts/deploy.sh
```

### 6. Isi Data Awal / Seed (Opsional)
```bash
docker exec -it smartcampus-api-prod npx prisma db seed
```

### 7. Verifikasi Layanan & HTTPS
Buka `https://<API_DOMAIN>/api/docs` di browser. Jika halaman Swagger UI muncul dengan gembok HTTPS valid, backend dan Socket.io sudah siap digunakan.

### 8. Perbarui URL Produksi Aplikasi Mobile & Build APK
Ubah `EXPO_PUBLIC_API_URL` dan `EXPO_PUBLIC_SOCKET_URL` di `apps/mobile/eas.json` (profil `preview` dan `production`) menjadi:
- `EXPO_PUBLIC_API_URL`: `https://<API_DOMAIN>/api`
- `EXPO_PUBLIC_SOCKET_URL`: `https://<API_DOMAIN>`

Setelah itu jalankan build APK sesuai panduan pada **Bagian 1**.

### 9. Backup Otomatis Database (Cron Job)
Jalankan `crontab -e` di VPS dan tambahkan jadwal backup harian (contoh pukul 02:00):
```cron
0 2 * * * cd /home/ubuntu/smart-campus && bash scripts/backup-db.sh >> backups/backup.log 2>&1
```
File backup `.sql.gz` disimpan di folder `backups/` dan otomatis dibersihkan jika lebih dari 7 hari.

### 10. Troubleshooting Umum
- **Sertifikat HTTPS gagal terbit:** Pastikan `API_DOMAIN` sudah mengarah ke IP publik VPS (`dig +short <API_DOMAIN>`), serta port `80` (TCP) dan `443` (TCP/UDP) terbuka baik di **VCN Security List** maupun **iptables** VPS (`scripts/vps-setup.sh`).
- **Error `libssl` pada Prisma di Alpine/ARM:** Pastikan build ulang image API tanpa cache dengan `docker compose -f docker-compose.prod.yml build --no-cache api`.
- **Memantau log real-time:**
  ```bash
  docker compose -f docker-compose.prod.yml logs -f api caddy
  ```

### 11. Peringatan Kebijakan Idle Always Free Oracle Cloud
> [!WARNING]
> Oracle Cloud berhak menghentikan atau mengklaim ulang (*reclaim*) instance Always Free jika pemakaian CPU, jaringan, dan memori sangat rendah (idle) selama 7 hari berturut-turut. Pastikan aplikasi tetap aktif digunakan secara berkala, atau pertimbangkan upgrade akun ke *Pay-As-You-Go* (tetap gratis Rp0 selama penggunaan berada di dalam batas kuota Always Free).

---

## 5. Deploy Gratis Tanpa Kartu Kredit di Koyeb (Free Tier)

Opsi ini cocok sebagai alternatif Render tanpa kartu kredit (1 Web Service gratis, 512 MB RAM, 0.1 vCPU, mendukung Docker & WebSocket, *scale-to-zero* setelah ~1 jam tidak ada trafik).

### 1. Buat Service Baru di Koyeb
1. Masuk ke https://app.koyeb.com (login dengan GitHub, tanpa kartu kredit).
2. Klik **Create Web Service -> GitHub**, lalu pilih repositori Anda (branch `main`).
3. Pada bagian **Builder**, pilih **Dockerfile**:
   - **Dockerfile location:** `apps/api/Dockerfile`
   - **Work directory (build context):** `apps/api`
4. Pada bagian **Instance**: pilih **Free** (512 MB RAM / 0.1 vCPU).

### 2. Atur Port & Health Check
- **Exposed ports:** Port `3000`, Protocol `HTTP` (`/`).
- **Health checks:** Pilih `HTTP` pada path `/api/health` (Port `3000`).

### 3. Isi Environment Variables
Masukkan variabel berikut di menu **Environment variables** Koyeb:
- `NODE_ENV=production`
- `PORT=3000`
- `JWT_SECRET=<string acak 64 karakter hex>`
- `JWT_EXPIRES_IN=7d`
- `DATABASE_URL=<connection string pooled (-pooler) Neon>`
- `DATABASE_URL_UNPOOLED=<connection string direct (tanpa -pooler) Neon>`
- `SUPABASE_URL=https://<project-ref>.supabase.co`
- `SUPABASE_SECRET_KEY=<sb_secret_... atau service_role key>`
- `SUPABASE_STORAGE_BUCKET=smart-campus-uploads`
- `SKIP_DB_PUSH=true` *(opsional, disarankan bila skema sudah di-push ke Neon agar cold start lebih cepat)*
- *(Opsional)* `REDIS_URL=<URL rediss://... Upstash>` — kosongkan untuk memakai *in-memory fallback*.

### 4. Deploy & Hubungkan ke Aplikasi Mobile
1. Klik **Deploy** dan tunggu status service menjadi **Healthy**.
2. Uji URL publik Koyeb di browser: `https://<nama-app>.koyeb.app/api/docs`.
3. Perbarui `EXPO_PUBLIC_API_URL` (`https://<nama-app>.koyeb.app/api`) dan `EXPO_PUBLIC_SOCKET_URL` (`https://<nama-app>.koyeb.app`) di `apps/mobile/eas.json`, lalu build APK Android sesuai **Bagian 1**.
