import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { Avatar } from '../../components/Avatar';
import { CurvedHeader } from '../../components/CurvedHeader';
import { useAuth } from '../../context/AuthContext';
import { DEMO_CHAT_ROOMS, DEMO_LEADERBOARD } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { ChatRoom } from '../../types';

export function ChatListScreen() {
  const { isLiveMode } = useAuth();
  const navigation = useNavigation<any>();
  const [tab, setTab] = useState<'ALL' | 'COURSE_GROUP' | 'DIRECT'>('ALL');
  const [rooms, setRooms] = useState<ChatRoom[]>(DEMO_CHAT_ROOMS);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isLiveMode) return;
    apiRequest<ChatRoom[]>('/chat/rooms')
      .then((res) => {
        if (res.length) setRooms(res);
      })
      .catch(() => undefined);
  }, [isLiveMode]);

  const filtered = rooms.filter((r) => {
    const matchTab = tab === 'ALL' ? true : r.type === tab;
    const matchQuery = r.name.toLowerCase().includes(query.toLowerCase());
    return matchTab && matchQuery;
  });

  const contacts = [
    { id: 'c1', name: 'Dr. Hendra' },
    ...DEMO_LEADERBOARD.map((l) => ({ id: l.id, name: l.fullName.split(' ')[0] })),
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved Header matching Chat.png */}
      <CurvedHeader style={{ paddingBottom: SPACING.lg }}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Obrolan</Text>
          <TouchableOpacity onPress={() => setShowSearch(!showSearch)} style={{ padding: 4 }}>
            <Ionicons name="search-outline" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
        {showSearch ? (
          <TextInput
            style={styles.searchInput}
            placeholder="Cari ruang kelas atau nama..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={setQuery}
          />
        ) : null}
      </CurvedHeader>

      {/* Underline Tab Bar (matches Chat.png "Instructors | Peers") */}
      <View style={styles.underlineTabs}>
        {(
          [
            ['ALL', 'Semua'],
            ['COURSE_GROUP', 'Grup Kelas'],
            ['DIRECT', 'Dosen & Teman'],
          ] as Array<[typeof tab, string]>
        ).map(([key, label]) => {
          const active = tab === key;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => setTab(key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Horizontal Contacts Strip (matches Chat.png) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.avatarStrip}
        >
          {contacts.map((c, idx) => (
            <TouchableOpacity
              key={c.id}
              style={styles.contactItem}
              onPress={() => {
                if (rooms[0]) navigation.navigate('ChatRoom', { room: rooms[0] });
              }}
            >
              <Avatar
                name={c.name}
                size={52}
                color={idx === 0 ? COLORS.primary : COLORS.periwinkle}
              />
              <Text style={styles.contactName} numberOfLines={1}>
                {c.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Chat Room Rows (matches Chat.png) */}
        {filtered.map((room, idx) => {
          const unreadCount = idx === 0 ? 2 : idx === 1 ? 3 : 0;
          const timeLabel = room.lastMessage
            ? new Date(room.lastMessage.createdAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '10:30';
          return (
            <TouchableOpacity
              key={room.id}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('ChatRoom', { room })}
            >
              <AppCard style={styles.roomCard}>
                <Avatar
                  name={room.name}
                  size={50}
                  color={room.type === 'DIRECT' ? COLORS.coral : COLORS.periwinkle}
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.roomTop}>
                    <Text style={styles.roomName} numberOfLines={1}>
                      {room.name}
                    </Text>
                    <Text style={styles.timeText}>{timeLabel}</Text>
                  </View>

                  <View style={styles.previewRow}>
                    {room.lastMessage?.type === 'VOICE_NOTE' ? (
                      <Ionicons
                        name="mic"
                        size={14}
                        color={COLORS.primary}
                        style={{ marginRight: 4 }}
                      />
                    ) : null}
                    <Text style={styles.roomPreview} numberOfLines={1}>
                      {room.lastMessage
                        ? `${room.lastMessage.sender.fullName.split(' ')[0]}: ${room.lastMessage.content}`
                        : 'Mulai diskusi kelas sekarang'}
                    </Text>
                    {unreadCount > 0 ? (
                      <View style={styles.unreadCircle}>
                        <Text style={styles.unreadText}>{unreadCount}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </AppCard>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Floating Mint Green '+' FAB positioned cleanly above floating tab bar */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.9}
        onPress={() => {
          if (rooms[0]) navigation.navigate('ChatRoom', { room: rooms[0] });
        }}
      >
        <Ionicons name="add" size={24} color="#FFFFFF" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  searchInput: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.text,
  },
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
  scroll: { padding: SPACING.xl, paddingTop: 16, paddingBottom: 152 },
  avatarStrip: { gap: 14, paddingBottom: 16 },
  contactItem: { alignItems: 'center', width: 56, gap: 5 },
  contactName: { fontSize: 11.5, fontWeight: '600', color: COLORS.text },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
    padding: 14,
  },
  roomTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  roomName: { flex: 1, fontSize: 15.5, fontWeight: '700', color: COLORS.text },
  timeText: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '600' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  roomPreview: { flex: 1, fontSize: 13, color: COLORS.textSecondary },
  unreadCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 92,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.soft,
  },
});
