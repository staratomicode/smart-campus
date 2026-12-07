import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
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
import { ScoreArcGauge } from '../../components/EStudyIllustrations';
import { PastelBackdrop } from '../../components/PastelBackdrop';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { DEMO_QUIZZES } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { PowerUpCode, Quiz, QuizQuestion } from '../../types';

interface PowerUpItem {
  code: PowerUpCode;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  used: boolean;
}

const INITIAL_POWERUPS: PowerUpItem[] = [
  {
    code: 'DOUBLE_SCORE',
    label: '2X Skor',
    desc: 'Gandakan poin soal ini',
    icon: 'flash',
    color: COLORS.primary,
    bg: COLORS.primarySoft,
    used: false,
  },
  {
    code: 'FIFTY_FIFTY',
    label: '50-50',
    desc: 'Hapus opsi salah',
    icon: 'cut',
    color: COLORS.periwinkle,
    bg: COLORS.periwinkleSoft,
    used: false,
  },
  {
    code: 'TIME_FREEZE',
    label: 'Freeze 10s',
    desc: 'Bekukan timer',
    icon: 'snow',
    color: COLORS.cyan,
    bg: COLORS.cyanSoft,
    used: false,
  },
  {
    code: 'STREAK_SAVER',
    label: 'Streak Saver',
    desc: 'Lindungi streak',
    icon: 'flame',
    color: COLORS.coral,
    bg: COLORS.coralSoft,
    used: false,
  },
  {
    code: 'IMMUNITY',
    label: 'Immunity',
    desc: 'Coba lagi jika salah',
    icon: 'shield-checkmark',
    color: COLORS.amber,
    bg: COLORS.amberSoft,
    used: false,
  },
];

function isQuestionCorrect(q: QuizQuestion, rawAnswer: string): boolean {
  const userAns = (rawAnswer || '').trim();
  if (q.type === 'POLL') return userAns.length > 0;
  const expected = (q.correctAnswer || '').trim();
  if (!expected) return false;

  if (q.type === 'MULTI_SELECT') {
    const u = userAns.split('||').map((s) => s.trim().toLowerCase()).filter(Boolean).sort();
    const e = expected.split('||').map((s) => s.trim().toLowerCase()).filter(Boolean).sort();
    return u.length === e.length && u.every((v, i) => v === e[i]);
  }
  if (q.type === 'REORDER') {
    const u = userAns.split('||').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const e = expected.split('||').map((s) => s.trim().toLowerCase()).filter(Boolean);
    return u.length === e.length && u.every((v, i) => v === e[i]);
  }
  if (q.type === 'FILL_BLANK' || q.type === 'SHORT_ANSWER') {
    const accepted = expected.split('|').map((s) => s.trim().toLowerCase()).filter(Boolean);
    return accepted.includes(userAns.toLowerCase());
  }
  return userAns.toLowerCase() === expected.toLowerCase();
}

