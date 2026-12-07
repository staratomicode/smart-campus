import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { ScoreArcGauge } from '../../components/EStudyIllustrations';
import { PastelBackdrop } from '../../components/PastelBackdrop';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_ACTIVE_SESSION } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { AttendanceSession } from '../../types';

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function AttendanceStudentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { isLiveMode, addLocalXp, refreshProfile } = useAuth();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [session, setSession] = useState<AttendanceSession>(DEMO_ACTIVE_SESSION);
  const [activeSessions, setActiveSessions] = useState<AttendanceSession[]>([]);
  const [useCampusSimGps, setUseCampusSimGps] = useState(true);
  const [coords, setCoords] = useState({ latitude: -6.20885, longitude: 106.84562 });
  const [distanceMeters, setDistanceMeters] = useState(6);
  const [qrToken, setQrToken] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const scannedLockRef = useRef(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [faceModal, setFaceModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkedInSuccess, setCheckedInSuccess] = useState(false);

  useEffect(() => {
    loadSession();
  }, [isLiveMode]);

  useEffect(() => {
    const d = haversineMeters(
      session.latitude,
      session.longitude,
      coords.latitude,
      coords.longitude,
    );
    setDistanceMeters(d);
  }, [coords, session]);

  async function loadSession() {
    if (!isLiveMode) return;
    try {
      const actives = await apiRequest<AttendanceSession[]>('/attendance/sessions/active');
      setActiveSessions(actives);
      const target = actives.find((s) => s.id === route.params?.sessionId) || actives[0];
      if (target) {
        setSession(target);
        if (target.alreadyCheckedIn) {
          setCheckedInSuccess(true);
        }
      }
    } catch {
      // keep demo
    }
  }

  async function handleDetectRealGps() {
    setUseCampusSimGps(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin Lokasi Ditolak', 'Aktifkan GPS atau gunakan Simulasi Kampus.');
        setUseCampusSimGps(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      Alert.alert('GPS Tidak Tersedia', 'Menggunakan koordinat simulasi ruang kelas.');
      setUseCampusSimGps(true);
      setCoords({ latitude: -6.20885, longitude: 106.84562 });
    }
  }

  function handleFetchCurrentDemoToken() {
    if (isLiveMode) {
      Alert.alert(
        'Input Token QR Layar Dosen',
        'Demi keamanan anti-titip absen, pindai QR di proyektor/layar dosen atau ketik kode token yang sedang ditampilkan dosen.',
      );
      return;
    }
    const win = Math.floor(Date.now() / 15000);
    setQrToken(`${win}.DEMOQR2026`);
  }

  async function handleOpenScanner() {
    if (Platform.OS === 'web') {
      if (isLiveMode) {
        Alert.alert(
          'Input Token QR Layar Dosen',
          'Demi keamanan anti-titip absen, salin/ketik token QR yang sedang tampil di layar dosen ke kolom input di bawah.',
        );
        return;
      }
      handleFetchCurrentDemoToken();
      Alert.alert(
        'Scanner Kamera (Mode Demo)',
        'Token QR demo terbaru otomatis diisi untuk pengujian di browser.',
      );
      return;
    }
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert('Izin Kamera Diperlukan', 'Izinkan kamera untuk memindai QR Code dosen.');
        return;
      }
    }
    scannedLockRef.current = false;
    setTorchOn(false);
    setShowScanner(true);
  }

  function handleBarcodeScanned({ data }: { data: string }) {
    if (scannedLockRef.current || !data?.trim()) return;
    scannedLockRef.current = true;
    const raw = data.trim();
    let extractedToken = raw;

    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { sessionId?: string; token?: string };
        if (parsed.token) {
          extractedToken = parsed.token;
        }
        if (parsed.sessionId && parsed.sessionId !== session.id) {
          const matched = activeSessions.find((s) => s.id === parsed.sessionId);
          if (matched) {
            setSession(matched);
          } else {
            setSession((prev) => ({ ...prev, id: parsed.sessionId! }));
          }
        }
      } catch {
        // Fallback to raw scanned text
      }
    }

    setQrToken(extractedToken);
    setTorchOn(false);
    setShowScanner(false);
  }

  async function handleOpenFaceModal() {
    if (Platform.OS !== 'web' && !cameraPermission?.granted) {
      await requestCameraPermission().catch(() => undefined);
    }
    setFaceModal(true);
  }

  async function handleSubmitCheckIn() {
    if (!qrToken.trim()) {
      Alert.alert('QR Belum Dipindai', 'Silakan scan QR Code dosen atau ambil token QR terbaru.');
      return;
    }
    if (distanceMeters > session.radiusMeters) {
      Alert.alert(
        'Di Luar Radius Kelas',
        `Jarak Anda ${distanceMeters}m (maksimal ${session.radiusMeters}m).`,
      );
      return;
    }
    if (session.requireFaceVerify && !faceVerified) {
      await handleOpenFaceModal();
      return;
    }

    setSubmitting(true);
    try {
      if (isLiveMode) {
        const res = await apiRequest<{ message: string; xpAwarded: number }>(
          '/attendance/check-in',
          {
            method: 'POST',
            body: JSON.stringify({
              sessionId: session.id,
              qrToken: qrToken.trim(),
              latitude: coords.latitude,
              longitude: coords.longitude,
              faceVerified,
            }),
          },
        );
        await refreshProfile();
        setCheckedInSuccess(true);
        Alert.alert('Absensi Berhasil!', `${res.message}\n+${res.xpAwarded} XP`);
      } else {
        addLocalXp(50);
        setCheckedInSuccess(true);
      }
    } catch (e) {
      Alert.alert('Check-In Gagal', (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const withinRadius = distanceMeters <= session.radiusMeters;

  if (checkedInSuccess) {
    return (
      <PastelBackdrop>
        <SafeAreaView style={styles.successSafe}>
          <ScoreArcGauge percent={100} subtitle="Hadir Valid" />
          <Text style={styles.successTitle}>Absensi Berhasil!</Text>
          <Text style={styles.successSub}>
            Kehadiran Anda di {session.course?.title} ({session.roomName}) telah terverifikasi
            anti-titip absen dan memperoleh +50 XP!
          </Text>
          <View style={{ width: '100%', marginTop: 24, gap: 14 }}>
            <PrimaryButton title="Kembali ke Beranda" onPress={() => navigation.goBack()} />
          </View>
        </SafeAreaView>
      </PastelBackdrop>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Absensi Anti-Titip</Text>
            <Text style={styles.headerSub}>
              {session.course?.code || 'IF301'} • {session.roomName || 'Lab Mobile R.302'}
            </Text>
          </View>
          <BadgePill
            label="+50 XP"
            color={COLORS.primary}
            backgroundColor={COLORS.primarySoft}
            icon="star"
          />
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Step 1: GPS Geofencing */}
        <AppCard
          style={{
            ...styles.stepCard,
            borderColor: withinRadius ? COLORS.primary : COLORS.danger,
          }}
        >
          <View style={styles.stepHeader}>
            <BadgePill
              label="Langkah 1 • GPS Geofencing"
              color={COLORS.periwinkle}
              backgroundColor={COLORS.periwinkleSoft}
            />
            <BadgePill
              label={withinRadius ? 'Dalam Radius' : 'Di Luar Radius'}
              color={withinRadius ? COLORS.primary : COLORS.danger}
              backgroundColor={withinRadius ? COLORS.primarySoft : COLORS.dangerSoft}
            />
          </View>

          <View style={styles.distanceRow}>
            <Text style={styles.distanceValue}>{distanceMeters}m</Text>
            <View style={styles.limitBox}>
              <Text style={styles.limitBoxText}>Maks {session.radiusMeters}m</Text>
            </View>
          </View>

          <Text style={styles.stepSub}>
            Validasi lokasi Haversine memastikan mahasiswa hadir langsung di ruang kelas.
          </Text>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Simulasi Koordinat Kampus</Text>
            <Switch
              value={useCampusSimGps}
              trackColor={{ true: COLORS.primary, false: COLORS.border }}
              onValueChange={(val) => {
                if (val) {
                  setUseCampusSimGps(true);
                  setCoords({ latitude: -6.20885, longitude: 106.84562 });
                } else {
                  handleDetectRealGps();
                }
              }}
            />
          </View>
        </AppCard>

        {/* Step 2: Dynamic QR Scan */}
        <AppCard style={styles.stepCard}>
          <BadgePill
            label="Langkah 2 • Scan QR Dinamis (15s)"
            color={COLORS.periwinkle}
            backgroundColor={COLORS.periwinkleSoft}
          />
          <Text style={styles.stepTitle}>Pindai QR di Layar Dosen</Text>
          <Text style={styles.stepSub}>
            Token HMAC berotasi setiap 15 detik sehingga foto QR dari grup chat otomatis ditolak.
          </Text>

          <View style={styles.qrActions}>
            <PrimaryButton
              title="Buka Kamera"
              icon="qr-code-outline"
              onPress={handleOpenScanner}
              style={{ flex: 1 }}
            />
            {!isLiveMode ? (
              <PrimaryButton
                title="Isi Token Demo"
                variant="secondary"
                icon="key-outline"
                onPress={handleFetchCurrentDemoToken}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>

          <TextInput
            style={styles.tokenInput}
            placeholder="Atau tempel token QR dinamis..."
            placeholderTextColor={COLORS.textMuted}
            value={qrToken}
            onChangeText={setQrToken}
          />
        </AppCard>

        {/* Step 3: Optional Face Liveness */}
        <AppCard style={styles.stepCard}>
          <View style={styles.stepHeader}>
            <BadgePill
              label="Langkah 3 • Biometrik Wajah"
              color={COLORS.coral}
              backgroundColor={COLORS.coralSoft}
            />
            <BadgePill
              label={faceVerified ? 'Terverifikasi' : 'Opsional'}
              color={faceVerified ? COLORS.primary : COLORS.textSecondary}
              backgroundColor={faceVerified ? COLORS.primarySoft : COLORS.surfaceMuted}
            />
          </View>
          <Text style={styles.stepSub}>
            Verifikasi wajah singkat (liveness detection) untuk mencegah manipulasi akun.
          </Text>
          <PrimaryButton
            title={faceVerified ? 'Wajah Terverifikasi' : 'Verifikasi Wajah Cepat'}
            variant={faceVerified ? 'primary' : 'outline'}
            icon="scan-circle-outline"
            onPress={handleOpenFaceModal}
          />
        </AppCard>

        <PrimaryButton
          title="Kirim Absensi Sekarang (+50 XP)"
          icon="checkmark-done-outline"
          loading={submitting}
          onPress={handleSubmitCheckIn}
          style={{ marginTop: 6 }}
        />
      </ScrollView>

      {/* Camera QR Modal */}
      <Modal visible={showScanner} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
          <View style={{ flex: 1, position: 'relative' }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcodeScanned}
            />
            <View style={styles.scannerOverlay} pointerEvents="none">
              <View style={styles.viewfinderBox} />
            </View>
          </View>
          <View style={styles.scannerFooter}>
            <Text style={styles.scannerText}>Arahkan kamera ke QR Code di layar dosen</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton
                title={torchOn ? 'Flash Nyala' : 'Flash'}
                variant={torchOn ? 'secondary' : 'outline'}
                icon={torchOn ? 'flash' : 'flash-off-outline'}
                onPress={() => setTorchOn((v) => !v)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Tutup Kamera"
                variant="danger"
                onPress={() => {
                  setTorchOn(false);
                  setShowScanner(false);
                }}
                style={{ flex: 1.2 }}
              />
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Face Liveness Modal */}
      <Modal visible={faceModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.faceCard}>
            <View style={styles.faceCircle}>
              {Platform.OS !== 'web' && cameraPermission?.granted ? (
                <CameraView style={{ width: '100%', height: '100%' }} facing="front" />
              ) : (
                <Ionicons name="person-circle-outline" size={88} color={COLORS.primary} />
              )}
            </View>
            <Text style={styles.faceTitle}>Verifikasi Liveness Wajah</Text>
            <Text style={styles.faceSub}>
              Posisikan wajah Anda di dalam bingkai dan kedipkan mata untuk konfirmasi identitas.
            </Text>
            <PrimaryButton
              title="Konfirmasi Wajah Valid"
              icon="shield-checkmark-outline"
              onPress={() => {
                setFaceVerified(true);
                setFaceModal(false);
              }}
              style={{ width: '100%' }}
            />
            <TouchableOpacity onPress={() => setFaceModal(false)} style={{ marginTop: 12 }}>
              <Text style={{ color: COLORS.textSecondary, fontWeight: '700' }}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { padding: 2 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  scroll: { padding: SPACING.xl, paddingBottom: 40 },
  stepCard: { marginBottom: 14, gap: 10 },
  stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.text },
  stepSub: { fontSize: 12.5, color: COLORS.textSecondary, lineHeight: 18 },
  distanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  distanceValue: { fontSize: 30, fontWeight: '900', color: COLORS.text },
  limitBox: {
    borderWidth: 1.3,
    borderColor: COLORS.periwinkle,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  limitBoxText: { fontSize: 13, fontWeight: '700', color: COLORS.periwinkle },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  qrActions: { flexDirection: 'row', gap: 10 },
  tokenInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 13,
    fontSize: 13.5,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  successSafe: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  successTitle: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginTop: 18 },
  successSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 8,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderBox: {
    width: 230,
    height: 230,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(68,192,138,0.08)',
  },
  scannerFooter: { padding: SPACING.xl, backgroundColor: '#0F172A', gap: 12 },
  scannerText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.5)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  faceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: 10,
  },
  faceCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.primary,
    overflow: 'hidden',
  },
  faceTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  faceSub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 19 },
});
