import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  RefreshControl,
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
import { CourseCardDecorations } from '../../components/EStudyIllustrations';
import { REMINDER_STORAGE_KEY, ReminderModal, ReminderPreference } from '../../components/ReminderModal';
import { SectionHeader } from '../../components/SectionHeader';
import { useAuth } from '../../context/AuthContext';
import { DEMO_ACTIVE_SESSION } from '../../data/demoData';
import { getDemoCourses, getDemoQuizzes } from '../../data/demoStore';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { AttendanceSession, Course, Quiz } from '../../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const QUICK_CATEGORIES = [
  { key: 'absen', label: 'Absen QR' },
  { key: 'kode', label: 'Kode Kelas' },
  { key: 'kuis', label: 'Kuis Live' },
  { key: 'battle', label: 'Battle 1v1' },
  { key: 'chat', label: 'Obrolan' },
];

export function HomeScreen() {
  const { user, isLiveMode, refreshProfile } = useAuth();
  const navigation = useNavigation<any>();
  const [courses, setCourses] = useState<Course[]>(getDemoCourses());
  const [activeSessions, setActiveSessions] = useState<AttendanceSession[]>([DEMO_ACTIVE_SESSION]);
  const [liveQuizzes, setLiveQuizzes] = useState<Quiz[]>(getDemoQuizzes());
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reminderVisible, setReminderVisible] = useState(false);
  const [reminderPref, setReminderPref] = useState<ReminderPreference | null>(null);

  useEffect(() => {
    loadData();
    AsyncStorage.getItem(REMINDER_STORAGE_KEY)
      .then((raw) => {
        if (raw) setReminderPref(JSON.parse(raw) as ReminderPreference);
      })
      .catch(() => undefined);
  }, [isLiveMode]);

  async function loadData() {
    if (!isLiveMode) {
      setCourses([...getDemoCourses()]);
      setLiveQuizzes([...getDemoQuizzes()]);
      return;
    }
    try {
      const [c, s, q] = await Promise.all([
        apiRequest<Course[]>('/courses'),
        apiRequest<AttendanceSession[]>('/attendance/sessions/active'),
        apiRequest<Quiz[]>('/quizzes'),
      ]);
      if (c.length) setCourses(c);
      setActiveSessions(s);
      if (q.length) setLiveQuizzes(q);
    } catch {
      // Keep demo data
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([loadData(), refreshProfile()]);
    setRefreshing(false);
  }

  const isLecturerOrAdmin = user?.role === 'LECTURER' || user?.role === 'ADMIN';
  const primarySession = activeSessions[0];
  const liveQuiz = liveQuizzes.find((q) => q.mode === 'LIVE') ?? liveQuizzes[0];
  const firstName = (user?.fullName || 'Mahasiswa').split(' ')[0];

  const filteredCourses = courses.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase()),
  );

  function handleQuickAction(key: string) {
    if (key === 'absen') {
      navigation.navigate(isLecturerOrAdmin ? 'AttendanceLecturer' : 'AttendanceStudent', {
        sessionId: primarySession?.id,
      });
    } else if (key === 'kode') {
      navigation.navigate('Kelas');
    } else if (key === 'kuis') {
      if (liveQuiz) navigation.navigate('QuizPlay', { quizId: liveQuiz.id, quiz: liveQuiz });
      else navigation.navigate('Arena');
    } else if (key === 'battle') {
      navigation.navigate('BattleQuiz');
    } else if (key === 'chat') {
      navigation.navigate('Obrolan');
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 104 }}
      >
        {/* Curved White Floating Header (matches Home.png) */}
        <CurvedHeader>
          <View style={styles.headerTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.helloText}>Halo, {firstName}</Text>
              <Text style={styles.subtitle}>Temukan kelas & sesi absensi hari ini</Text>
            </View>
            <View style={styles.headerActions}>
              <BadgePill
                label={`${user?.xp ?? 2450} XP`}
                color={COLORS.primary}
                backgroundColor={COLORS.primarySoft}
                icon="star"
              />
              <TouchableOpacity
                style={styles.bellBtn}
                onPress={() => setReminderVisible(true)}
              >
                <Ionicons name="notifications-outline" size={22} color={COLORS.textSecondary} />
                <View style={styles.bellDot} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.searchPill}>
            <Ionicons name="search-outline" size={19} color={COLORS.periwinkle} />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari mata kuliah atau kode..."
              placeholderTextColor={COLORS.textMuted}
              value={search}
              onChangeText={setSearch}
            />
            <BadgePill
              label={`${user?.streakDays ?? 12}d`}
              color={COLORS.coral}
              backgroundColor={COLORS.coralSoft}
              icon="flame"
            />
          </View>
        </CurvedHeader>

        <View style={styles.body}>
          {/* Categories / Quick Access Pills */}
          <SectionHeader
            title="Aksi Cepat"
            actionLabel="Lihat semua"
            onAction={() => navigation.navigate('Kelas')}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {QUICK_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.key}
                style={styles.categoryPill}
                activeOpacity={0.85}
                onPress={() => handleQuickAction(cat.key)}
              >
                <Text style={styles.categoryText}>{cat.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Popular Degree / Today's Classes (2-col square cards like Home.png) */}
          <SectionHeader
            title="Kelas Semester Ini"
            actionLabel="Lihat semua"
            onAction={() => navigation.navigate('Kelas')}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.squareRow}
          >
            {filteredCourses.map((course, idx) => (
              <TouchableOpacity
                key={course.id}
                activeOpacity={0.88}
                onPress={() => navigation.navigate('CourseDetail', { courseId: course.id, course })}
              >
                <AppCard style={styles.squareCard}>
                  <View
                    style={[
                      styles.squareIllustBox,
                      {
                        backgroundColor:
                          idx % 3 === 0
                            ? COLORS.periwinkleSoft
                            : idx % 3 === 1
                              ? COLORS.primarySoft
                              : COLORS.coralSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        idx % 3 === 0
                          ? 'phone-portrait-outline'
                          : idx % 3 === 1
                            ? 'hardware-chip-outline'
                            : 'layers-outline'
                      }
                      size={30}
                      color={
                        idx % 3 === 0
                          ? COLORS.periwinkle
                          : idx % 3 === 1
                            ? COLORS.primary
                            : COLORS.coral
                      }
                    />
                    <Text style={styles.squareCode}>{course.code}</Text>
                  </View>
                  <Text style={styles.squareTitle} numberOfLines={1}>
                    {course.title}
                  </Text>
                  <Text style={styles.squareSub} numberOfLines={1}>
                    {course.roomName || 'Kampus Terpadu'} • {course.scheduleDay}
                  </Text>
                </AppCard>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Featured Colored Cards: Absensi Real-Time (Mint) & Kuis Live (Deep Indigo) */}
          <SectionHeader
            title="Aktivitas Real-Time"
            actionLabel="Buka Arena"
            onAction={() => navigation.navigate('Arena')}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredRow}
          >
            {/* Card 1: Mint Green Attendance Hero */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() =>
                navigation.navigate(
                  isLecturerOrAdmin ? 'AttendanceLecturer' : 'AttendanceStudent',
                  { sessionId: primarySession?.id },
                )
              }
              style={[styles.featuredCard, { backgroundColor: COLORS.cardMint }]}
            >
              <CourseCardDecorations />
              <View style={styles.featuredIconCircle}>
                <Ionicons
                  name={isLecturerOrAdmin ? 'qr-code-outline' : 'scan-outline'}
                  size={24}
                  color={COLORS.cardMint}
                />
              </View>
              <Text style={styles.featuredTag}>
                {isLecturerOrAdmin ? 'MODE DOSEN • QR 15 DETIK' : 'ANTI-TITIP ABSEN • GPS + QR'}
              </Text>
              <Text style={styles.featuredTitle} numberOfLines={1}>
                {isLecturerOrAdmin
                  ? 'Buka QR Dinamis & Live Recap'
                  : primarySession
                    ? `Absen ${primarySession.course?.code} Sekarang`
                    : 'Check-In Absensi Kelas'}
              </Text>
              <View style={styles.featuredFooter}>
                <Text style={styles.featuredSub} numberOfLines={1}>
                  {primarySession?.roomName || 'Lab Mobile R.302'}
                </Text>
                <Text style={styles.featuredRating}>★ +50 XP</Text>
              </View>
            </TouchableOpacity>

            {/* Card 2: Deep Indigo Live Quiz */}
            {liveQuiz ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => navigation.navigate('QuizPlay', { quizId: liveQuiz.id, quiz: liveQuiz })}
                style={[styles.featuredCard, { backgroundColor: COLORS.cardIndigo }]}
              >
                <CourseCardDecorations />
                <View style={styles.featuredIconCircle}>
                  <Ionicons name="flash" size={24} color={COLORS.cardIndigo} />
                </View>
                <Text style={styles.featuredTag}>KUIS INTERAKTIF • {liveQuiz.durationPerQ}s/SOAL</Text>
                <Text style={styles.featuredTitle} numberOfLines={1}>
                  {liveQuiz.title}
                </Text>
                <View style={styles.featuredFooter}>
                  <Text style={styles.featuredSub}>{liveQuiz.course?.code || 'IF301'}</Text>
                  <Text style={styles.featuredRating}>★ +{liveQuiz.xpReward} XP</Text>
                </View>
              </TouchableOpacity>
            ) : null}

            {/* Card 3: Coral Orange Battle 1v1 */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation.navigate('BattleQuiz')}
              style={[styles.featuredCard, { backgroundColor: COLORS.cardCoral }]}
            >
              <CourseCardDecorations />
              <View style={styles.featuredIconCircle}>
                <Ionicons name="game-controller" size={24} color={COLORS.cardCoral} />
              </View>
              <Text style={styles.featuredTag}>MINI-GAME • DUEL 1v1</Text>
              <Text style={styles.featuredTitle} numberOfLines={1}>
                Battle Trivia Bank Soal
              </Text>
              <View style={styles.featuredFooter}>
                <Text style={styles.featuredSub}>Tantang teman sekelas</Text>
                <Text style={styles.featuredRating}>★ +120 XP</Text>
              </View>
            </TouchableOpacity>
          </ScrollView>

          {/* Compact Invitation Tip Banner */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Kelas')}
            style={{ marginTop: 14 }}
          >
            <AppCard style={styles.tipCard}>
              <View style={styles.tipIcon}>
                <Ionicons name="key-outline" size={20} color={COLORS.periwinkle} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tipTitle}>Gabung Kelas Baru via Kode Undangan</Text>
                <Text style={styles.tipSub}>
                  Coba masukkan kode <Text style={{ fontWeight: '800', color: COLORS.primary }}>SEC2026</Text> di tab Kelas.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </AppCard>
          </TouchableOpacity>

          {reminderPref?.enabled ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setReminderVisible(true)}
              style={{ marginTop: 10 }}
            >
              <AppCard style={styles.tipCard}>
                <View style={[styles.tipIcon, { backgroundColor: COLORS.primarySoft }]}>
                  <Ionicons name="alarm-outline" size={20} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tipTitle}>Pengingat Jadwal Belajar Aktif</Text>
                  <Text style={styles.tipSub}>
                    {reminderPref.timeOfDay} • {reminderPref.frequency}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </AppCard>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>

      <ReminderModal
        visible={reminderVisible}
        onClose={() => setReminderVisible(false)}
        onSaved={(pref) => setReminderPref(pref)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  helloText: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bellBtn: { padding: 4, position: 'relative' },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.coral,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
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
  searchInput: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
    fontSize: 13.5,
    color: COLORS.text,
  },
  body: { paddingHorizontal: SPACING.xl, paddingTop: 14 },
  chipRow: { gap: 8, paddingBottom: 10 },
  categoryPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  categoryText: { fontSize: 13, fontWeight: '600', color: COLORS.periwinkle },
  squareRow: { gap: 12, paddingBottom: 12 },
  squareCard: { width: 156, padding: 12 },
  squareIllustBox: {
    height: 84,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
    gap: 4,
  },
  squareCode: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  squareTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  squareSub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  featuredRow: { gap: 12, paddingBottom: 4 },
  featuredCard: {
    width: 260,
    borderRadius: RADIUS.lg,
    padding: 16,
    overflow: 'hidden',
    justifyContent: 'space-between',
    minHeight: 144,
    ...SHADOWS.card,
  },
  featuredIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  featuredTag: {
    fontSize: 10.5,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.86)',
    letterSpacing: 0.4,
  },
  featuredTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 3,
  },
  featuredFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  featuredSub: { fontSize: 12, color: 'rgba(255,255,255,0.88)', flex: 1, marginRight: 8 },
  featuredRating: { fontSize: 12, fontWeight: '800', color: '#FDE68A' },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  tipIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.periwinkleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  tipSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
});
