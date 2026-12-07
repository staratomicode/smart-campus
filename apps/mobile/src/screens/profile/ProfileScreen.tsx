import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { CurvedHeader } from '../../components/CurvedHeader';
import { ProgressBar } from '../../components/ProgressBar';
import { REMINDER_STORAGE_KEY, ReminderModal, ReminderPreference } from '../../components/ReminderModal';
import { useAuth } from '../../context/AuthContext';
import { DEMO_BADGES } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SPACING } from '../../theme';
import { BadgeItem } from '../../types';

export function ProfileScreen() {
  const { user, isLiveMode, logout } = useAuth();
  const navigation = useNavigation<any>();
  const [badges, setBadges] = useState<BadgeItem[]>(DEMO_BADGES);
  const [attendanceRate, setAttendanceRate] = useState(94);
  const [reminderVisible, setReminderVisible] = useState(false);
  const [reminderPref, setReminderPref] = useState<ReminderPreference | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(REMINDER_STORAGE_KEY)
      .then((raw) => {
        if (raw) setReminderPref(JSON.parse(raw) as ReminderPreference);
      })
      .catch(() => undefined);

    if (!isLiveMode) return;
    apiRequest<{ badges: BadgeItem[] }>('/gamification/summary')
      .then((res) => {
        if (res.badges?.length) setBadges(res.badges);
      })
      .catch(() => undefined);

    apiRequest<{ summary: { attendancePercentage: number } }>('/attendance/my-history')
      .then((res) => {
        if (typeof res.summary?.attendancePercentage === 'number') {
          setAttendanceRate(res.summary.attendancePercentage);
        }
      })
      .catch(() => undefined);
  }, [isLiveMode]);

  const xpProgress = ((user?.xp ?? 2450) % 500) / 500;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved Header matching Profile.png */}
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>Profil</Text>
          <Ionicons name="settings-outline" size={22} color={COLORS.textMuted} />
        </View>
      </CurvedHeader>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Centered Avatar + Coral Pill Badge (matches Profile.png) */}
        <View style={styles.centerProfile}>
          <Avatar name={user?.fullName || 'User'} size={78} color={COLORS.periwinkle} />
          <Text style={styles.name}>{user?.fullName}</Text>
          <View style={styles.vipBadge}>
            <Text style={styles.vipText}>
              {user?.role === 'LECTURER'
                ? 'DOSEN • PENGAMPU'
                : user?.role === 'ADMIN'
                  ? 'ADMIN KAMPUS'
                  : `LV.${user?.level ?? 5} • MAHASISWA`}
            </Text>
          </View>
          <Text style={styles.sub}>
            {user?.nimOrNip || '220101045'} • {user?.department || 'Teknik Informatika'}
          </Text>
        </View>

        {/* Two Side-by-Side Tinted Circular Stats (matches "60 Hours" / "12 Course" in Profile.png) */}
        <View style={styles.dualMetrics}>
          <View style={styles.metricCol}>
            <View style={[styles.metricCircle, { backgroundColor: COLORS.periwinkleSoft }]}>
              <Ionicons name="school" size={24} color={COLORS.periwinkle} />
            </View>
            <Text style={styles.metricVal}>{attendanceRate}% Hadir</Text>
            <Text style={styles.metricSub}>Kehadiran Semester</Text>
          </View>

          <View style={styles.metricCol}>
            <View style={[styles.metricCircle, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="trophy" size={24} color={COLORS.primary} />
            </View>
            <Text style={styles.metricVal}>{user?.xp ?? 2450} XP</Text>
            <Text style={styles.metricSub}>Streak {user?.streakDays ?? 12} Hari</Text>
          </View>
        </View>

        {/* Level XP Progress */}
        <AppCard style={styles.xpCard}>
          <View style={styles.xpTop}>
            <Text style={styles.xpLabel}>Progres Level {user?.level ?? 5}</Text>
            <Text style={styles.xpRight}>
              {500 - ((user?.xp ?? 2450) % 500)} XP ke Lv.{(user?.level ?? 5) + 1}
            </Text>
          </View>
          <ProgressBar progress={xpProgress} color={COLORS.primary} height={7} />
        </AppCard>

        {/* Account Section (matches Profile.png white list rows with pastel circular icons) */}
        <Text style={styles.groupHeading}>Akun & Akademik</Text>
        <View style={styles.listGroup}>
          <TouchableOpacity onPress={() => navigation.navigate('Kelas')}>
            <AppCard style={styles.listRow}>
              <View style={[styles.rowIconCircle, { backgroundColor: '#FFEAF0' }]}>
                <Ionicons name="play-outline" size={18} color="#F43F5E" />
              </View>
              <Text style={styles.rowTitle}>Kelas Saya</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </AppCard>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Arena')}>
            <AppCard style={styles.listRow}>
              <View style={[styles.rowIconCircle, { backgroundColor: '#E8F7FF' }]}>
                <Ionicons name="trophy-outline" size={18} color="#38BDF8" />
              </View>
              <Text style={styles.rowTitle}>Pencapaian & Leaderboard</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </AppCard>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setReminderVisible(true)}>
            <AppCard style={styles.listRow}>
              <View style={[styles.rowIconCircle, { backgroundColor: COLORS.coralSoft }]}>
                <Ionicons name="alarm-outline" size={18} color={COLORS.coral} />
              </View>
              <Text style={styles.rowTitle}>
                Pengingat Jadwal: {reminderPref ? `${reminderPref.timeOfDay} (${reminderPref.frequency})` : 'Belum Diatur'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </AppCard>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('OnboardingPreview')}>
            <AppCard style={styles.listRow}>
              <View style={[styles.rowIconCircle, { backgroundColor: COLORS.periwinkleSoft }]}>
                <Ionicons name="sparkles-outline" size={18} color={COLORS.periwinkle} />
              </View>
              <Text style={styles.rowTitle}>Lihat Pengenalan Aplikasi</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </AppCard>
          </TouchableOpacity>

          <AppCard style={styles.listRow}>
            <View style={[styles.rowIconCircle, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons
                name={isLiveMode ? 'cloud-done-outline' : 'sparkles-outline'}
                size={18}
                color={COLORS.primary}
              />
            </View>
            <Text style={styles.rowTitle}>
              Status Server: {isLiveMode ? 'API Live Terhubung' : 'Mode Demo Lokal'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </AppCard>
        </View>

        {/* Badges Grid */}
        <Text style={styles.groupHeading}>Lencana (Badges)</Text>
        <View style={styles.badgesGrid}>
          {badges.map((b) => (
            <AppCard
              key={b.id}
              style={{
                ...styles.badgeCard,
                opacity: b.earned ? 1 : 0.45,
              }}
            >
              <View style={[styles.badgeIcon, { backgroundColor: `${b.colorHex}20` }]}>
                <Ionicons name={(b.iconName as any) || 'ribbon'} size={22} color={b.colorHex} />
              </View>
              <Text style={styles.badgeName} numberOfLines={1}>
                {b.name}
              </Text>
              <Text style={styles.badgeDesc} numberOfLines={2}>
                {b.description}
              </Text>
            </AppCard>
          ))}
        </View>

        {/* Logout Row (matches Profile.png bottom Log out) */}
        <TouchableOpacity onPress={logout} style={{ marginTop: 18 }}>
          <AppCard style={styles.listRow}>
            <View style={[styles.rowIconCircle, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="log-out-outline" size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.rowTitle}>Keluar / Ganti Akun Demo</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </AppCard>
        </TouchableOpacity>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  screenTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  scroll: { padding: SPACING.xl, paddingTop: 16, paddingBottom: 104 },
  centerProfile: { alignItems: 'center', marginTop: 2, marginBottom: 16 },
  name: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginTop: 10 },
  vipBadge: {
    backgroundColor: COLORS.coral,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginTop: 6,
  },
  vipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  sub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 6 },
  dualMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  metricCol: { alignItems: 'center', gap: 4 },
  metricCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricVal: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  metricSub: { fontSize: 11.5, color: COLORS.textSecondary },
  xpCard: { marginBottom: 16, gap: 8 },
  xpTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  xpLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  xpRight: { fontSize: 12, fontWeight: '600', color: COLORS.periwinkle },
  groupHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 10,
    marginTop: 4,
  },
  listGroup: { gap: 10, marginBottom: 18 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeCard: { width: '48%', padding: 12, gap: 5 },
  badgeIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeName: { fontSize: 13.5, fontWeight: '800', color: COLORS.text },
  badgeDesc: { fontSize: 11.5, color: COLORS.textSecondary, lineHeight: 16 },
});
