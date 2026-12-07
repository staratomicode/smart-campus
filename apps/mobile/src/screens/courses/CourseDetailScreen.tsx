import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { addDemoMaterial, getDemoCourseById } from '../../data/demoStore';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { Course, CourseMaterial, EnrollmentRole, InvitationCode } from '../../types';
import { PickedDocument, pickDocumentFile, uploadAssetToApi } from '../../utils/filePicker';

export function CourseDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user, isLiveMode } = useAuth();
  const initialCourse: Course = route.params?.course;
  const courseId: string = route.params?.courseId || initialCourse?.id;

  const [course, setCourse] = useState<Course>(initialCourse);
  const [tab, setTab] = useState<'materi' | 'absensi' | 'undangan' | 'peserta'>('materi');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [materialModal, setMaterialModal] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matWeek, setMatWeek] = useState('4');
  const [matType, setMatType] = useState<'PDF' | 'SLIDE' | 'VIDEO' | 'LINK'>('PDF');
  const [matUrl, setMatUrl] = useState('');
  const [matFile, setMatFile] = useState<PickedDocument | null>(null);
  const [savingMat, setSavingMat] = useState(false);

  const isLecturerOrAdmin = user?.role === 'LECTURER' || user?.role === 'ADMIN';

  useEffect(() => {
    loadDetail();
  }, [courseId, isLiveMode]);

  async function loadDetail() {
    if (!isLiveMode || !courseId) {
      const local = getDemoCourseById(courseId);
      if (local) setCourse({ ...local });
      return;
    }
    try {
      const detail = await apiRequest<Course>(`/courses/${courseId}`);
      setCourse(detail);
    } catch {
      // keep initialCourse
    }
  }

  async function handlePickMaterialFile() {
    try {
      const picked = await pickDocumentFile();
      if (!picked) {
        return;
      }
      setMatFile(picked);
      const lowerName = picked.name.toLowerCase();
      if (lowerName.endsWith('.ppt') || lowerName.endsWith('.pptx')) {
        setMatType('SLIDE');
      } else if (lowerName.endsWith('.mp4') || lowerName.endsWith('.webm')) {
        setMatType('VIDEO');
      } else {
        setMatType('PDF');
      }
      if (!matTitle.trim()) {
        setMatTitle(picked.name.replace(/\.[^.]+$/, ''));
      }
      setMatUrl(picked.uri);
    } catch (e) {
      Alert.alert('Gagal Memilih File', (e as Error).message);
    }
  }

  async function handleSaveMaterial() {
    if (!matTitle.trim()) {
      Alert.alert('Judul Kosong', 'Judul materi wajib diisi.');
      return;
    }
    setSavingMat(true);
    try {
      let finalUrl = matUrl.trim() || `https://smartcampus.ac.id/materials/${course.code.toLowerCase()}-w${matWeek}.pdf`;
      if (isLiveMode && matFile && (matFile.file || matFile.uri)) {
        finalUrl = await uploadAssetToApi(matFile);
      }

      if (isLiveMode) {
        await apiRequest(`/courses/${course.id}/materials`, {
          method: 'POST',
          body: JSON.stringify({
            title: matTitle.trim(),
            type: matType,
            url: finalUrl,
            weekNumber: Number(matWeek) || 1,
          }),
        });
        await loadDetail();
      } else {
        const newMat: CourseMaterial = {
          id: `mat-${Date.now()}`,
          courseId: course.id,
          title: matTitle.trim(),
          type: matType,
          url: finalUrl,
          weekNumber: Number(matWeek) || 1,
        };
        const updated = addDemoMaterial(course.id, newMat);
        if (updated) setCourse({ ...updated });
      }

      setMaterialModal(false);
      setMatTitle('');
      setMatUrl('');
      setMatFile(null);
      Alert.alert('Materi Ditambahkan', 'Materi baru telah muncul di daftar perkuliahan.');
    } catch (e) {
      Alert.alert('Gagal Menambah Materi', (e as Error).message);
    } finally {
      setSavingMat(false);
    }
  }

  function handleOpenMaterial(m: CourseMaterial) {
    if (m.url.startsWith('blob:') || m.url.startsWith('http://localhost') || m.url.startsWith('https://')) {
      Linking.openURL(m.url).catch(() => {
        Alert.alert(m.title, `Tautan materi: ${m.url}`);
      });
    } else {
      Alert.alert(m.title, `Tipe: ${m.type}\nTautan: ${m.url}`);
    }
  }

  async function handleGenerateInvite(role: EnrollmentRole) {
    setCreatingInvite(true);
    try {
      if (isLiveMode) {
        const inv = await apiRequest<InvitationCode>(`/courses/${course.id}/invitations`, {
          method: 'POST',
          body: JSON.stringify({ role, expiresInHours: 168, maxUses: 60 }),
        });
        await loadDetail();
        Alert.alert('Kode Undangan Dibuat', `Kode: ${inv.code} (Role: ${inv.role})`);
      } else {
        const code = `${course.code.slice(0, 3)}${Math.floor(100 + Math.random() * 900)}`;
        const newInv: InvitationCode = {
          id: `inv-${Date.now()}`,
          code,
          courseId: course.id,
          role,
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
          maxUses: 60,
          usedCount: 0,
          isActive: true,
        };
        setCourse((prev) => ({
          ...prev,
          invitationCodes: [newInv, ...(prev.invitationCodes || [])],
        }));
        Alert.alert('Kode Undangan Dibuat', `Kode: ${code} (Role: ${role})`);
      }
    } catch (e) {
      Alert.alert('Gagal', (e as Error).message);
    } finally {
      setCreatingInvite(false);
    }
  }

  const materials = course?.materials ?? [];
  const invitations = course?.invitationCodes ?? [];
  const enrollments = course?.enrollments ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved Header matching Start Course.png & Ongoing Course Lesson.png */}
      <CurvedHeader>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {course?.title}
          </Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="person-outline" size={14} color={COLORS.periwinkle} />
            <Text style={styles.statText}>
              {course?._count?.enrollments ?? 42} Mahasiswa
            </Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="book-outline" size={14} color={COLORS.periwinkle} />
            <Text style={styles.statText}>{materials.length} Materi</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={[styles.statText, { color: COLORS.text, fontWeight: '700' }]}>
              {course?.credits ?? 3} SKS
            </Text>
          </View>
        </View>

        <View style={styles.lecturerRow}>
          <Text style={styles.codeBold}>{course?.code}</Text>
          <Text style={styles.offeredBy}>
            Pengampu:{' '}
            <Text style={{ color: COLORS.periwinkle, fontWeight: '700' }}>
              {course?.lecturer?.fullName || 'Dr. Hendra Wijaya'}
            </Text>
          </Text>
        </View>
      </CurvedHeader>

      {/* Underline Tab Bar (matches Ongoing Course Lesson.png) */}
      <View style={styles.underlineTabs}>
        {(
          [
            ['materi', 'Materi'],
            ['absensi', 'Absensi'],
            ...(isLecturerOrAdmin ? [['undangan', 'Kode']] : []),
            ['peserta', 'Peserta'],
          ] as Array<[typeof tab, string]>
        ).map(([key, label]) => {
          const active = tab === key;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.underlineTabBtn, active && styles.underlineTabActive]}
              onPress={() => setTab(key)}
            >
              <Text style={[styles.underlineTabText, active && styles.underlineTabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Numbered Lesson Cards 01, 02, 03 (matches Start Course.png) */}
        {tab === 'materi' ? (
          <>
            {isLecturerOrAdmin ? (
              <PrimaryButton
                title="+ Tambah / Upload Materi"
                icon="cloud-upload-outline"
                onPress={() => setMaterialModal(true)}
                style={{ marginBottom: 14 }}
              />
            ) : null}
            {materials.length > 0 ? (
              materials.map((m, idx) => {
                const num = String(idx + 1).padStart(2, '0');
                const isFirst = idx === 0;
                return (
                  <TouchableOpacity
                    key={m.id}
                    activeOpacity={0.85}
                    onPress={() => handleOpenMaterial(m)}
                  >
                    <AppCard
                      style={{
                        ...styles.lessonCard,
                        borderColor: isFirst ? COLORS.periwinkle : COLORS.border,
                      }}
                    >
                      <Text
                        style={[
                          styles.lessonNumber,
                          { color: isFirst ? COLORS.periwinkle : COLORS.text },
                        ]}
                      >
                        {num}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.lessonTitle,
                            { color: isFirst ? COLORS.periwinkle : COLORS.text },
                          ]}
                        >
                          {m.title}
                        </Text>
                        <Text style={styles.lessonMeta}>
                          Minggu {m.weekNumber} • {m.type}
                        </Text>
                      </View>
                      <View style={styles.downloadCircle}>
                        <Ionicons
                          name={m.type === 'VIDEO' ? 'play' : 'arrow-down'}
                          size={14}
                          color={COLORS.textSecondary}
                        />
                      </View>
                    </AppCard>
                  </TouchableOpacity>
                );
              })
            ) : (
              <AppCard>
                <Text style={styles.emptyText}>Belum ada materi pada mata kuliah ini.</Text>
              </AppCard>
            )}
          </>
        ) : null}

        {tab === 'absensi' ? (
          <AppCard style={{ gap: 10 }}>
            <Text style={styles.itemTitle}>Absensi Real-Time {course?.code}</Text>
            <Text style={styles.itemSub}>
              Ruang: {course?.roomName || 'Lab Terpadu'} • Jadwal: {course?.scheduleDay}{' '}
              {course?.scheduleTime}
            </Text>
            <BadgePill
              label="Dynamic QR (15s) + GPS Geofencing (50m)"
              color={COLORS.primary}
              backgroundColor={COLORS.primarySoft}
              icon="shield-checkmark-outline"
            />
          </AppCard>
        ) : null}

        {tab === 'undangan' && isLecturerOrAdmin ? (
          <View style={{ gap: 12 }}>
            <AppCard style={{ gap: 10 }}>
              <Text style={styles.itemTitle}>Buat Kode Undangan Kelas</Text>
              <Text style={styles.itemSub}>
                Berlaku 7 hari dengan pembedaan hak akses otomatis (Mahasiswa / Asisten).
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton
                  title="+ Mahasiswa"
                  loading={creatingInvite}
                  onPress={() => handleGenerateInvite('STUDENT')}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="+ Asisten"
                  variant="secondary"
                  loading={creatingInvite}
                  onPress={() => handleGenerateInvite('ASSISTANT')}
                  style={{ flex: 1 }}
                />
              </View>
            </AppCard>

            {invitations.map((inv) => (
              <AppCard key={inv.id} style={styles.inviteRow}>
                <View>
                  <Text style={styles.inviteCode}>{inv.code}</Text>
                  <Text style={styles.itemSub}>
                    Role: {inv.role} • Terpakai: {inv.usedCount}/{inv.maxUses ?? '∞'}
                  </Text>
                </View>
                <BadgePill
                  label={inv.isActive ? 'Aktif' : 'Nonaktif'}
                  color={inv.isActive ? COLORS.primary : COLORS.danger}
                  backgroundColor={inv.isActive ? COLORS.primarySoft : COLORS.dangerSoft}
                />
              </AppCard>
            ))}
          </View>
        ) : null}

        {tab === 'peserta' ? (
          enrollments.length > 0 ? (
            enrollments.map((en) => (
              <AppCard key={en.id} style={styles.memberRow}>
                <Avatar name={en.user.fullName} size={40} color={COLORS.periwinkle} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{en.user.fullName}</Text>
                  <Text style={styles.itemSub}>{en.user.nimOrNip || 'Mahasiswa'}</Text>
                </View>
                <BadgePill
                  label={en.role}
                  color={COLORS.periwinkle}
                  backgroundColor={COLORS.periwinkleSoft}
                />
              </AppCard>
            ))
          ) : (
            <AppCard style={{ gap: 6 }}>
              <Text style={styles.itemTitle}>
                Dosen Pengampu: {course?.lecturer?.fullName || 'Dr. Hendra Wijaya, M.Kom.'}
              </Text>
              <Text style={styles.itemSub}>
                Total peserta terdaftar: {course?._count?.enrollments ?? 42} mahasiswa.
              </Text>
            </AppCard>
          )
        ) : null}
      </ScrollView>

      {/* Bottom Floating Mint CTA (matches Start Course.png "Buy Now") */}
      <View style={styles.bottomCtaWrap}>
        <PrimaryButton
          title={isLecturerOrAdmin ? 'Buka QR Absensi Kelas' : 'Absen Sekarang'}
          icon={isLecturerOrAdmin ? 'qr-code-outline' : 'scan-outline'}
          onPress={() =>
            navigation.navigate(
              isLecturerOrAdmin ? 'AttendanceLecturer' : 'AttendanceStudent',
              { courseId: course?.id },
            )
          }
        />
      </View>

      {/* Upload / Add Material Modal */}
      <Modal visible={materialModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tambah Materi Kuliah</Text>
              <TouchableOpacity onPress={() => setMaterialModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Judul Materi</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Contoh: Pertemuan 4 — Push Notification"
              placeholderTextColor={COLORS.textMuted}
              value={matTitle}
              onChangeText={setMatTitle}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 0.45 }}>
                <Text style={styles.modalLabel}>Minggu Ke-</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="numeric"
                  value={matWeek}
                  onChangeText={setMatWeek}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalLabel}>Tipe Materi</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {(['PDF', 'SLIDE', 'VIDEO', 'LINK'] as const).map((t) => (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setMatType(t)}
                      style={[
                        styles.typeChip,
                        matType === t && { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: matType === t ? COLORS.primaryDark : COLORS.textSecondary }}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <PrimaryButton
              title={matFile ? `File: ${matFile.name}` : 'Pilih File dari Perangkat'}
              variant="secondary"
              icon="document-attach-outline"
              onPress={handlePickMaterialFile}
              style={{ marginTop: 12 }}
            />

            <Text style={styles.modalLabel}>Atau Tautan URL Materi</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="https://..."
              placeholderTextColor={COLORS.textMuted}
              value={matUrl}
              onChangeText={setMatUrl}
            />

            <PrimaryButton
              title="Simpan Materi"
              icon="checkmark-circle-outline"
              loading={savingMat}
              onPress={handleSaveMaterial}
              style={{ marginTop: 14 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  backBtn: { padding: 2 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '800', color: COLORS.text },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600' },
  lecturerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeBold: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  offeredBy: { fontSize: 12.5, color: COLORS.textSecondary },
  underlineTabs: {
    flexDirection: 'row',
    marginHorizontal: SPACING.xl,
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  underlineTabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  underlineTabActive: { borderBottomColor: COLORS.primary },
  underlineTabText: { fontSize: 13.5, fontWeight: '600', color: COLORS.textSecondary },
  underlineTabTextActive: { color: COLORS.text, fontWeight: '800' },
  scroll: { padding: SPACING.xl, paddingBottom: 100 },
  lessonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 12,
    padding: 16,
  },
  lessonNumber: { fontSize: 26, fontWeight: '400', width: 36 },
  lessonTitle: { fontSize: 15, fontWeight: '700' },
  lessonMeta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 4 },
  downloadCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.2,
    borderColor: COLORS.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  itemSub: { fontSize: 12.5, color: COLORS.textSecondary, lineHeight: 18 },
  emptyText: { fontSize: 13.5, color: COLORS.textSecondary, textAlign: 'center', paddingVertical: 12 },
  inviteRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inviteCode: { fontSize: 20, fontWeight: '900', letterSpacing: 2, color: COLORS.primary },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  bottomCtaWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 14,
    backgroundColor: 'rgba(250,250,255,0.92)',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.xl,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.text, marginTop: 10, marginBottom: 4 },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 11,
    fontSize: 13.5,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
});
