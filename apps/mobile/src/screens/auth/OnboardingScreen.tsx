import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EStudyLogo } from '../../components/EStudyIllustrations';
import { PastelBackdrop } from '../../components/PastelBackdrop';
import { PrimaryButton } from '../../components/PrimaryButton';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const HIGHLIGHTS = [
  {
    icon: 'qr-code-outline' as const,
    color: COLORS.primary,
    bg: COLORS.primarySoft,
    title: 'Absensi Real-Time Anti-Titip',
    desc: 'QR Dinamis 15 detik + validasi GPS radius kelas',
  },
  {
    icon: 'trophy-outline' as const,
    color: COLORS.periwinkle,
    bg: COLORS.periwinkleSoft,
    title: 'Kuis Interaktif & Battle 1v1',
    desc: 'Kumpulkan XP, streak harian & naik leaderboard',
  },
  {
    icon: 'chatbubbles-outline' as const,
    color: COLORS.coral,
    bg: COLORS.coralSoft,
    title: 'Obrolan Kelas, Voice Note & Call',
    desc: 'Diskusi terstruktur dengan thread & video call',
  },
];

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  return (
    <PastelBackdrop>
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerBrand}>
          <EStudyLogo size={76} />
          <Text style={styles.title}>Smart Campus</Text>
          <Text style={styles.subtitle}>Belajar & Absensi Kampus Modern</Text>
        </View>

        <View style={styles.cardsWrap}>
          {HIGHLIGHTS.map((h) => (
            <View key={h.title} style={styles.featureRow}>
              <View style={[styles.iconCircle, { backgroundColor: h.bg }]}>
                <Ionicons name={h.icon} size={22} color={h.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featTitle}>{h.title}</Text>
                <Text style={styles.featDesc}>{h.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <PrimaryButton title="Mulai Sekarang" icon="arrow-forward" onPress={onComplete} />
        </View>
      </SafeAreaView>
    </PastelBackdrop>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xl,
  },
  centerBrand: { alignItems: 'center', marginTop: 18 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4, color: COLORS.text, marginTop: 14 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: 5 },
  cardsWrap: { gap: 10 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  featDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  footer: { paddingBottom: 8 },
});
