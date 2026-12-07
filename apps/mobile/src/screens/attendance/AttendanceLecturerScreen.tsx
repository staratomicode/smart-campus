import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ProgressBar } from '../../components/ProgressBar';
import { useAuth } from '../../context/AuthContext';
import {
  DEMO_ACTIVE_SESSION,
  DEMO_ATTENDANCE_RECORDS,
  DEMO_COURSES,
} from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { AttendanceRecord, AttendanceSession } from '../../types';

export function AttendanceLecturerScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { isLiveMode } = useAuth();

  const [session, setSession] = useState<AttendanceSession>(DEMO_ACTIVE_SESSION);
  const [qrValue, setQrValue] = useState<string>(
    JSON.stringify({ sessionId: DEMO_ACTIVE_SESSION.id, token: '100.DEMOQR2026' }),
  );
  const [tokenDisplay, setTokenDisplay] = useState('100.DEMOQR2026');
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [records, setRecords] = useState<AttendanceRecord[]>(DEMO_ATTENDANCE_RECORDS);
  const [requireFace, setRequireFace] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    initSession();
  }, [isLiveMode]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          refreshQr();
          return session.rotationSeconds || 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [session.id, isLiveMode]);

  useEffect(() => {
    if (!isLiveMode || !session.id) return;
    const socket = connectSocket();
    socket.emit('attendance:join_session', { sessionId: session.id });
    const handler = (newRec: AttendanceRecord) => {
      setRecords((prev) => {
        if (prev.some((r) => r.id === newRec.id)) return prev;
        return [newRec, ...prev];
      });
    };
    socket.on('attendance:checked_in', handler);
    return () => {
      socket.off('attendance:checked_in', handler);
    };
  }, [session.id, isLiveMode]);

  async function initSession() {
    if (!isLiveMode) {
      refreshDemoQr();
      return;
    }
    try {
      const targetId = route.params?.sessionId;
      const actives = await apiRequest<AttendanceSession[]>('/attendance/sessions/active');
      const chosen = actives.find((s) => s.id === targetId) || actives[0];
      if (chosen) {
        setSession(chosen);
        await fetchLiveDashboard(chosen.id);
        await fetchLiveQr(chosen.id);
      }
    } catch {
      refreshDemoQr();
    }
  }

  async function fetchLiveDashboard(sessionId: string) {
    try {
      const dash = await apiRequest<{ records: AttendanceRecord[] }>(
        `/attendance/sessions/${sessionId}/live`,
      );
      setRecords(dash.records);
    } catch {
      // ignore
    }
  }

  async function fetchLiveQr(sessionId: string) {
    try {
      const qr = await apiRequest<{ token: string; qrValue: string; expiresInSec: number }>(
        `/attendance/sessions/${sessionId}/qr`,
      );
      setQrValue(qr.qrValue);
      setTokenDisplay(qr.token);
      setSecondsLeft(qr.expiresInSec);
    } catch {
      refreshDemoQr();
    }
  }

  function refreshDemoQr() {
    const win = Math.floor(Date.now() / 15000);
    const tok = `${win}.${(win % 999999).toString(16).toUpperCase().padStart(6, '0')}SC`;
    setTokenDisplay(tok);
    setQrValue(JSON.stringify({ sessionId: session.id, token: tok }));
    setSecondsLeft(15);
  }

  function refreshQr() {
    if (isLiveMode) {
      fetchLiveQr(session.id);
    } else {
      refreshDemoQr();
    }
  }

  async function handleStartNewSession() {
    setCreating(true);
    try {
      if (isLiveMode) {
        const courseId = route.params?.courseId || DEMO_COURSES[0].id;
        const created = await apiRequest<
          AttendanceSession & { qr?: { token: string; qrValue: string; expiresInSec: number } }
        >('/attendance/sessions', {
          method: 'POST',
          body: JSON.stringify({
            courseId,
            title: `Sesi Kuliah Live (${new Date().toLocaleTimeString('id-ID')})`,
            latitude: -6.2088,
            longitude: 106.8456,
            radiusMeters: 50,
            rotationSeconds: 15,
            requireFaceVerify: requireFace,
          }),
        });
        setSession(created);
        if (created.qr) {
          setQrValue(created.qr.qrValue);
          setTokenDisplay(created.qr.token);
          setSecondsLeft(created.qr.expiresInSec);
        }
        setRecords([]);
        Alert.alert('Sesi Dimulai', 'QR Code dinamis dan geofencing 50m telah aktif.');
      } else {
        refreshDemoQr();
        Alert.alert('Mode Demo', 'QR Code dinamis diperbarui.');
      }
    } catch (e) {
      Alert.alert('Gagal', (e as Error).message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>QR Absensi Dosen</Text>
            <Text style={styles.headerSub}>
              {session.course?.code || 'IF301'} • {session.roomName || 'Lab Mobile R.302'}
            </Text>
          </View>
          <BadgePill
            label="LIVE"
            color={COLORS.primary}
            backgroundColor={COLORS.primarySoft}
            icon="radio-outline"
          />
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Boxed Timer & Geofence Counters (matches Test.png Score/Time boxes) */}
        <View style={styles.boxRow}>
          <View>
            <Text style={styles.boxTopLabel}>Hadir Live</Text>
            <View style={styles.periwinkleBox}>
              <Text style={styles.periwinkleBoxVal}>{String(records.length).padStart(2, '0')}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.boxTopLabel}>Rotasi & Radius</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={styles.periwinkleBox}>
                <Text style={styles.periwinkleBoxVal}>{String(secondsLeft).padStart(2, '0')}s</Text>
              </View>
              <View style={styles.periwinkleBox}>
                <Text style={styles.periwinkleBoxVal}>{session.radiusMeters}m</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Dynamic QR Card */}
        <AppCard style={styles.qrCard}>
          <BadgePill
            label={`Rotasi Otomatis ${session.rotationSeconds || 15} Detik`}
            color={COLORS.periwinkle}
            backgroundColor={COLORS.periwinkleSoft}
            icon="shield-checkmark-outline"
          />
          <Text style={styles.sessionTitle}>{session.title}</Text>

          <View style={styles.qrWrapper}>
            <QRCode value={qrValue} size={196} color={COLORS.text} backgroundColor="#FFFFFF" />
          </View>

          <Text style={styles.tokenText}>Token: {tokenDisplay}</Text>

          <ProgressBar
            progress={secondsLeft / (session.rotationSeconds || 15)}
            color={secondsLeft <= 4 ? COLORS.coral : COLORS.primary}
            height={7}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Wajib Verifikasi Wajah (Liveness)</Text>
            <Switch
              value={requireFace}
              onValueChange={setRequireFace}
              trackColor={{ true: COLORS.primary, false: COLORS.border }}
            />
          </View>

          <PrimaryButton
            title="Buat Sesi Absensi Baru"
            icon="refresh-outline"
            loading={creating}
            onPress={handleStartNewSession}
            style={{ marginTop: 6, width: '100%' }}
          />
        </AppCard>

        {/* Live Dashboard */}
        <View style={styles.dashHeader}>
          <Text style={styles.dashTitle}>Daftar Kehadiran Live</Text>
          <BadgePill
            label={`${records.length} Hadir`}
            color={COLORS.primary}
            backgroundColor={COLORS.primarySoft}
          />
        </View>

        {records.map((rec) => (
          <AppCard key={rec.id} style={styles.recordCard}>
            <Avatar name={rec.user?.fullName || 'Mahasiswa'} size={42} color={COLORS.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.recName}>{rec.user?.fullName || 'Mahasiswa'}</Text>
              <Text style={styles.recMeta}>
                NIM {rec.user?.nimOrNip || '-'} • Jarak {Math.round(rec.distanceMeters)}m
                {rec.faceVerified ? ' • Wajah Valid' : ''}
              </Text>
            </View>
            <BadgePill
              label={rec.status === 'PRESENT' ? 'Hadir' : 'Terlambat'}
              color={rec.status === 'PRESENT' ? COLORS.primary : COLORS.coral}
              backgroundColor={rec.status === 'PRESENT' ? COLORS.primarySoft : COLORS.coralSoft}
            />
          </AppCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { padding: 2 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  scroll: { padding: SPACING.xl, paddingBottom: 36 },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  boxTopLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 5 },
  periwinkleBox: {
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1.3,
    borderColor: COLORS.periwinkle,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  periwinkleBoxVal: { fontSize: 16, fontWeight: '700', color: COLORS.periwinkle },
  qrCard: { alignItems: 'center', gap: 10, marginBottom: 20 },
  sessionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginVertical: 4,
  },
  tokenText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.periwinkle,
    backgroundColor: COLORS.periwinkleSoft,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingTop: 6,
  },
  switchLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  dashHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dashTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  recordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
    padding: 13,
  },
  recName: { fontSize: 14.5, fontWeight: '800', color: COLORS.text },
  recMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
});
