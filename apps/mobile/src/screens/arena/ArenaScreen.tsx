import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { CourseCardDecorations } from '../../components/EStudyIllustrations';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_LEADERBOARD } from '../../data/demoData';
import { findDemoQuizByPin, getDemoQuizzes } from '../../data/demoStore';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { LeaderboardEntry, Quiz } from '../../types';

export function ArenaScreen() {
  const { user, isLiveMode } = useAuth();
  const navigation = useNavigation<any>();
  const [segment, setSegment] = useState<'kuis' | 'battle' | 'leaderboard'>('kuis');
  const [quizzes, setQuizzes] = useState<Quiz[]>(getDemoQuizzes());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(DEMO_LEADERBOARD);
  const [joinPin, setJoinPin] = useState('');
  const [joiningPin, setJoiningPin] = useState(false);
  const isLecturerOrAdmin = user?.role === 'LECTURER' || user?.role === 'ADMIN';

  async function handleJoinByPin() {
    const clean = joinPin.trim();
    if (clean.length < 4) {
      Alert.alert('PIN Tidak Valid', 'Masukkan PIN Wayground 6-digit (contoh: 482915).');
      return;
    }
    setJoiningPin(true);
    try {
      if (isLiveMode) {
        const quiz = await apiRequest<Quiz>(`/quizzes/join/${clean}`);
        setJoinPin('');
        navigation.navigate('QuizLobby', { quizId: quiz.id, quiz });
      } else {
        const found = findDemoQuizByPin(clean);
        if (!found) {
          Alert.alert('PIN Tidak Ditemukan', 'Dalam mode demo, coba PIN 482915 atau 739204.');
          return;
        }
        setJoinPin('');
        navigation.navigate('QuizLobby', { quizId: found.id, quiz: found });
      }
    } catch (e) {
      Alert.alert('Gagal Bergabung', (e as Error).message);
    } finally {
      setJoiningPin(false);
    }
  }

  useEffect(() => {
    loadArena();
  }, [isLiveMode]);

  useFocusEffect(
    useCallback(() => {
      if (!isLiveMode) {
        setQuizzes([...getDemoQuizzes()]);
      } else {
        loadArena();
      }
    }, [isLiveMode]),
  );

  async function loadArena() {
    if (!isLiveMode) {
      setQuizzes([...getDemoQuizzes()]);
      return;
    }
    try {
      const [q, lb] = await Promise.all([
        apiRequest<Quiz[]>('/quizzes'),
        apiRequest<LeaderboardEntry[]>('/gamification/leaderboard?scope=global'),
      ]);
      if (q.length) setQuizzes(q);
      if (lb.length) setLeaderboard(lb);
    } catch {
      // keep demo fallback
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Arena Kuis</Text>
            <Text style={styles.sub}>Kumpulkan XP, jaga streak & raih posisi puncak</Text>
          </View>
          {isLecturerOrAdmin ? (
            <TouchableOpacity
              style={{
                backgroundColor: COLORS.primary,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: RADIUS.full,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                ...SHADOWS.soft,
              }}
              onPress={() => navigation.navigate('CreateQuiz')}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                Buat Kuis
              </Text>
            </TouchableOpacity>
          ) : (
            <BadgePill
              label={`${user?.xp ?? 2450} XP`}
              color={COLORS.primary}
              backgroundColor={COLORS.primarySoft}
              icon="trophy"
            />
          )}
        </View>
      </CurvedHeader>

      {/* E-Study Underline Tab Bar (matches Chat.png & Ongoing Course Lesson.png) */}
      <View style={styles.underlineTabs}>
        {(
          [
            ['kuis', 'Kuis Aktif'],
            ['battle', 'Battle 1v1'],
            ['leaderboard', 'Leaderboard'],
          ] as Array<[typeof segment, string]>
        ).map(([key, label]) => {
          const active = segment === key;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setSegment(key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {segment === 'kuis' ? (
          <>
            {/* Wayground 6-Digit Join PIN Card */}
            <AppCard style={{ marginBottom: 14, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text }}>
                  Gabung Sesi Wayground via PIN
                </Text>
                <BadgePill
                  label="Coba: 482915"
                  color={COLORS.periwinkle}
                  backgroundColor={COLORS.periwinkleSoft}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  style={{
                    flex: 1,
                    borderWidth: 1.3,
                    borderColor: COLORS.periwinkle,
                    borderRadius: RADIUS.md,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    fontSize: 15,
                    fontWeight: '700',
                    letterSpacing: 2,
                    color: COLORS.text,
                    backgroundColor: '#FAFCFF',
                  }}
                  placeholder="Masukkan PIN 6-Digit..."
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  value={joinPin}
                  onChangeText={setJoinPin}
                />
                <PrimaryButton
                  title="Gabung"
                  loading={joiningPin}
                  onPress={handleJoinByPin}
                  style={{ paddingVertical: 11 }}
                />
              </View>
            </AppCard>

            {quizzes.map((quiz, idx) => (
              <AppCard key={quiz.id} style={styles.quizCard}>
                <View style={styles.quizTop}>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    <BadgePill
                      label={`${quiz.course?.code || 'IF301'} • ${quiz.mode}`}
                      color={COLORS.periwinkle}
                      backgroundColor={COLORS.periwinkleSoft}
                    />
                    {quiz.joinCode ? (
                      <BadgePill
                        label={`PIN ${quiz.joinCode}`}
                        color={COLORS.coral}
                        backgroundColor={COLORS.coralSoft}
                        icon="key"
                      />
                    ) : null}
                  </View>
                  <BadgePill
                    label={`+${quiz.xpReward} XP`}
                    color={COLORS.primary}
                    backgroundColor={COLORS.primarySoft}
                    icon="star"
                  />
                </View>
                <Text style={styles.quizTitle}>{quiz.title}</Text>
                <Text style={styles.quizDesc}>{quiz.description}</Text>
                <Text style={styles.quizMeta}>
                  {quiz._count?.questions ?? quiz.questions?.length ?? 4} Soal •{' '}
                  {quiz.durationPerQ}s/soal • Power-Ups & Redemption
                </Text>
                <View style={styles.quizActions}>
                  <PrimaryButton
                    title="Masuk Lobby"
                    icon="play"
                    onPress={() => navigation.navigate('QuizLobby', { quizId: quiz.id, quiz })}
                    style={{ flex: 1 }}
                  />
                  {isLecturerOrAdmin ? (
                    <PrimaryButton
                      title="Host Live"
                      variant="secondary"
                      icon="desktop-outline"
                      onPress={() => navigation.navigate('QuizHostDashboard', { quizId: quiz.id, quiz })}
                      style={{ flex: 0.85 }}
                    />
                  ) : (
                    <PrimaryButton
                      title="Analitik"
                      variant={idx % 2 === 0 ? 'secondary' : 'outline'}
                      icon="bar-chart-outline"
                      onPress={() => navigation.navigate('QuizAnalytics', { quizId: quiz.id, quiz })}
                      style={{ flex: 0.72 }}
                    />
                  )}
                </View>
              </AppCard>
            ))}
          </>
        ) : null}

        {segment === 'battle' ? (
          <View style={{ gap: 14 }}>
            <View style={[styles.battleHero, { backgroundColor: COLORS.cardIndigo }]}>
              <CourseCardDecorations />
              <BadgePill
                label="TRIVIA DUEL 1v1"
                color={COLORS.deepIndigo}
                backgroundColor="#FFFFFF"
                icon="game-controller"
              />
              <Text style={styles.battleTitle}>Battle Quiz Mahasiswa</Text>
              <Text style={styles.battleDesc}>
                Duel cepat menggunakan bank soal mata kuliah. Jawab tepat di bawah 8 detik untuk
                bonus kombo skor!
              </Text>
              <PrimaryButton
                title="Mulai Duel Sekarang (+120 XP)"
                icon="flash"
                onPress={() => navigation.navigate('BattleQuiz')}
              />
            </View>

            <AppCard style={{ gap: 8 }}>
              <Text style={styles.sectionTitle}>Aturan Mini-Game Battle</Text>
              <Text style={styles.ruleText}>• 3 pertanyaan cepat dengan timer 15 detik per soal.</Text>
              <Text style={styles.ruleText}>• Bonus kecepatan (+50 poin) untuk jawaban di bawah 8 detik.</Text>
              <Text style={styles.ruleText}>• Pemenang memperoleh +120 XP & naik peringkat kelas.</Text>
            </AppCard>
          </View>
        ) : null}

        {segment === 'leaderboard' ? (
          <View style={{ gap: 10 }}>
            <AppCard style={styles.podiumCard}>
              <Text style={styles.sectionTitle}>Papan Peringkat Angkatan</Text>
              <View style={styles.podiumRow}>
                {leaderboard.slice(0, 3).map((entry) => (
                  <View key={entry.id} style={styles.podiumCol}>
                    <View
                      style={[
                        styles.rankBadge,
                        {
                          backgroundColor:
                            entry.rank === 1
                              ? COLORS.primary
                              : entry.rank === 2
                                ? COLORS.periwinkle
                                : COLORS.coral,
                        },
                      ]}
                    >
                      <Text style={styles.rankBadgeText}>#{entry.rank}</Text>
                    </View>
                    <Avatar
                      name={entry.fullName}
                      size={50}
                      color={entry.rank === 1 ? COLORS.primary : COLORS.periwinkle}
                    />
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {entry.fullName.split(' ')[0]}
                    </Text>
                    <Text style={styles.podiumXp}>{entry.xp} XP</Text>
                  </View>
                ))}
              </View>
            </AppCard>

            {leaderboard.map((entry) => {
              const isMe = entry.id === user?.id;
              return (
                <AppCard
                  key={entry.id}
                  style={{
                    ...styles.lbRow,
                    borderColor: isMe ? COLORS.primary : COLORS.border,
                    backgroundColor: isMe ? COLORS.primarySoft : '#FFFFFF',
                  }}
                >
                  <Text style={[styles.lbRank, isMe && { color: COLORS.primary }]}>#{entry.rank}</Text>
                  <Avatar name={entry.fullName} size={40} color={COLORS.periwinkle} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lbName}>
                      {entry.fullName} {isMe ? '(Anda)' : ''}
                    </Text>
                    <Text style={styles.lbMeta}>
                      Level {entry.level} • Streak {entry.streakDays} hari
                    </Text>
                  </View>
                  <BadgePill
                    label={`${entry.xp} XP`}
                    color={COLORS.primary}
                    backgroundColor={COLORS.primarySoft}
                  />
                </AppCard>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  sub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  underlineTabs: {
    flexDirection: 'row',
    marginHorizontal: SPACING.xl,
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.text, fontWeight: '700' },
  scroll: { padding: SPACING.xl, paddingTop: 16, paddingBottom: 104 },
  quizCard: { marginBottom: 12, gap: 8 },
  quizTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quizTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  quizDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  quizMeta: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  quizActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  battleHero: {
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    gap: 10,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  battleTitle: { fontSize: 21, fontWeight: '900', color: '#FFFFFF' },
  battleDesc: { fontSize: 13.5, color: '#E0E7FF', lineHeight: 20, marginBottom: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  ruleText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },
  podiumCard: { marginBottom: 4 },
  podiumRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 12 },
  podiumCol: { alignItems: 'center', width: '30%', gap: 4 },
  rankBadge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginBottom: 2,
  },
  rankBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  podiumName: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  podiumXp: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  lbRank: { width: 28, fontSize: 15, fontWeight: '900', color: COLORS.textSecondary },
  lbName: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  lbMeta: { fontSize: 12, color: COLORS.textSecondary },
});
