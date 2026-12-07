import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_LEADERBOARD, DEMO_QUIZZES } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { Quiz } from '../../types';

const POWERUP_CATALOG = [
  { code: '2X', label: '2X Skor', color: COLORS.primary, bg: COLORS.primarySoft, icon: 'flash' as const },
  { code: '50-50', label: '50-50', color: COLORS.periwinkle, bg: COLORS.periwinkleSoft, icon: 'cut' as const },
  { code: 'FREEZE', label: 'Time Freeze', color: COLORS.cyan, bg: COLORS.cyanSoft, icon: 'snow' as const },
  { code: 'SAVER', label: 'Streak Saver', color: COLORS.coral, bg: COLORS.coralSoft, icon: 'flame' as const },
  { code: 'IMMUNITY', label: 'Immunity', color: COLORS.amber, bg: COLORS.amberSoft, icon: 'shield-checkmark' as const },
];

export function QuizLobbyScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user, isLiveMode } = useAuth();

  const [quiz, setQuiz] = useState<Quiz>(route.params?.quiz || DEMO_QUIZZES[0]);
  const [participants, setParticipants] = useState<Array<{ id: string; fullName: string }>>([
    { id: user?.id || 'me', fullName: user?.fullName || 'Anda' },
    ...DEMO_LEADERBOARD.slice(0, 4).map((l) => ({ id: l.id, fullName: l.fullName })),
  ]);

  const isLecturerOrAdmin = user?.role === 'LECTURER' || user?.role === 'ADMIN';

  useEffect(() => {
    if (isLiveMode && route.params?.quizId && !route.params?.quiz) {
      apiRequest<Quiz>(`/quizzes/${route.params.quizId}`)
        .then(setQuiz)
        .catch(() => undefined);
    }
  }, [route.params?.quizId, isLiveMode]);

  useEffect(() => {
    if (!isLiveMode || !quiz?.id) return;
    const socket = connectSocket();
    socket.emit('quiz:join_lobby', {
      quizId: quiz.id,
      userId: user?.id,
      fullName: user?.fullName,
    });

    const onJoined = (payload: { userId?: string; fullName?: string }) => {
      if (!payload?.fullName) return;
      setParticipants((prev) => {
        if (prev.some((p) => p.fullName === payload.fullName)) return prev;
        return [{ id: payload.userId || `p-${Date.now()}`, fullName: payload.fullName! }, ...prev];
      });
    };

    const onHostState = (state: { action?: string }) => {
      if (state?.action === 'start') {
        navigation.replace('QuizPlay', { quizId: quiz.id, quiz });
      }
    };

    socket.on('quiz:participant_joined', onJoined);
    socket.on('quiz:host_state', onHostState);
    return () => {
      socket.off('quiz:participant_joined', onJoined);
      socket.off('quiz:host_state', onHostState);
    };
  }, [quiz.id, isLiveMode]);

  const pinFormatted = quiz.joinCode
    ? `${quiz.joinCode.slice(0, 3)} ${quiz.joinCode.slice(3)}`
    : '482 915';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Ruang Tunggu Wayground
            </Text>
            <Text style={styles.headerSub}>{quiz.course?.code || 'IF301'} • Siap Dimulai</Text>
          </View>
          <BadgePill
            label={quiz.pacingMode === 'INSTRUCTOR_PACED' ? 'Dipandu Dosen' : 'Mandiri'}
            color={COLORS.periwinkle}
            backgroundColor={COLORS.periwinkleSoft}
          />
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Big PIN Card */}
        <AppCard style={styles.pinCard}>
          <Text style={styles.pinLabel}>KODE GABUNG (JOIN PIN)</Text>
          <Text style={styles.pinValue}>{pinFormatted}</Text>
          <Text style={styles.quizTitle}>{quiz.title}</Text>
          <Text style={styles.quizMeta}>
            {quiz._count?.questions ?? quiz.questions?.length ?? 6} Soal • {quiz.durationPerQ}s/soal •{' '}
            +{quiz.xpReward} XP
          </Text>
        </AppCard>

        {/* Power-Ups & Redemption Badges */}
        <AppCard style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>Fitur Aktif di Sesi Ini</Text>
          <View style={styles.powerGrid}>
            {POWERUP_CATALOG.map((p) => (
              <BadgePill
                key={p.code}
                label={p.label}
                color={p.color}
                backgroundColor={p.bg}
                icon={p.icon}
              />
            ))}
            {quiz.enableRedemption !== false ? (
              <BadgePill
                label="Redemption Soal Salah"
                color={COLORS.danger}
                backgroundColor={COLORS.dangerSoft}
                icon="refresh-circle"
              />
            ) : null}
          </View>
        </AppCard>

        {/* Connected Participants */}
        <AppCard style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.sectionTitle}>Peserta di Lobby</Text>
            <BadgePill
              label={`${participants.length} Siap`}
              color={COLORS.primary}
              backgroundColor={COLORS.primarySoft}
            />
          </View>
          <View style={styles.avatarGrid}>
            {participants.map((p) => (
              <View key={p.id} style={styles.playerChip}>
                <Avatar name={p.fullName} size={38} color={COLORS.periwinkle} />
                <Text style={styles.playerName} numberOfLines={1}>
                  {p.fullName.split(' ')[0]}
                </Text>
              </View>
            ))}
          </View>
        </AppCard>

        <PrimaryButton
          title="Mulai Main Sekarang"
          icon="play"
          onPress={() => navigation.replace('QuizPlay', { quizId: quiz.id, quiz })}
        />

        {isLecturerOrAdmin ? (
          <PrimaryButton
            title="Buka Panel Host Live (Dosen)"
            variant="secondary"
            icon="desktop-outline"
            onPress={() => navigation.replace('QuizHostDashboard', { quizId: quiz.id, quiz })}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 18.5, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  scroll: { padding: SPACING.xl, gap: 14, paddingBottom: 36 },
  pinCard: { alignItems: 'center', paddingVertical: 22, gap: 6 },
  pinLabel: { fontSize: 11.5, fontWeight: '800', color: COLORS.periwinkle, letterSpacing: 1.2 },
  pinValue: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 4,
    marginVertical: 2,
  },
  quizTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  quizMeta: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600' },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.text },
  powerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  playerChip: { alignItems: 'center', width: 58, gap: 4 },
  playerName: { fontSize: 11.5, fontWeight: '700', color: COLORS.text },
});
