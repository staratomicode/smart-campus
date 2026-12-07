import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { ScoreArcGauge } from '../../components/EStudyIllustrations';
import { PastelBackdrop } from '../../components/PastelBackdrop';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ProgressBar } from '../../components/ProgressBar';
import { useAuth } from '../../context/AuthContext';
import { DEMO_QUIZZES } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';

export function BattleQuizScreen() {
  const navigation = useNavigation<any>();
  const { user, isLiveMode, addLocalXp, refreshProfile } = useAuth();
  const battleQuiz = DEMO_QUIZZES[1];
  const questions = battleQuiz.questions || [];

  const [idx, setIdx] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          handleAnswer('');
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [idx, finished]);

  async function handleAnswer(option: string) {
    const q = questions[idx];
    if (!q) return;

    const isCorrect = option === q.correctAnswer;
    const speedBonus = secondsLeft >= 8 ? 50 : 20;
    const nextMyScore = myScore + (isCorrect ? 100 + speedBonus + combo * 25 : 0);
    const botGotIt = Math.random() > 0.35;
    const nextBotScore = botScore + (botGotIt ? 110 : 0);

    setMyScore(nextMyScore);
    setBotScore(nextBotScore);
    setCombo(isCorrect ? combo + 1 : 0);

    if (idx < questions.length - 1) {
      setIdx(idx + 1);
      setSecondsLeft(15);
    } else {
      setFinished(true);
      const won = nextMyScore >= nextBotScore;
      if (isLiveMode) {
        await apiRequest('/gamification/battle/finish', {
          method: 'POST',
          body: JSON.stringify({ won, score: nextMyScore, courseId: battleQuiz.courseId }),
        }).catch(() => undefined);
        await refreshProfile();
      } else {
        addLocalXp(won ? 120 : 40);
      }
    }
  }

  const currentQ = questions[idx];
  const totalPool = Math.max(1, myScore + botScore);

  if (finished) {
    const won = myScore >= botScore;
    return (
      <PastelBackdrop>
        <SafeAreaView style={styles.finishSafe}>
          <ScoreArcGauge
            percent={won ? 100 : 65}
            subtitle={`${myScore} vs ${botScore}`}
          />
          <Text style={styles.finishTitle}>{won ? 'Anda Menang Duel!' : 'Duel Selesai!'}</Text>
          <Text style={styles.finishSub}>
            Skor Akhir {myScore} melawan Siti R. ({botScore}) • Hadiah +{won ? 120 : 40} XP
          </Text>
          <View style={styles.finishBtns}>
            <PrimaryButton
              title="Main Duel Lagi"
              icon="refresh"
              onPress={() => {
                setIdx(0);
                setMyScore(0);
                setBotScore(0);
                setCombo(0);
                setSecondsLeft(15);
                setFinished(false);
              }}
            />
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ alignItems: 'center', padding: 8 }}>
              <Text style={{ color: COLORS.textSecondary, fontWeight: '600', fontSize: 15 }}>
                Kembali ke Arena
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </PastelBackdrop>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Battle Trivia 1v1 • IF304</Text>
          <View style={styles.timerBox}>
            <Text style={styles.timerBoxText}>{String(secondsLeft).padStart(2, '0')}s</Text>
          </View>
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Scoreboard */}
        <AppCard style={styles.vsCard}>
          <View style={styles.vsRow}>
            <View style={styles.playerCol}>
              <Avatar name={user?.fullName || 'Anda'} size={46} color={COLORS.primary} />
              <Text style={styles.playerName}>{user?.fullName?.split(' ')[0] || 'Anda'}</Text>
              <Text style={styles.playerScore}>{myScore}</Text>
            </View>
            <BadgePill label="VS" color={COLORS.periwinkle} backgroundColor={COLORS.periwinkleSoft} />
            <View style={styles.playerCol}>
              <Avatar name="Siti Rahmawati" size={46} color={COLORS.coral} />
              <Text style={styles.playerName}>Siti R.</Text>
              <Text style={[styles.playerScore, { color: COLORS.coral }]}>{botScore}</Text>
            </View>
          </View>
          <ProgressBar
            progress={myScore / totalPool}
            color={COLORS.primary}
            trackColor={COLORS.coralSoft}
            height={8}
          />
        </AppCard>

        {currentQ ? (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <BadgePill
                label={`Ronde ${idx + 1}/${questions.length}`}
                color={COLORS.periwinkle}
                backgroundColor={COLORS.periwinkleSoft}
              />
              {combo > 0 ? (
                <BadgePill
                  label={`Combo x${combo}`}
                  color={COLORS.coral}
                  backgroundColor={COLORS.coralSoft}
                  icon="flame"
                />
              ) : null}
            </View>
            <Text style={styles.prompt}>{currentQ.prompt}</Text>
            {(currentQ.options || []).map((opt) => (
              <TouchableOpacity
                key={opt}
                activeOpacity={0.85}
                style={styles.optBtn}
                onPress={() => handleAnswer(opt)}
              >
                <View style={styles.optCircle} />
                <Text style={styles.optText}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerTitle: { flex: 1, fontSize: 17.5, fontWeight: '800', color: COLORS.text },
  timerBox: {
    borderWidth: 1.3,
    borderColor: COLORS.periwinkle,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
  },
  timerBoxText: { fontSize: 14.5, fontWeight: '700', color: COLORS.periwinkle },
  scroll: { padding: SPACING.xl, gap: 16 },
  vsCard: { gap: 12 },
  vsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  playerCol: { alignItems: 'center', width: '34%', gap: 4 },
  playerName: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  playerScore: { fontSize: 22, fontWeight: '900', color: COLORS.primary },
  prompt: { fontSize: 18, fontWeight: '700', color: COLORS.text, lineHeight: 26 },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    ...SHADOWS.card,
  },
  optCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  optText: { fontSize: 15, fontWeight: '600', color: COLORS.text, flex: 1 },
  finishSafe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  finishTitle: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginTop: 18 },
  finishSub: {
    fontSize: 14.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 8,
  },
  finishBtns: { width: '100%', marginTop: 28, gap: 12 },
});
