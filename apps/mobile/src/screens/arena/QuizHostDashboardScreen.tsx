import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_QUIZZES } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { Quiz } from '../../types';

interface MatrixParticipant {
  userId: string;
  fullName: string;
  score: number;
  accuracyPercent: number;
  streak: number;
  cells: Record<string, 'CORRECT' | 'WRONG' | 'PENDING'>;
}

export function QuizHostDashboardScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { isLiveMode } = useAuth();

  const [quiz, setQuiz] = useState<Quiz>(route.params?.quiz || DEMO_QUIZZES[0]);
  const [pacingMode, setPacingMode] = useState<'STUDENT_PACED' | 'INSTRUCTOR_PACED'>(
    quiz.pacingMode || 'STUDENT_PACED',
  );
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [simulating, setSimulating] = useState(false);

  const questions = quiz.questions || [];
  const [rows, setRows] = useState<MatrixParticipant[]>([
    {
      userId: 'demo-siti',
      fullName: 'Siti Rahmawati',
      score: 480,
      accuracyPercent: 100,
      streak: 3,
      cells: {
        ...(questions[0] ? { [questions[0].id]: 'CORRECT' } : {}),
        ...(questions[1] ? { [questions[1].id]: 'CORRECT' } : {}),
        ...(questions[2] ? { [questions[2].id]: 'CORRECT' } : {}),
      },
    },
    {
      userId: 'demo-andi',
      fullName: 'Andi Pratama',
      score: 310,
      accuracyPercent: 67,
      streak: 1,
      cells: {
        ...(questions[0] ? { [questions[0].id]: 'CORRECT' } : {}),
        ...(questions[1] ? { [questions[1].id]: 'WRONG' } : {}),
        ...(questions[2] ? { [questions[2].id]: 'CORRECT' } : {}),
      },
    },
    {
      userId: 'demo-dewi',
      fullName: 'Dewi Lestari',
      score: 145,
      accuracyPercent: 50,
      streak: 0,
      cells: {
        ...(questions[0] ? { [questions[0].id]: 'WRONG' } : {}),
        ...(questions[1] ? { [questions[1].id]: 'CORRECT' } : {}),
      },
    },
  ]);

  useEffect(() => {
    if (!isLiveMode) return;
    apiRequest<{ quiz: Quiz; matrix: { participants: any[] } }>(`/quizzes/${quiz.id}/host`, {
      method: 'POST',
      body: JSON.stringify({ pacingMode }),
    })
      .then((res) => {
        setQuiz(res.quiz);
        if (res.matrix?.participants?.length) {
          setRows(
            res.matrix.participants.map((p) => {
              const cellMap: Record<string, 'CORRECT' | 'WRONG' | 'PENDING'> = {};
              for (const c of p.cells || []) {
                cellMap[c.questionId] = c.status === 'WRONG' ? 'WRONG' : 'CORRECT';
              }
              return {
                userId: p.userId,
                fullName: p.fullName,
                score: p.score,
                accuracyPercent: p.accuracyPercent,
                streak: p.maxStreak || 0,
                cells: cellMap,
              };
            }),
          );
        }
      })
      .catch(() => undefined);

    const socket = connectSocket();
    socket.emit('quiz:join_live', { quizId: quiz.id });

    const onMatrix = (evt: {
      userId: string;
      fullName: string;
      questionId: string;
      isCorrect: boolean;
      currentScore: number;
      streak: number;
    }) => {
      setRows((prev) => {
        const idx = prev.findIndex((r) => r.userId === evt.userId);
        const existing =
          idx >= 0
            ? prev[idx]
            : {
                userId: evt.userId,
                fullName: evt.fullName,
                score: 0,
                accuracyPercent: 100,
                streak: 0,
                cells: {},
              };
        const nextCells = {
          ...existing.cells,
          [evt.questionId]: evt.isCorrect ? ('CORRECT' as const) : ('WRONG' as const),
        };
        const vals = Object.values(nextCells);
        const correctCnt = vals.filter((v) => v === 'CORRECT').length;
        const updatedRow: MatrixParticipant = {
          ...existing,
          score: evt.currentScore,
          streak: evt.streak,
          cells: nextCells,
          accuracyPercent: vals.length ? Math.round((correctCnt / vals.length) * 100) : 100,
        };
        const nextList = idx >= 0 ? prev.map((r, i) => (i === idx ? updatedRow : r)) : [updatedRow, ...prev];
        return nextList.sort((a, b) => b.score - a.score);
      });
    };

    socket.on('quiz:matrix_update', onMatrix);
    return () => {
      socket.off('quiz:matrix_update', onMatrix);
    };
  }, [quiz.id, isLiveMode]);

  // Demo live matrix simulator
  useEffect(() => {
    if (!simulating || questions.length === 0) return;
    const t = setInterval(() => {
      setRows((prev) =>
        prev
          .map((r) => {
            const nextQ = questions.find((q) => !r.cells[q.id]);
            if (!nextQ) return r;
            const ok = Math.random() > 0.28;
            const nextCells = { ...r.cells, [nextQ.id]: ok ? ('CORRECT' as const) : ('WRONG' as const) };
            const vals = Object.values(nextCells);
            const correctCnt = vals.filter((v) => v === 'CORRECT').length;
            return {
              ...r,
              score: r.score + (ok ? nextQ.points + 35 : 0),
              streak: ok ? r.streak + 1 : 0,
              cells: nextCells,
              accuracyPercent: Math.round((correctCnt / vals.length) * 100),
            };
          })
          .sort((a, b) => b.score - a.score),
      );
    }, 1500);
    return () => clearInterval(t);
  }, [simulating, questions]);

  async function togglePacing(nextMode: 'STUDENT_PACED' | 'INSTRUCTOR_PACED') {
    setPacingMode(nextMode);
    if (isLiveMode) {
      await apiRequest(`/quizzes/${quiz.id}/host`, {
        method: 'POST',
        body: JSON.stringify({ pacingMode: nextMode }),
      }).catch(() => undefined);
      connectSocket().emit('quiz:host_control', {
        quizId: quiz.id,
        action: 'start',
        currentQuestionIndex: currentQIdx,
        pacingMode: nextMode,
      });
    }
  }

  function stepQuestion(delta: number) {
    const nextIdx = Math.max(0, Math.min(questions.length - 1, currentQIdx + delta));
    setCurrentQIdx(nextIdx);
    if (isLiveMode) {
      connectSocket().emit('quiz:host_control', {
        quizId: quiz.id,
        action: 'next_question',
        currentQuestionIndex: nextIdx,
        pacingMode,
      });
    }
  }

  const pinFormatted = quiz.joinCode ? `${quiz.joinCode.slice(0, 3)} ${quiz.joinCode.slice(3)}` : '482 915';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Host Live Wayground
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {quiz.title}
            </Text>
          </View>
          <BadgePill
            label={`PIN ${pinFormatted}`}
            color={COLORS.primary}
            backgroundColor={COLORS.primarySoft}
            icon="key"
          />
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Pacing Control Card */}
        <AppCard style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.cardTitle}>Kontrol Pacing Sesi</Text>
            <BadgePill
              label={`${rows.length} Peserta`}
              color={COLORS.periwinkle}
              backgroundColor={COLORS.periwinkleSoft}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => togglePacing('STUDENT_PACED')}
              style={[styles.modeChip, pacingMode === 'STUDENT_PACED' && styles.modeChipActive]}
            >
              <Text style={[styles.modeText, pacingMode === 'STUDENT_PACED' && styles.modeTextActive]}>
                Student-Paced (Mandiri)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => togglePacing('INSTRUCTOR_PACED')}
              style={[styles.modeChip, pacingMode === 'INSTRUCTOR_PACED' && styles.modeChipActive]}
            >
              <Text style={[styles.modeText, pacingMode === 'INSTRUCTOR_PACED' && styles.modeTextActive]}>
                Instructor-Paced
              </Text>
            </TouchableOpacity>
          </View>

          {pacingMode === 'INSTRUCTOR_PACED' ? (
            <View style={styles.hostNavRow}>
              <PrimaryButton
                title="◀ Soal Sebelumnya"
                variant="outline"
                onPress={() => stepQuestion(-1)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={`Soal ${currentQIdx + 1}/${questions.length} ▶`}
                onPress={() => stepQuestion(1)}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </AppCard>

        {/* Live Question-by-Question Matrix */}
        <AppCard style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.cardTitle}>Matriks Jawaban Live</Text>
            <TouchableOpacity
              style={[styles.simBtn, simulating && { backgroundColor: COLORS.primarySoft }]}
              onPress={() => setSimulating(!simulating)}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primary }}>
                {simulating ? '⏸ Hentikan Simulasi' : '▶ Simulasi Live'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Header row */}
              <View style={styles.matrixHeader}>
                <Text style={[styles.nameCol, styles.thText]}>Mahasiswa</Text>
                {questions.map((q, i) => (
                  <Text key={q.id} style={[styles.qCol, styles.thText]}>
                    S{i + 1}
                  </Text>
                ))}
                <Text style={[styles.scoreCol, styles.thText]}>Skor</Text>
              </View>

              {rows.map((r) => (
                <View key={r.userId} style={styles.matrixRow}>
                  <View style={styles.nameCol}>
                    <Text style={styles.studentName} numberOfLines={1}>
                      {r.fullName}
                    </Text>
                    <Text style={styles.studentMeta}>
                      Akurasi {r.accuracyPercent}% • 🔥{r.streak}
                    </Text>
                  </View>

                  {questions.map((q) => {
                    const st = r.cells[q.id];
                    return (
                      <View key={q.id} style={styles.qCol}>
                        <View
                          style={[
                            styles.cellPill,
                            st === 'CORRECT'
                              ? { backgroundColor: COLORS.primarySoft }
                              : st === 'WRONG'
                                ? { backgroundColor: COLORS.dangerSoft }
                                : { backgroundColor: COLORS.surfaceMuted },
                          ]}
                        >
                          <Ionicons
                            name={
                              st === 'CORRECT'
                                ? 'checkmark'
                                : st === 'WRONG'
                                  ? 'close'
                                  : 'ellipse'
                            }
                            size={st ? 14 : 6}
                            color={
                              st === 'CORRECT'
                                ? COLORS.primary
                                : st === 'WRONG'
                                  ? COLORS.danger
                                  : COLORS.textMuted
                            }
                          />
                        </View>
                      </View>
                    );
                  })}

                  <Text style={[styles.scoreCol, styles.scoreVal]}>{r.score}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </AppCard>

        <PrimaryButton
          title="Lihat Analitik Soal Lengkap"
          variant="secondary"
          icon="bar-chart-outline"
          onPress={() => navigation.navigate('QuizAnalytics', { quizId: quiz.id, quiz })}
        />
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
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.text },
  modeChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modeChipActive: { borderColor: COLORS.periwinkle, backgroundColor: COLORS.periwinkleSoft },
  modeText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  modeTextActive: { color: COLORS.periwinkle },
  hostNavRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  simBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  matrixHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  thText: { fontSize: 11.5, fontWeight: '800', color: COLORS.textSecondary, textAlign: 'center' },
  nameCol: { width: 136, paddingRight: 8 },
  qCol: { width: 42, alignItems: 'center', justifyContent: 'center' },
  scoreCol: { width: 56, textAlign: 'right' },
  studentName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  studentMeta: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  cellPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreVal: { fontSize: 14, fontWeight: '900', color: COLORS.primary },
});
