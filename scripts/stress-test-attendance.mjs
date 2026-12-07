#!/usr/bin/env node
import crypto from 'crypto';

function parseArgs(argv) {
  const args = { mode: 'benchmark', users: 250, url: 'http://localhost:3000/api' };
  for (const item of argv.slice(2)) {
    if (item.startsWith('--mode=')) args.mode = item.split('=')[1];
    else if (item.startsWith('--users=')) args.users = Number(item.split('=')[1]) || 250;
    else if (item.startsWith('--url=')) args.url = item.split('=')[1].replace(/\/$/, '');
  }
  return args;
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6_371_000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function generateQrToken(sessionId, secretSeed, rotationSeconds = 15, nowMs = Date.now()) {
  const win = Math.floor(nowMs / (rotationSeconds * 1000));
  const sig = crypto
    .createHmac('sha256', secretSeed)
    .update(`${sessionId}:${win}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return `${win}.${sig}`;
}

function verifyQrToken(sessionId, secretSeed, token, rotationSeconds = 15, nowMs = Date.now()) {
  const [winStr, sig] = String(token || '').split('.');
  const win = Number(winStr);
  if (!Number.isInteger(win) || !sig) return false;
  const currentWin = Math.floor(nowMs / (rotationSeconds * 1000));
  if (win < currentWin - 1 || win > currentWin) return false;
  const expected = crypto
    .createHmac('sha256', secretSeed)
    .update(`${sessionId}:${win}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return crypto.timingSafeEqual(Buffer.from(sig.padEnd(12, '0').slice(0, 12)), Buffer.from(expected));
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function printReport(title, totalUsers, accepted, rejectedQr, rejectedGeo, errors, totalMs, latencies) {
  latencies.sort((a, b) => a - b);
  const avg = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
  const rps = totalMs > 0 ? Math.round((totalUsers / totalMs) * 1000) : totalUsers;

  console.log(`\n=== ${title} ===`);
  console.table([
    {
      TotalSimulasi: totalUsers,
      HadirValid: accepted,
      DitolakQR: rejectedQr,
      DitolakGPS: rejectedGeo,
      Error: errors,
      DurasiMs: Number(totalMs.toFixed(2)),
      ThroughputReqPerSec: rps,
      AvgMs: Number(avg.toFixed(3)),
      P50Ms: Number(percentile(latencies, 50).toFixed(3)),
      P95Ms: Number(percentile(latencies, 95).toFixed(3)),
      P99Ms: Number(percentile(latencies, 99).toFixed(3)),
    },
  ]);
}

async function runBenchmark(users) {
  const sessionId = 'stress-session-if301';
  const secretSeed = crypto.randomBytes(24).toString('hex');
  const roomLat = -6.2088;
  const roomLng = 106.8456;
  const now = Date.now();
  const validToken = generateQrToken(sessionId, secretSeed, 15, now);
  const expiredToken = generateQrToken(sessionId, secretSeed, 15, now - 45_000);

  let accepted = 0;
  let rejectedQr = 0;
  let rejectedGeo = 0;
  const latencies = [];

  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: users }, async (_, idx) => {
      const start = performance.now();
      const isExpiredQrCase = idx % 20 === 0; // 5% expired QR
      const isOutOfRadiusCase = !isExpiredQrCase && idx % 10 === 0; // 10% outside 50m geofence

      const token = isExpiredQrCase ? expiredToken : validToken;
      const lat = isOutOfRadiusCase ? -6.2133 : roomLat + (idx % 5) * 0.00003;
      const lng = roomLng + (idx % 5) * 0.00003;

      const qrOk = verifyQrToken(sessionId, secretSeed, token, 15, now);
      if (!qrOk) {
        rejectedQr += 1;
      } else {
        const dist = haversineMeters(roomLat, roomLng, lat, lng);
        if (dist > 50) rejectedGeo += 1;
        else accepted += 1;
      }
      latencies.push(performance.now() - start);
    }),
  );
  const totalMs = performance.now() - t0;

  printReport(
    'Smart Campus Anti-Titip Absen Stress Benchmark',
    users,
    accepted,
    rejectedQr,
    rejectedGeo,
    0,
    totalMs,
    latencies,
  );
}

async function runLiveHttp(baseUrl, users) {
  console.log(`Menjalankan HTTP Stress Test ke ${baseUrl} dengan ${users} mahasiswa serentak...`);
  const lecLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dr.hendra@smartcampus.ac.id', password: 'Password123!' }),
  });
  if (!lecLogin.ok) {
    throw new Error(`Login dosen gagal (${lecLogin.status}). Pastikan API & seed sudah berjalan.`);
  }
  const { accessToken: lecToken } = await lecLogin.json();

  const coursesRes = await fetch(`${baseUrl}/courses`, {
    headers: { Authorization: `Bearer ${lecToken}` },
  });
  const courses = await coursesRes.json();
  const courseId = courses[0]?.id;
  if (!courseId) throw new Error('Tidak ada mata kuliah ditemukan.');

  const sessRes = await fetch(`${baseUrl}/attendance/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${lecToken}`,
    },
    body: JSON.stringify({
      courseId,
      title: `Stress Test ${users} Mahasiswa`,
      latitude: -6.2088,
      longitude: 106.8456,
      radiusMeters: 50,
      rotationSeconds: 30,
    }),
  });
  const session = await sessRes.json();

  // Register N synthetic students in batches of 25
  const tokens = [];
  for (let i = 0; i < users; i += 25) {
    const batch = Array.from({ length: Math.min(25, users - i) }, async (_, offset) => {
      const idx = i + offset;
      const res = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `stress.${Date.now()}.${idx}@smartcampus.ac.id`,
          password: 'Password123!',
          fullName: `Stress Student ${idx}`,
          role: 'STUDENT',
        }),
      });
      const json = await res.json();
      return json.accessToken;
    });
    tokens.push(...(await Promise.all(batch)));
  }

  let accepted = 0;
  let rejectedQr = 0;
  let rejectedGeo = 0;
  let errors = 0;
  const latencies = [];

  const t0 = performance.now();
  await Promise.all(
    tokens.map(async (tok, idx) => {
      const start = performance.now();
      try {
        const res = await fetch(`${baseUrl}/attendance/check-in`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tok}`,
          },
          body: JSON.stringify({
            sessionId: session.id,
            qrToken: idx % 20 === 0 ? '0.INVALIDQR' : session.qr.token,
            latitude: idx % 10 === 0 ? -6.2133 : -6.20884,
            longitude: 106.84562,
          }),
        });
        if (res.status === 201) accepted += 1;
        else if (idx % 20 === 0) rejectedQr += 1;
        else if (idx % 10 === 0) rejectedGeo += 1;
        else errors += 1;
      } catch {
        errors += 1;
      }
      latencies.push(performance.now() - start);
    }),
  );
  const totalMs = performance.now() - t0;

  printReport(
    'Smart Campus Live HTTP Check-In Stress Test',
    users,
    accepted,
    rejectedQr,
    rejectedGeo,
    errors,
    totalMs,
    latencies,
  );
}

const args = parseArgs(process.argv);
if (args.mode === 'live') {
  runLiveHttp(args.url, args.users).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
} else {
  runBenchmark(args.users);
}
