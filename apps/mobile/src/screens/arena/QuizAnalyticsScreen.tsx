import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { ProgressBar } from '../../components/ProgressBar';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { COLORS, SPACING } from '../../theme';

interface AnalyticsPayload {
  title: string;
  totalAttempts: number;
  averageScore: number;
  mostMissedQuestions: Array<{
    questionId: string;
    orderIndex: number;
    prompt: string;
    correctRate: number | null;
    missRate: number | null;
  }>;
}

const DEMO_ANALYTICS: AnalyticsPayload = {
  title: 'Kuis Cepat: Arsitektur Real-Time & Socket.io',
  totalAttempts: 36,
  averageScore: 285,
  mostMissedQuestions: [
    {
      questionId: 'q3',
      orderIndex: 3,
      prompt: 'Formula matematika standar untuk menghitung jarak koordinat GPS adalah...',
      correctRate: 64,
      missRate: 36,
    },
    {
      questionId: 'q2',
      orderIndex: 2,
      prompt: 'Socket.io memungkinkan server mengirim pembaruan real-time tanpa polling berulang.',
      correctRate: 83,
      missRate: 17,
    },
    {
      questionId: 'q1',
      orderIndex: 1,
      prompt: 'Mengapa QR Code absensi dirotasi setiap 10–15 detik?',
      correctRate: 92,
      missRate: 8,
    },
  ],
};

export function QuizAnalyticsScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { isLiveMode } = useAuth();
  const [data, setData] = useState<AnalyticsPayload>(DEMO_ANALYTICS);

  useEffect(() => {
    if (isLiveMode && route.params?.quizId) {
      apiRequest<AnalyticsPayload>(`/quizzes/${route.params.quizId}/analytics`)
        .then((res) => {
          if (res.totalAttempts > 0) setData(res);
        })
        .catch(() => undefined);
    }
  }, [route.params?.quizId, isLiveMode]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Analitik Kuis</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {data.title}
            </Text>
          </View>
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.kpiRow}>
          <AppCard style={styles.kpiCard}>
            <View style={[styles.kpiCircle, { backgroundColor: COLORS.periwinkleSoft }]}>
              <Ionicons name="people-outline" size={20} color={COLORS.periwinkle} />
            </View>
            <Text style={styles.kpiVal}>{data.totalAttempts}</Text>
            <Text style={styles.kpiLbl}>Total Peserta</Text>
          </AppCard>

          <AppCard style={styles.kpiCard}>
            <View style={[styles.kpiCircle, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="ribbon-outline" size={20} color={COLORS.primary} />
            </View>
            <Text style={styles.kpiVal}>{data.averageScore}</Text>
            <Text style={styles.kpiLbl}>Rata-Rata Skor</Text>
          </AppCard>
        </View>

        <Text style={styles.sectionTitle}>Soal Paling Banyak Dijawab Salah</Text>
        {data.mostMissedQuestions.map((q) => (
          <AppCard key={q.questionId} style={styles.qCard}>
            <View style={styles.qTop}>
              <BadgePill
                label={`Soal #${q.orderIndex}`}
                color={COLORS.periwinkle}
                backgroundColor={COLORS.periwinkleSoft}
              />
              <BadgePill
                label={`Salah ${q.missRate ?? 0}%`}
                color={(q.missRate ?? 0) > 30 ? COLORS.danger : COLORS.primary}
                backgroundColor={(q.missRate ?? 0) > 30 ? COLORS.dangerSoft : COLORS.primarySoft}
              />
            </View>
            <Text style={styles.qPrompt}>{q.prompt}</Text>
            <ProgressBar
              progress={(q.correctRate ?? 0) / 100}
              color={(q.correctRate ?? 0) >= 75 ? COLORS.primary : COLORS.coral}
              height={7}
            />
            <Text style={styles.qStat}>Tingkat Jawaban Benar: {q.correctRate ?? 0}%</Text>
          </AppCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  scroll: { padding: SPACING.xl, paddingBottom: 36 },
  kpiRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  kpiCard: { flex: 1, alignItems: 'center', gap: 6 },
  kpiCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiVal: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  kpiLbl: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  sectionTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  qCard: { marginBottom: 12, gap: 8 },
  qTop: { flexDirection: 'row', justifyContent: 'space-between' },
  qPrompt: { fontSize: 14, fontWeight: '700', color: COLORS.text, lineHeight: 20 },
  qStat: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
});