export function QuizPlayScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user, isLiveMode, addLocalXp, refreshProfile } = useAuth();

  const [quiz, setQuiz] = useState<Quiz>(route.params?.quiz || DEMO_QUIZZES[0]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [reorderLists, setReorderLists] = useState<Record<string, string[]>>({});
  const [secondsLeft, setSecondsLeft] = useState(quiz.durationPerQ || 20);
  const [totalElapsed, setTotalElapsed] = useState(0);

  // Wayground Gameplay States
  const [liveScore, setLiveScore] = useState(0);
  const [bonusScore, setBonusScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [powerUps, setPowerUps] = useState<PowerUpItem[]>(INITIAL_POWERUPS);
  const [doubleActive, setDoubleActive] = useState(false);
  const [freezeSeconds, setFreezeSeconds] = useState(0);
  const [saverArmed, setSaverArmed] = useState(false);
  const [immunityArmed, setImmunityArmed] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<string[]>([]);
  const [powerUpsUsed, setPowerUpsUsed] = useState<string[]>([]);

  // Per-question instant feedback + Redemption phase
  const [feedback, setFeedback] = useState<{
    checked: boolean;
    isCorrect: boolean;
    pointsEarned: number;
    speedBonus: number;
    message: string;
  } | null>(null);
  const [missedQueue, setMissedQueue] = useState<QuizQuestion[]>([]);
  const [inRedemption, setInRedemption] = useState(false);
  const [redemptionIndex, setRedemptionIndex] = useState(0);
  const [redeemedCount, setRedeemedCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [result, setResult] = useState<{
    score: number;
    bonusScore: number;
    maxScore: number;
    correctCount: number;
    totalCount: number;
    accuracyPercent: number;
    xpEarned: number;
    maxStreak: number;
    redeemedCount: number;
  } | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const checkingRef = useRef(false);

  useEffect(() => {
    if (isLiveMode && route.params?.quizId && !route.params?.quiz?.questions?.length) {
      apiRequest<Quiz>(`/quizzes/${route.params.quizId}`)
        .then((q) => {
          setQuiz(q);
          setSecondsLeft(q.durationPerQ || 20);
        })
        .catch(() => undefined);
    }
  }, [route.params?.quizId, isLiveMode]);

  useEffect(() => {
    if (!isLiveMode || !quiz?.id) return;
    const socket = connectSocket();
    socket.emit('quiz:join_live', { quizId: quiz.id });

    const onHostState = (state: {
      action?: string;
      currentQuestionIndex?: number;
      pacingMode?: 'STUDENT_PACED' | 'INSTRUCTOR_PACED';
    }) => {
      if (state?.pacingMode === 'INSTRUCTOR_PACED' && typeof state.currentQuestionIndex === 'number') {
        setFeedback(null);
        setCurrentIndex(state.currentQuestionIndex);
        setSecondsLeft(quiz.durationPerQ || 20);
      }
    };
    socket.on('quiz:host_state', onHostState);
    return () => {
      socket.off('quiz:host_state', onHostState);
    };
  }, [quiz.id, isLiveMode]);

  const questions = quiz.questions || [];
  const activeQuestion: QuizQuestion | undefined = inRedemption
    ? missedQueue[redemptionIndex]
    : questions[currentIndex];

  // Initialize default REORDER list when entering a REORDER question
  useEffect(() => {
    if (activeQuestion?.type === 'REORDER' && !reorderLists[activeQuestion.id]) {
      const initialOpts = [...(activeQuestion.options || [])];
      setReorderLists((prev) => ({ ...prev, [activeQuestion.id]: initialOpts }));
      setAnswers((prev) => ({ ...prev, [activeQuestion.id]: initialOpts.join('||') }));
    }
  }, [activeQuestion?.id]);

  // Countdown + Freeze timer
  useEffect(() => {
    if (result || feedback?.checked) return;
    const timer = setInterval(() => {
      setTotalElapsed((t) => t + 1);
      if (freezeSeconds > 0) {
        setFreezeSeconds((f) => Math.max(0, f - 1));
        return;
      }
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          handleLockAnswer(true);
          return quiz.durationPerQ || 20;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [currentIndex, redemptionIndex, inRedemption, result, feedback?.checked, freezeSeconds]);

  function activatePowerUp(item: PowerUpItem) {
    if (item.used || feedback?.checked || !activeQuestion) return;
    setPowerUps((prev) => prev.map((p) => (p.code === item.code ? { ...p, used: true } : p)));
    setPowerUpsUsed((prev) => [...prev, item.code]);

    if (item.code === 'DOUBLE_SCORE') {
      setDoubleActive(true);
    } else if (item.code === 'FIFTY_FIFTY') {
      if (isLiveMode && !activeQuestion.correctAnswer) {
        apiRequest<{ eliminatedOptions: string[] }>(`/quizzes/${quiz.id}/fifty-fifty`, {
          method: 'POST',
          body: JSON.stringify({ questionId: activeQuestion.id }),
        })
          .then((r) => setEliminatedOptions(r.eliminatedOptions || []))
          .catch(() => undefined);
      } else {
        const opts = activeQuestion.options || [];
        const wrongOpts = opts.filter((o) => o !== activeQuestion.correctAnswer);
        setEliminatedOptions(wrongOpts.slice(0, Math.max(1, Math.floor(wrongOpts.length / 2))));
      }
    } else if (item.code === 'TIME_FREEZE') {
      setFreezeSeconds(10);
    } else if (item.code === 'STREAK_SAVER') {
      setSaverArmed(true);
    } else if (item.code === 'IMMUNITY') {
      setImmunityArmed(true);
    }
  }

  function selectSingleOption(val: string) {
    if (!activeQuestion || feedback?.checked) return;
    setAnswers((prev) => ({ ...prev, [activeQuestion.id]: val }));
  }

  function toggleMultiOption(val: string) {
    if (!activeQuestion || feedback?.checked) return;
    const cur = (answers[activeQuestion.id] || '')
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = cur.includes(val);
    const next = exists ? cur.filter((x) => x !== val) : [...cur, val];
    setAnswers((prev) => ({ ...prev, [activeQuestion.id]: next.join('||') }));
  }

  function moveReorderOption(idx: number, dir: -1 | 1) {
    if (!activeQuestion || feedback?.checked) return;
    const list = [...(reorderLists[activeQuestion.id] || activeQuestion.options || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const tmp = list[idx];
    list[idx] = list[target];
    list[target] = tmp;
    setReorderLists((prev) => ({ ...prev, [activeQuestion.id]: list }));
    setAnswers((prev) => ({ ...prev, [activeQuestion.id]: list.join('||') }));
  }

  async function handleLockAnswer(timedOut = false) {
    if (!activeQuestion || feedback?.checked || checkingRef.current) return;
    const rawAns = answersRef.current[activeQuestion.id] || '';

    let ok = false;
    let revealedAnswer = activeQuestion.correctAnswer ?? null;

    if (isLiveMode && activeQuestion.correctAnswer == null) {
      checkingRef.current = true;
      try {
        const res = await apiRequest<{
          isCorrect: boolean;
          immunityTriggered?: boolean;
          correctAnswer: string | null;
        }>(`/quizzes/${quiz.id}/check-answer`, {
          method: 'POST',
          body: JSON.stringify({
            questionId: activeQuestion.id,
            answer: timedOut ? '' : rawAns,
            immunityArmed: !timedOut && immunityArmed,
          }),
        });
        if (res.immunityTriggered) {
          setImmunityArmed(false);
          Alert.alert('Immunity Aktif!', 'Jawaban sebelumnya belum tepat — pilih jawaban lain!');
          return;
        }
        ok = !timedOut && res.isCorrect;
        revealedAnswer = res.correctAnswer;
      } catch (err) {
        if (!timedOut) {
          Alert.alert('Gagal Memeriksa Jawaban', (err as Error).message);
          return;
        }
      } finally {
        checkingRef.current = false;
      }
    } else {
      ok = !timedOut && isQuestionCorrect(activeQuestion, rawAns);
      // Immunity grants a second chance once before locking!
      if (!ok && immunityArmed && !timedOut) {
        setImmunityArmed(false);
        Alert.alert('Immunity Aktif!', 'Jawaban sebelumnya belum tepat — pilih jawaban lain!');
        return;
      }
    }

    const totalDur = quiz.durationPerQ || 20;
    const speedBonus = ok ? Math.round((secondsLeft / totalDur) * 60) : 0;
    const nextStreak = ok ? streak + 1 : saverArmed ? streak : 0;
    if (!ok && saverArmed) setSaverArmed(false);

    const streakBonus = ok && nextStreak >= 2 ? nextStreak * 15 : 0;
    const multiplier = doubleActive ? 2 : 1;
    const baseEarned = ok ? (inRedemption ? 75 : activeQuestion.points) : 0;
    const extraBonus = ok ? (speedBonus + streakBonus) * multiplier + (doubleActive ? baseEarned : 0) : 0;
    const totalEarned = baseEarned + extraBonus;

    const nextLiveScore = liveScore + totalEarned;
    setLiveScore(nextLiveScore);
    setBonusScore((b) => b + extraBonus);
    setStreak(nextStreak);
    setMaxStreak((m) => Math.max(m, nextStreak));
    setDoubleActive(false);

    if (inRedemption && ok) {
      setRedeemedCount((c) => c + 1);
    } else if (!inRedemption && !ok && activeQuestion.type !== 'POLL') {
      setMissedQueue((prev) =>
        prev.some((m) => m.id === activeQuestion.id) ? prev : [...prev, activeQuestion],
      );
    }

    if (isLiveMode && quiz.id) {
      connectSocket().emit('quiz:answer_progress', {
        quizId: quiz.id,
        userId: user?.id || 'me',
        fullName: user?.fullName || 'Mahasiswa',
        questionId: activeQuestion.id,
        orderIndex: activeQuestion.orderIndex,
        isCorrect: ok,
        currentScore: nextLiveScore,
        streak: nextStreak,
      });
    }

    setFeedback({
      checked: true,
      isCorrect: ok,
      pointsEarned: totalEarned,
      speedBonus,
      message:
        activeQuestion.type === 'POLL'
          ? 'Suara polling Anda tercatat!'
          : ok
            ? `Benar! +${totalEarned} Poin`
            : `Kurang tepat! Kunci: ${(revealedAnswer || '-').replace(/\|\|/g, ' → ')}`,
    });
  }

  async function handleProceedAfterFeedback() {
    setFeedback(null);
    setEliminatedOptions([]);
    setFreezeSeconds(0);

    if (inRedemption) {
      if (redemptionIndex < missedQueue.length - 1) {
        setRedemptionIndex((i) => i + 1);
        setSecondsLeft(quiz.durationPerQ || 20);
        return;
      }
      await submitFinalQuiz();
      return;
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSecondsLeft(quiz.durationPerQ || 20);
      return;
    }

    // Enter Wayground Redemption Phase if enabled & player missed 1+ questions
    if (quiz.enableRedemption !== false && missedQueue.length > 0) {
      setInRedemption(true);
      setRedemptionIndex(0);
      setSecondsLeft(quiz.durationPerQ || 20);
      return;
    }

    await submitFinalQuiz();
  }

  async function submitFinalQuiz() {
    setSubmitting(true);
    try {
      if (isLiveMode) {
        const res = await apiRequest<any>(`/quizzes/${quiz.id}/submit`, {
          method: 'POST',
          body: JSON.stringify({
            answers: answersRef.current,
            timeSpentSec: totalElapsed,
            bonusScore,
            maxStreak,
            redeemedCount,
            powerUpsUsed,
          }),
        });
        setResult({
          score: res.score,
          bonusScore: res.bonusScore ?? bonusScore,
          maxScore: res.maxScore,
          correctCount: res.correctCount,
          totalCount: res.totalCount,
          accuracyPercent: res.accuracyPercent,
          xpEarned: res.xpEarned,
          maxStreak,
          redeemedCount,
        });
        await refreshProfile();
      } else {
        let baseScore = 0;
        let maxScore = 0;
        let correctCount = 0;
        let gradable = 0;
        for (const q of questions) {
          maxScore += q.points;
          const ua = (answersRef.current[q.id] || '').trim();
          if (q.type === 'POLL') {
            if (ua) baseScore += q.points;
          } else {
            gradable += 1;
            if (isQuestionCorrect(q, ua)) {
              correctCount += 1;
              baseScore += q.points;
            }
          }
        }
        const totalScore = baseScore + bonusScore;
        const xpEarned = Math.max(
          35,
          Math.round((quiz.xpReward || 100) * (baseScore / Math.max(1, maxScore))) +
            Math.min(50, Math.round(bonusScore / 20)),
        );
        addLocalXp(xpEarned);
        setResult({
          score: totalScore,
          bonusScore,
          maxScore,
          correctCount,
          totalCount: gradable || questions.length,
          accuracyPercent: gradable > 0 ? Math.round((correctCount / gradable) * 100) : 100,
          xpEarned,
          maxStreak,
          redeemedCount,
        });
      }
    } catch (e) {
      Alert.alert('Gagal Mengirim Kuis', (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  // Result View matching Achieved Badge.png + Wayground breakdown
  if (result) {
    return (
      <PastelBackdrop>
        <SafeAreaView style={styles.resultSafe}>
          <ScoreArcGauge
            percent={result.accuracyPercent}
            subtitle={`${result.correctCount} dari ${result.totalCount}`}
          />
          <Text style={styles.congratsTitle}>Selamat!</Text>
          <Text style={styles.congratsBody}>
            Skor Wayground Anda: <Text style={{ fontWeight: '900', color: COLORS.text }}>{result.score}</Text> Poin •{' '}
            <Text style={{ fontWeight: '800', color: COLORS.primary }}>+{result.xpEarned} XP</Text>
          </Text>

          <View style={styles.resultPillsGrid}>
            <BadgePill
              label={`Bonus Speed/Power-Up: +${result.bonusScore}`}
              color={COLORS.periwinkle}
              backgroundColor="#FFFFFF"
              icon="flash"
            />
            <BadgePill
              label={`Max Streak: ${result.maxStreak}x`}
              color={COLORS.coral}
              backgroundColor="#FFFFFF"
              icon="flame"
            />
            {result.redeemedCount > 0 ? (
              <BadgePill
                label={`Redemption: ${result.redeemedCount} Soal Ditebus`}
                color={COLORS.primary}
                backgroundColor="#FFFFFF"
                icon="refresh-circle"
              />
            ) : null}
          </View>

          <View style={styles.resultBtns}>
            <PrimaryButton
              title="Lihat Analitik Soal"
              onPress={() => navigation.replace('QuizAnalytics', { quizId: quiz.id, quiz })}
            />
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.skipNowBtn}>
              <Text style={styles.skipNowText}>Kembali ke Arena</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </PastelBackdrop>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.md }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {inRedemption ? 'Mode Redemption 🔥' : quiz.course?.title || quiz.title}
            </Text>
            <Text style={styles.headerSub}>
              {inRedemption
                ? `Tebus Soal Salah (${redemptionIndex + 1}/${missedQueue.length})`
                : `Soal ${currentIndex + 1} dari ${questions.length}`}
            </Text>
          </View>
          {streak > 0 ? (
            <BadgePill
              label={`🔥 ${streak}x`}
              color={COLORS.coral}
              backgroundColor={COLORS.coralSoft}
            />
          ) : null}
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Boxed Score & Timer Counters (matches Test.png) */}
        <View style={styles.metaBar}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
            {doubleActive ? (
              <BadgePill label="2X Aktif" color={COLORS.primary} backgroundColor={COLORS.primarySoft} icon="flash" />
            ) : null}
            {saverArmed ? (
              <BadgePill label="Streak Saver" color={COLORS.coral} backgroundColor={COLORS.coralSoft} icon="flame" />
            ) : null}
            {immunityArmed ? (
              <BadgePill label="Immunity" color={COLORS.amber} backgroundColor={COLORS.amberSoft} icon="shield-checkmark" />
            ) : null}
          </View>

          <View style={styles.countersWrap}>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.counterLabel}>Skor</Text>
              <View style={styles.periwinkleBox}>
                <Text style={styles.periwinkleVal}>{String(liveScore).padStart(3, '0')}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.counterLabel}>{freezeSeconds > 0 ? 'Beku ❄️' : 'Waktu'}</Text>
              <View
                style={[
                  styles.periwinkleBox,
                  freezeSeconds > 0 && { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanSoft },
                ]}
              >
                <Text
                  style={[
                    styles.periwinkleVal,
                    secondsLeft <= 5 && freezeSeconds === 0 && { color: COLORS.danger },
                    freezeSeconds > 0 && { color: COLORS.cyan },
                  ]}
                >
                  {freezeSeconds > 0 ? `${freezeSeconds}s` : `${String(secondsLeft).padStart(2, '0')}s`}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Wayground Power-Up Dock */}
        {quiz.enablePowerUps !== false && !inRedemption ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.powerDock}
          >
            {powerUps.map((p) => (
              <TouchableOpacity
                key={p.code}
                disabled={p.used || Boolean(feedback?.checked)}
                onPress={() => activatePowerUp(p)}
                style={[
                  styles.powerChip,
                  { backgroundColor: p.used ? COLORS.surfaceMuted : p.bg, opacity: p.used ? 0.45 : 1 },
                ]}
              >
                <Ionicons name={p.icon} size={15} color={p.used ? COLORS.textMuted : p.color} />
                <Text style={[styles.powerChipText, { color: p.used ? COLORS.textMuted : p.color }]}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {activeQuestion ? (
          <View style={{ gap: 14 }}>
            <BadgePill
              label={
                activeQuestion.type === 'MULTIPLE_CHOICE'
                  ? 'Pilihan Ganda'
                  : activeQuestion.type === 'TRUE_FALSE'
                    ? 'Benar / Salah'
                    : activeQuestion.type === 'MULTI_SELECT'
                      ? 'Multi-Select (Pilih Semua yang Benar)'
                      : activeQuestion.type === 'REORDER'
                        ? 'Susun Urutan (↑ / ↓)'
                        : activeQuestion.type === 'FILL_BLANK'
                          ? 'Isi Rumpang'
                          : activeQuestion.type === 'SHORT_ANSWER'
                            ? 'Isian Singkat'
                            : 'Polling Kelas'
              }
              color={COLORS.periwinkle}
              backgroundColor={COLORS.periwinkleSoft}
            />

            <Text style={styles.prompt}>{activeQuestion.prompt}</Text>

            {/* Renderer by Question Type */}
            {activeQuestion.type === 'SHORT_ANSWER' || activeQuestion.type === 'FILL_BLANK' ? (
              <TextInput
                style={styles.shortInput}
                editable={!feedback?.checked}
                placeholder={
                  activeQuestion.type === 'FILL_BLANK'
                    ? 'Ketik kata untuk mengisi [_____]...'
                    : 'Ketik jawaban singkat Anda...'
                }
                placeholderTextColor={COLORS.textMuted}
                value={answers[activeQuestion.id] || ''}
                onChangeText={selectSingleOption}
              />
            ) : activeQuestion.type === 'REORDER' ? (
              <View style={{ gap: 10 }}>
                {(reorderLists[activeQuestion.id] || activeQuestion.options || []).map((item, idx, arr) => (
                  <AppCard key={item} style={styles.reorderCard}>
                    <View style={styles.orderNum}>
                      <Text style={styles.orderNumText}>{idx + 1}</Text>
                    </View>
                    <Text style={[styles.optionText, { flex: 1 }]}>{item}</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        disabled={idx === 0 || Boolean(feedback?.checked)}
                        onPress={() => moveReorderOption(idx, -1)}
                        style={[styles.moveBtn, idx === 0 && { opacity: 0.35 }]}
                      >
                        <Ionicons name="arrow-up" size={16} color={COLORS.periwinkle} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={idx === arr.length - 1 || Boolean(feedback?.checked)}
                        onPress={() => moveReorderOption(idx, 1)}
                        style={[styles.moveBtn, idx === arr.length - 1 && { opacity: 0.35 }]}
                      >
                        <Ionicons name="arrow-down" size={16} color={COLORS.periwinkle} />
                      </TouchableOpacity>
                    </View>
                  </AppCard>
                ))}
              </View>
            ) : activeQuestion.type === 'MULTI_SELECT' ? (
              <View style={{ gap: 12 }}>
                {(activeQuestion.options || []).map((opt) => {
                  const chosen = (answers[activeQuestion.id] || '').split('||').includes(opt);
                  return (
                    <TouchableOpacity
                      key={opt}
                      activeOpacity={0.85}
                      disabled={Boolean(feedback?.checked)}
                      onPress={() => toggleMultiOption(opt)}
                      style={[styles.optionCard, chosen && styles.optionCardSelected]}
                    >
                      <View
                        style={[
                          styles.checkSquare,
                          chosen ? styles.checkCircleSelected : styles.checkCircleEmpty,
                        ]}
                      >
                        {chosen ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                      </View>
                      <Text style={[styles.optionText, chosen && styles.optionTextSelected]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                {(activeQuestion.options || []).map((opt) => {
                  if (eliminatedOptions.includes(opt)) {
                    return null;
                  }
                  const selected = answers[activeQuestion.id] === opt;
                  const wrongAfterCheck =
                    feedback?.checked && selected && !feedback.isCorrect && activeQuestion.type !== 'POLL';
                  const rightAfterCheck =
                    feedback?.checked && opt === activeQuestion.correctAnswer && activeQuestion.type !== 'POLL';
                  return (
                    <TouchableOpacity
                      key={opt}
                      activeOpacity={0.85}
                      disabled={Boolean(feedback?.checked)}
                      onPress={() => selectSingleOption(opt)}
                      style={[
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                        wrongAfterCheck && { borderColor: COLORS.danger, backgroundColor: COLORS.dangerSoft },
                        rightAfterCheck && { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
                      ]}
                    >
                      <View
                        style={[
                          styles.checkCircle,
                          wrongAfterCheck
                            ? { backgroundColor: COLORS.danger }
                            : selected || rightAfterCheck
                              ? styles.checkCircleSelected
                              : styles.checkCircleEmpty,
                        ]}
                      >
                        {wrongAfterCheck ? (
                          <Ionicons name="close" size={14} color="#FFFFFF" />
                        ) : selected || rightAfterCheck ? (
                          <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                        ) : null}
                      </View>
                      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Instant Feedback Banner */}
            {feedback?.checked ? (
              <AppCard
                style={{
                  borderColor: feedback.isCorrect ? COLORS.primary : COLORS.danger,
                  backgroundColor: feedback.isCorrect ? COLORS.primarySoft : COLORS.dangerSoft,
                  gap: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '800',
                    color: feedback.isCorrect ? COLORS.primaryDark : COLORS.danger,
                  }}
                >
                  {feedback.message}
                  {feedback.speedBonus > 0 ? ` (Speed +${feedback.speedBonus})` : ''}
                </Text>
                {activeQuestion.explanation ? (
                  <Text style={{ fontSize: 12.5, color: COLORS.text, lineHeight: 18 }}>
                    {activeQuestion.explanation}
                  </Text>
                ) : null}
              </AppCard>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.bottomWrap}>
        {feedback?.checked ? (
          <PrimaryButton
            title={
              inRedemption
                ? redemptionIndex < missedQueue.length - 1
                  ? 'Soal Redemption Berikutnya'
                  : 'Lihat Hasil Akhir'
                : currentIndex < questions.length - 1
                  ? 'Lanjut ke Soal Berikutnya'
                  : quiz.enableRedemption !== false && missedQueue.length > 0
                    ? `Masuk Redemption (${missedQueue.length} Soal)`
                    : 'Selesai & Lihat Skor'
            }
            loading={submitting}
            onPress={handleProceedAfterFeedback}
          />
        ) : (
          <PrimaryButton
            title="Kunci Jawaban"
            icon="checkmark-circle-outline"
            onPress={() => handleLockAnswer(false)}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 17.5, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  scroll: { padding: SPACING.xl, paddingBottom: 110 },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  countersWrap: { flexDirection: 'row', gap: 10 },
  counterLabel: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 3 },
  periwinkleBox: {
    minWidth: 48,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1.3,
    borderColor: COLORS.periwinkle,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  periwinkleVal: { fontSize: 15, fontWeight: '700', color: COLORS.periwinkle },
  powerDock: { gap: 8, paddingBottom: 14 },
  powerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  powerChipText: { fontSize: 12, fontWeight: '800' },
  prompt: { fontSize: 18, fontWeight: '700', color: COLORS.text, lineHeight: 26 },
  shortInput: {
    borderWidth: 1.4,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    backgroundColor: '#FFFFFF',
    padding: 16,
    fontSize: 15,
    color: COLORS.text,
    ...SHADOWS.card,
  },
  reorderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  orderNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.periwinkleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderNumText: { fontSize: 13, fontWeight: '800', color: COLORS.periwinkle },
  moveBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.periwinkleSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1.3,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    ...SHADOWS.card,
  },
  optionCardSelected: { borderColor: COLORS.primary },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleEmpty: { borderWidth: 1.2, borderColor: COLORS.border },
  checkCircleSelected: { backgroundColor: COLORS.primary },
  optionText: { flex: 1, fontSize: 14.5, fontWeight: '500', color: COLORS.text },
  optionTextSelected: { fontWeight: '700', color: COLORS.text },
  bottomWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 16,
    backgroundColor: 'rgba(250,250,255,0.94)',
  },
  resultSafe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  congratsTitle: { fontSize: 28, fontWeight: '700', color: COLORS.text, marginTop: 18 },
  congratsBody: {
    fontSize: 14.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 8,
  },
  resultPillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  resultBtns: { width: '100%', marginTop: 28, gap: 14 },
  skipNowBtn: { alignItems: 'center', paddingVertical: 8 },
  skipNowText: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '600' },
});
