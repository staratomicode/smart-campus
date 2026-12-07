import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_JOINABLE_COURSE } from '../../data/demoData';
import { addDemoCourse, getDemoCourses, joinDemoCourseByCode } from '../../data/demoStore';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { Course } from '../../types';

const CIRCLE_GRADIENTS: Array<[string, string]> = [
  ['#7C8CF8', '#4F5BD5'],
  ['#FFB067', '#F47A4B'],
  ['#58D69D', '#32A875'],
  ['#A78BFA', '#7C3AED'],
];

export function CoursesScreen() {
  const { user, isLiveMode } = useAuth();
  const navigation = useNavigation<any>();
  const [courses, setCourses] = useState<Course[]>(getDemoCourses());
  const [search, setSearch] = useState('');
  const [joinModal, setJoinModal] = useState(false);
  const [createModal, setCreateModal] = useState(false);

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState<string | null>(null);

  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRoom, setNewRoom] = useState('Lab Komputer R.201');
  const [creating, setCreating] = useState(false);

  const isLecturerOrAdmin = user?.role === 'LECTURER' || user?.role === 'ADMIN';

  useEffect(() => {
    fetchCourses();
  }, [isLiveMode]);

  async function fetchCourses() {
    if (!isLiveMode) return;
    try {
      const list = await apiRequest<Course[]>('/courses');
      setCourses(list);
    } catch {
      // keep demo fallback
    }
  }

  async function handleJoinCourse(directCode?: string) {
    const clean = (directCode ?? inviteCode).trim().toUpperCase();
    if (clean.length < 5) {
      setJoinFeedback('Masukkan kode undangan 6–8 karakter (contoh: SEC2026).');
      return;
    }
    setJoining(true);
    setJoinFeedback(null);

    try {
      if (isLiveMode) {
        const res = await apiRequest<{ message: string; enrollment: { course: Course } }>(
          '/courses/join',
          {
            method: 'POST',
            body: JSON.stringify({ code: clean }),
          },
        );
        await fetchCourses();
        setJoinModal(false);
        setInviteCode('');
        Alert.alert('Berhasil Bergabung', res.message);
      } else {
        const joined = joinDemoCourseByCode(clean);
        if (joined) {
          setCourses([...getDemoCourses()]);
          setJoinModal(false);
          setInviteCode('');
          Alert.alert(
            'Berhasil Bergabung',
            `Anda bergabung ke ${joined.title} sebagai STUDENT.`,
          );
        } else {
          setJoinFeedback('Dalam mode demo, gunakan kode undangan SEC2026.');
        }
      }
    } catch (e) {
      setJoinFeedback((e as Error).message);
    } finally {
      setJoining(false);
    }
  }

  async function handleCreateCourse() {
    if (!newCode.trim() || !newTitle.trim()) {
      Alert.alert('Data Belum Lengkap', 'Kode dan nama mata kuliah wajib diisi.');
      return;
    }
    setCreating(true);
    try {
      if (isLiveMode) {
        const created = await apiRequest<Course & { initialInvitationCode?: string }>('/courses', {
          method: 'POST',
          body: JSON.stringify({
            code: newCode.trim().toUpperCase(),
            title: newTitle.trim(),
            roomName: newRoom.trim(),
          }),
        });
        await fetchCourses();
        setCreateModal(false);
        setNewCode('');
        setNewTitle('');
        Alert.alert(
          'Kelas Dibuat',
          `Kode undangan awal: ${created.initialInvitationCode || '-'}`,
        );
      } else {
        const localCourse: Course = {
          id: `local-${Date.now()}`,
          code: newCode.trim().toUpperCase(),
          title: newTitle.trim(),
          roomName: newRoom.trim(),
          scheduleDay: 'Jumat',
          scheduleTime: '10:00 - 12:30',
          credits: 3,
          colorHex: '#44C08A',
          lecturerId: user?.id || 'demo-hendra',
          lecturer: { id: user?.id || 'demo-hendra', fullName: user?.fullName || 'Dosen' },
          myRole: 'LECTURER',
          _count: { enrollments: 1, materials: 0, quizzes: 0 },
        };
        setCourses([...addDemoCourse(localCourse)]);
        setCreateModal(false);
        setNewCode('');
        setNewTitle('');
      }
    } catch (e) {
      Alert.alert('Gagal Membuat Kelas', (e as Error).message);
    } finally {
      setCreating(false);
    }
  }

  const filtered = courses.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved E-Study Header (matches Explore.png / Result.png) */}
      <CurvedHeader>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Kelas Saya</Text>
            <Text style={styles.screenSub}>Temukan materi & gabung via kode undangan</Text>
          </View>
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => (isLecturerOrAdmin ? setCreateModal(true) : setJoinModal(true))}
          >
            <Ionicons
              name={isLecturerOrAdmin ? 'add' : 'key-outline'}
              size={20}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>

        <View style={styles.searchPill}>
          <Ionicons name="search-outline" size={19} color={COLORS.periwinkle} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari kode atau nama mata kuliah..."
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Quick Invitation Code Input Row (matches Explore.png "Add skills" input style) */}
        {!isLecturerOrAdmin ? (
          <View style={styles.inviteSection}>
            <View style={styles.inviteLabelRow}>
              <Text style={styles.inviteHeading}>Gabung via Kode Undangan</Text>
              <TouchableOpacity onPress={() => setJoinModal(true)}>
                <Ionicons name="chevron-forward" size={16} color={COLORS.periwinkle} />
              </TouchableOpacity>
            </View>
            <View style={styles.inviteInputCard}>
              <TextInput
                style={styles.inviteInlineInput}
                placeholder="Masukkan kode (cth. SEC2026)"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="characters"
                value={inviteCode}
                onChangeText={setInviteCode}
              />
              <TouchableOpacity
                style={styles.inviteGoBtn}
                onPress={() => handleJoinCourse()}
              >
                <Text style={styles.inviteGoText}>Gabung</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <PrimaryButton
            title="+ Buat Mata Kuliah & Kode Undangan Baru"
            icon="add-circle-outline"
            onPress={() => setCreateModal(true)}
            style={{ marginBottom: 16 }}
          />
        )}

        <Text style={styles.countLabel}>Menampilkan {filtered.length} mata kuliah aktif</Text>

        {/* Course Rows (matches Result.png gradient circle + title + meta + star) */}
        {filtered.map((course, index) => {
          const grad = CIRCLE_GRADIENTS[index % CIRCLE_GRADIENTS.length];
          return (
            <TouchableOpacity
              key={course.id}
              activeOpacity={0.88}
              onPress={() => navigation.navigate('CourseDetail', { courseId: course.id, course })}
            >
              <AppCard style={styles.courseRowCard}>
                <LinearGradient
                  colors={grad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gradientCircle}
                >
                  <Text style={styles.circleCode}>{course.code}</Text>
                </LinearGradient>

                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.courseTitle} numberOfLines={1}>
                      {course.title}
                    </Text>
                    <View style={styles.starRow}>
                      <Ionicons name="star" size={13} color="#F59E0B" />
                      <Text style={styles.starText}>{course.credits} SKS</Text>
                    </View>
                  </View>
                  <Text style={styles.courseMeta} numberOfLines={1}>
                    {course._count?.enrollments ?? 38} Mahasiswa • {course.roomName || 'Kampus'}
                  </Text>
                  <View style={{ marginTop: 6 }}>
                    <BadgePill
                      label={`${course.scheduleDay || 'Jadwal'} • ${course.myRole || 'STUDENT'}`}
                      color={COLORS.periwinkle}
                      backgroundColor={COLORS.periwinkleSoft}
                    />
                  </View>
                </View>
              </AppCard>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Join via Invitation Code Modal */}
      <Modal visible={joinModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Gabung via Kode Undangan</Text>
              <TouchableOpacity onPress={() => setJoinModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Masukkan kode unik 6–8 karakter dari dosen untuk masuk ke kelas & grup obrolan.
            </Text>
            <TextInput
              style={styles.codeInput}
              placeholder="Contoh: SEC2026"
              autoCapitalize="characters"
              value={inviteCode}
              onChangeText={setInviteCode}
            />
            {joinFeedback ? <Text style={styles.errorText}>{joinFeedback}</Text> : null}
            <PrimaryButton
              title="Gabung ke Kelas"
              icon="enter-outline"
              loading={joining}
              onPress={() => handleJoinCourse()}
              style={{ marginTop: 14 }}
            />
          </View>
        </View>
      </Modal>

      {/* Create Course Modal (Lecturer) */}
      <Modal visible={createModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Buat Mata Kuliah Baru</Text>
              <TouchableOpacity onPress={() => setCreateModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Kode Mata Kuliah</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: IF405"
              autoCapitalize="characters"
              value={newCode}
              onChangeText={setNewCode}
            />
            <Text style={styles.inputLabel}>Nama Mata Kuliah</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Komputasi Awan"
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <Text style={styles.inputLabel}>Ruang Kelas</Text>
            <TextInput
              style={styles.input}
              placeholder="Lab Jaringan R.305"
              value={newRoom}
              onChangeText={setNewRoom}
            />
            <PrimaryButton
              title="Simpan & Buat Kode Undangan"
              icon="checkmark-circle-outline"
              loading={creating}
              onPress={handleCreateCourse}
              style={{ marginTop: 16 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  screenTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  screenSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.soft,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 13.5, color: COLORS.text },
  scroll: { padding: SPACING.xl, paddingTop: 16, paddingBottom: 104 },
  inviteSection: { marginBottom: 16 },
  inviteLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inviteHeading: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  inviteInputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md,
    padding: 5,
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inviteInlineInput: { flex: 1, fontSize: 13.5, color: COLORS.text, paddingVertical: 8 },
  inviteGoBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  inviteGoText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  countLabel: { fontSize: 12.5, color: COLORS.textSecondary, marginBottom: 10, fontWeight: '600' },
  courseRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
    padding: 14,
  },
  gradientCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCode: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  courseTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },
  starRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  starText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '700' },
  courseMeta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 3 },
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
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 14, lineHeight: 19 },
  codeInput: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: 14,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
    color: COLORS.text,
  },
  errorText: { color: COLORS.danger, fontSize: 12.5, marginTop: 8, fontWeight: '600' },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    fontSize: 14,
    color: COLORS.text,
  },
});
