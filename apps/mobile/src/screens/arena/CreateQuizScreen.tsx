import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { CurvedHeader } from '../../components/CurvedHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { addDemoQuiz, getDemoCourses } from '../../data/demoStore';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { Course, QuestionType, Quiz, QuizMode } from '../../types';

interface DraftQuestion {
  key: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  points: number;
}

const QUESTION_TYPES: Array<{ key: QuestionType; label: string }> = [
  { key: 'MULTIPLE_CHOICE', label: 'Pilihan Ganda' },
  { key: 'MULTI_SELECT', label: 'Multi-Select' },
  { key: 'REORDER', label: 'Susun Urutan' },
  { key: 'FILL_BLANK', label: 'Isi Rumpang' },
  { key: 'TRUE_FALSE', label: 'Benar/Salah' },
  { key: 'SHORT_ANSWER', label: 'Isian' },
  { key: 'POLL', label: 'Polling' },
];

export function CreateQuizScreen() {
  const navigation = useNavigation<any>();
  const { isLiveMode } = useAuth();
  const [courses, setCourses] = useState<Course[]>(getDemoCourses());
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    getDemoCourses()[0]?.id || 'course-if301',
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<QuizMode>('LIVE');
  const [pacingMode, setPacingMode] = useState<'STUDENT_PACED' | 'INSTRUCTOR_PACED'>('STUDENT_PACED');
  const [enablePowerUps, setEnablePowerUps] = useState(true);
  const [enableRedemption, setEnableRedemption] = useState(true);
  const [durationPerQ, setDurationPerQ] = useState<number>(20);
  const [xpReward, setXpReward] = useState<number>(150);
  const [saving, setSaving] = useState(false);

  const [questions, setQuestions] = useState<DraftQuestion[]>([
    {
      key: 'dq-1',
      type: 'MULTIPLE_CHOICE',
      prompt: '',
      options: ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'],
      correctAnswer: 'Opsi A',
      points: 100,
    },
  ]);

  useEffect(() => {
    if (!isLiveMode) return;
    apiRequest<Course[]>('/courses')
      .then((list) => {
        if (list.length) {
          setCourses(list);
          setSelectedCourseId(list[0].id);
        }
      })
      .catch(() => undefined);
  }, [isLiveMode]);

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      {
        key: `dq-${Date.now()}-${prev.length}`,
        type: 'MULTIPLE_CHOICE',
        prompt: '',
        options: ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'],
        correctAnswer: 'Opsi A',
        points: 100,
      },
    ]);
  }

  function removeQuestion(key: string) {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.key !== key));
  }

  function updateQuestion(key: string, patch: Partial<DraftQuestion>) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.key !== key) return q;
        const next = { ...q, ...patch };
        if (patch.type === 'TRUE_FALSE') {
          next.options = ['Benar', 'Salah'];
          next.correctAnswer = 'Benar';
        } else if (patch.type === 'SHORT_ANSWER' || patch.type === 'FILL_BLANK') {
          next.options = [];
          next.correctAnswer = '';
        } else if (patch.type === 'REORDER') {
          next.options = q.options.length >= 2 ? q.options : ['Langkah 1', 'Langkah 2', 'Langkah 3'];
          next.correctAnswer = next.options.join('||');
        } else if (patch.type === 'MULTI_SELECT') {
          next.options = q.options.length >= 2 ? q.options : ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'];
          next.correctAnswer = `${next.options[0]}||${next.options[1]}`;
        } else if (patch.type === 'POLL') {
          next.options = q.options.length >= 2 ? q.options : ['Pilihan 1', 'Pilihan 2', 'Pilihan 3'];
          next.correctAnswer = '';
        } else if (patch.type === 'MULTIPLE_CHOICE' && q.options.length < 2) {
          next.options = ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D'];
          next.correctAnswer = 'Opsi A';
        }
        return next;
      }),
    );
  }

  function updateOption(qKey: string, optIndex: number, value: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.key !== qKey) return q;
        const prevVal = q.options[optIndex];
        const nextOpts = q.options.map((o, i) => (i === optIndex ? value : o));
        const nextCorrect = q.correctAnswer === prevVal ? value : q.correctAnswer;
        return { ...q, options: nextOpts, correctAnswer: nextCorrect };
      }),
    );
  }

  async function handleSaveQuiz() {
    if (!title.trim()) {
      Alert.alert('Judul Kosong', 'Masukkan judul kuis terlebih dahulu.');
      return;
    }
    const invalidQ = questions.find((q) => !q.prompt.trim());
    if (invalidQ) {
      Alert.alert('Pertanyaan Kosong', 'Setiap soal harus memiliki teks pertanyaan.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        courseId: selectedCourseId,
        title: title.trim(),
        description: description.trim() || 'Kuis interaktif Wayground Smart Campus.',
        mode,
        pacingMode,
        enablePowerUps,
        enableRedemption,
        durationPerQ,
        xpReward,
        questions: questions.map((q) => {
          const cleanOpts =
            q.type === 'SHORT_ANSWER' || q.type === 'FILL_BLANK'
              ? []
              : q.options.filter((o) => o.trim().length > 0);
          return {
            type: q.type,
            prompt: q.prompt.trim(),
            options: cleanOpts,
            correctAnswer:
              q.type === 'POLL'
                ? undefined
                : q.type === 'REORDER'
                  ? cleanOpts.join('||')
                  : q.correctAnswer.trim() || undefined,
            points: q.points,
          };
        }),
      };

      if (isLiveMode) {
        await apiRequest('/quizzes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        const chosenCourse = courses.find((c) => c.id === selectedCourseId);
        const generatedPin = String(Math.floor(100000 + Math.random() * 900000));
        const demoQuiz: Quiz = {
          id: `demo-quiz-${Date.now()}`,
          courseId: selectedCourseId,
          title: payload.title,
          description: payload.description,
          joinCode: generatedPin,
          mode,
          pacingMode,
          enablePowerUps,
          enableRedemption,
          status: 'ACTIVE',
          durationPerQ,
          xpReward,
          course: chosenCourse
            ? {
                id: chosenCourse.id,
                code: chosenCourse.code,
                title: chosenCourse.title,
                colorHex: chosenCourse.colorHex,
              }
            : undefined,
          _count: { questions: payload.questions.length, attempts: 0 },
          questions: payload.questions.map((q, i) => ({
            id: `dq-${Date.now()}-${i}`,
            orderIndex: i + 1,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            correctAnswer: q.correctAnswer ?? null,
            points: q.points,
          })),
        };
        addDemoQuiz(demoQuiz);
      }

      Alert.alert('Kuis Berhasil Dibuat!', `"${payload.title}" kini aktif di Arena.`);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Gagal Menyimpan Kuis', (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Buat Kuis Interaktif</Text>
            <Text style={styles.headerSub}>Mode Dosen • Pilihan Ganda, Isian & Polling</Text>
          </View>
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <AppCard style={styles.card}>
          <Text style={styles.label}>Mata Kuliah</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {courses.map((c) => {
              const active = c.id === selectedCourseId;
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setSelectedCourseId(c.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.code}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>Judul Kuis</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Kuis Pertemuan 7 — State & Hooks"
            placeholderTextColor={COLORS.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Deskripsi Singkat</Text>
          <TextInput
            style={styles.input}
            placeholder="Opsional..."
            placeholderTextColor={COLORS.textMuted}
            value={description}
            onChangeText={setDescription}
          />

          <Text style={styles.label}>Mode & Pengaturan</Text>
          <View style={styles.chipRow}>
            {(['LIVE', 'SELF_PACED', 'BATTLE'] as QuizMode[]).map((m) => {
              const active = mode === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMode(m)}
                  style={[styles.chip, active && styles.chipMintActive]}
                >
                  <Text style={[styles.chipText, active && { color: COLORS.primaryDark }]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.rowDual}>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLbl}>Timer / Soal</Text>
              <View style={styles.chipRow}>
                {[15, 20, 30].map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    onPress={() => setDurationPerQ(sec)}
                    style={[styles.smallChip, durationPerQ === sec && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, durationPerQ === sec && styles.chipTextActive]}>
                      {sec}s
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLbl}>Hadiah XP</Text>
              <View style={styles.chipRow}>
                {[100, 150, 200].map((xp) => (
                  <TouchableOpacity
                    key={xp}
                    onPress={() => setXpReward(xp)}
                    style={[styles.smallChip, xpReward === xp && styles.chipMintActive]}
                  >
                    <Text style={[styles.chipText, xpReward === xp && { color: COLORS.primaryDark }]}>
                      +{xp}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <Text style={styles.label}>Kontrol Wayground</Text>
          <View style={styles.chipRow}>
            {(['STUDENT_PACED', 'INSTRUCTOR_PACED'] as const).map((pm) => (
              <TouchableOpacity
                key={pm}
                onPress={() => setPacingMode(pm)}
                style={[styles.smallChip, { flex: 1, alignItems: 'center' }, pacingMode === pm && styles.chipActive]}
              >
                <Text style={[styles.chipText, pacingMode === pm && styles.chipTextActive]}>
                  {pm === 'STUDENT_PACED' ? 'Student-Paced' : 'Instructor-Paced'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
            <Text style={styles.miniLbl}>Aktifkan Power-Ups (2X, 50-50, Freeze)</Text>
            <Switch value={enablePowerUps} onValueChange={setEnablePowerUps} trackColor={{ true: COLORS.primary, false: COLORS.border }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.miniLbl}>Aktifkan Redemption Soal Salah</Text>
            <Switch value={enableRedemption} onValueChange={setEnableRedemption} trackColor={{ true: COLORS.primary, false: COLORS.border }} />
          </View>
        </AppCard>

        {/* Questions Builder */}
        <View style={styles.qSectionHeader}>
          <Text style={styles.sectionTitle}>Daftar Soal ({questions.length})</Text>
          <TouchableOpacity onPress={addQuestion} style={styles.addQBtn}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.addQText}>Tambah Soal</Text>
          </TouchableOpacity>
        </View>

        {questions.map((q, idx) => (
          <AppCard key={q.key} style={styles.qCard}>
            <View style={styles.qCardTop}>
              <Text style={styles.qIndex}>Soal #{idx + 1}</Text>
              {questions.length > 1 ? (
                <TouchableOpacity onPress={() => removeQuestion(q.key)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {QUESTION_TYPES.map((t) => {
                const active = q.type === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => updateQuestion(q.key, { type: t.key })}
                    style={[styles.smallChip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TextInput
              style={styles.input}
              placeholder="Tulis pertanyaan..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              value={q.prompt}
              onChangeText={(val) => updateQuestion(q.key, { prompt: val })}
            />

            {q.type === 'SHORT_ANSWER' || q.type === 'FILL_BLANK' ? (
              <TextInput
                style={styles.input}
                placeholder={
                  q.type === 'FILL_BLANK'
                    ? 'Jawaban rumpang (pisahkan sinonim dengan | , cth: WebSocket|Socket.io)'
                    : 'Jawaban benar yang diharapkan (cth: Haversine)'
                }
                placeholderTextColor={COLORS.textMuted}
                value={q.correctAnswer}
                onChangeText={(val) => updateQuestion(q.key, { correctAnswer: val })}
              />
            ) : (
              <View style={{ gap: 8 }}>
                {q.type === 'REORDER' ? (
                  <Text style={styles.hint}>Isi urutan langkah yang benar dari atas ke bawah:</Text>
                ) : q.type !== 'POLL' ? (
                  <Text style={styles.hint}>
                    {q.type === 'MULTI_SELECT'
                      ? 'Ketuk lingkaran untuk memilih beberapa kunci jawaban benar:'
                      : 'Ketuk lingkaran di kiri untuk menandai kunci jawaban:'}
                  </Text>
                ) : null}
                {q.options.map((opt, optIdx) => {
                  const isCorrect =
                    q.type === 'MULTI_SELECT'
                      ? q.correctAnswer.split('||').includes(opt)
                      : q.correctAnswer === opt && q.type !== 'POLL' && q.type !== 'REORDER';
                  return (
                    <View key={`${q.key}-opt-${optIdx}`} style={styles.optRow}>
                      {q.type !== 'POLL' && q.type !== 'REORDER' ? (
                        <TouchableOpacity
                          onPress={() => {
                            if (q.type === 'MULTI_SELECT') {
                              const parts = q.correctAnswer.split('||').filter(Boolean);
                              const nextParts = parts.includes(opt)
                                ? parts.filter((p) => p !== opt)
                                : [...parts, opt];
                              updateQuestion(q.key, { correctAnswer: nextParts.join('||') });
                            } else {
                              updateQuestion(q.key, { correctAnswer: opt });
                            }
                          }}
                          style={[styles.checkCircle, isCorrect && styles.checkCircleActive]}
                        >
                          {isCorrect ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                        </TouchableOpacity>
                      ) : null}
                      <TextInput
                        style={[styles.input, { flex: 1, marginBottom: 0 }]}
                        value={opt}
                        editable={q.type !== 'TRUE_FALSE'}
                        onChangeText={(val) => updateOption(q.key, optIdx, val)}
                      />
                    </View>
                  );
                })}
              </View>
            )}
          </AppCard>
        ))}

        <PrimaryButton
          title="Publikasikan Kuis Sekarang"
          icon="rocket-outline"
          loading={saving}
          onPress={handleSaveQuiz}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  scroll: { padding: SPACING.xl, paddingBottom: 40, gap: 14 },
  card: { gap: 10 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  miniLbl: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { borderColor: COLORS.periwinkle, backgroundColor: COLORS.periwinkleSoft },
  chipMintActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.periwinkle },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  rowDual: { flexDirection: 'row', gap: 12, marginTop: 4 },
  qSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.text },
  addQBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  addQText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  qCard: { gap: 10 },
  qCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qIndex: { fontSize: 14.5, fontWeight: '800', color: COLORS.periwinkle },
  hint: { fontSize: 11.5, color: COLORS.textSecondary },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.4,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
});
