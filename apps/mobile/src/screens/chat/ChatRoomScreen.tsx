import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { useAuth } from '../../context/AuthContext';
import { DEMO_MESSAGES_BY_ROOM } from '../../data/demoData';
import { apiRequest } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { ChatMessage, ChatRoom } from '../../types';
import { uploadAssetToApi } from '../../utils/filePicker';
import {
  playAudioUri,
  startVoiceRecording,
  VoiceRecorderController,
} from '../../utils/voiceRecorder';

export function ChatRoomScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user, isLiveMode } = useAuth();
  const room: ChatRoom = route.params?.room;

  const [messages, setMessages] = useState<ChatMessage[]>(
    DEMO_MESSAGES_BY_ROOM[room.id] || [],
  );
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const recorderRef = useRef<VoiceRecorderController | null>(null);
  const playerRef = useRef<{ stop: () => void } | null>(null);

  const [threadParent, setThreadParent] = useState<ChatMessage | null>(null);
  const [threadReplies, setThreadReplies] = useState<ChatMessage[]>([]);
  const [threadText, setThreadText] = useState('');

  useEffect(() => {
    loadMessages();
    return () => {
      playerRef.current?.stop();
    };
  }, [room.id, isLiveMode]);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const timer = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (!isLiveMode) return;
    const socket = connectSocket();
    socket.emit('chat:join_room', { roomId: room.id });

    const onMsg = (msg: ChatMessage) => {
      if (msg.parentMessageId) {
        if (threadParent && msg.parentMessageId === threadParent.id) {
          setThreadReplies((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
        }
        return;
      }
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };

    const onTyping = (payload: { userName: string; isTyping: boolean }) => {
      setTypingUser(payload.isTyping ? payload.userName : null);
    };

    socket.on('chat:new_message', onMsg);
    socket.on('chat:typing', onTyping);
    return () => {
      socket.off('chat:new_message', onMsg);
      socket.off('chat:typing', onTyping);
    };
  }, [room.id, isLiveMode, threadParent?.id]);

  async function loadMessages() {
    if (!isLiveMode) return;
    try {
      const list = await apiRequest<ChatMessage[]>(`/chat/rooms/${room.id}/messages`);
      setMessages(list);
    } catch {
      // keep demo fallback
    }
  }

  async function sendPayload(payload: {
    type: 'TEXT' | 'VOICE_NOTE';
    content: string;
    mediaUrl?: string;
    durationSeconds?: number;
    parentMessageId?: string;
  }) {
    if (isLiveMode) {
      const sent = await apiRequest<ChatMessage>(`/chat/rooms/${room.id}/messages`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (payload.parentMessageId) {
        setThreadReplies((prev) =>
          prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
        );
      } else {
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      }
      return;
    }

    const demoMsg: ChatMessage = {
      id: `local-msg-${Date.now()}`,
      roomId: room.id,
      senderId: user?.id || 'demo-budi',
      type: payload.type,
      content: payload.content,
      mediaUrl: payload.mediaUrl,
      durationSeconds: payload.durationSeconds,
      parentMessageId: payload.parentMessageId,
      createdAt: new Date().toISOString(),
      sender: {
        id: user?.id || 'demo-budi',
        fullName: user?.fullName || 'Budi Santoso',
        role: user?.role || 'STUDENT',
      },
      _count: { replies: 0 },
    };

    if (payload.parentMessageId) {
      setThreadReplies((prev) => [...prev, demoMsg]);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === payload.parentMessageId
            ? { ...m, _count: { replies: (m._count?.replies ?? 0) + 1 } }
            : m,
        ),
      );
    } else {
      setMessages((prev) => [...prev, demoMsg]);
    }
  }

  async function handleSendText() {
    if (!text.trim()) return;
    const content = text.trim();
    setText('');
    await sendPayload({ type: 'TEXT', content });
  }

  async function handleToggleVoiceNote() {
    if (!isRecording) {
      try {
        const ctrl = await startVoiceRecording();
        recorderRef.current = ctrl;
        setIsRecording(true);
      } catch (e) {
        setIsRecording(false);
        Alert.alert('Izin Mikrofon', (e as Error).message);
      }
      return;
    }

    setIsRecording(false);
    const controller = recorderRef.current;
    recorderRef.current = null;
    if (!controller) return;

    const result = await controller.stop();
    let mediaUrl = result.uri || undefined;
    if (isLiveMode && !result.isSimulated && (result.blob || result.uri)) {
      try {
        mediaUrl = await uploadAssetToApi({
          uri: result.uri,
          file: result.blob,
          name:
            result.fileName ||
            (Platform.OS === 'web' ? `voicenote-${Date.now()}.webm` : `voicenote-${Date.now()}.m4a`),
          mimeType: result.mimeType || (Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a'),
        });
      } catch {
        // fallback cleanly
      }
    }

    await sendPayload({
      type: 'VOICE_NOTE',
      content: result.isSimulated
        ? `Voice Note (${result.durationSec} detik)`
        : `Voice Note Rekaman (${result.durationSec} detik)`,
      mediaUrl,
      durationSeconds: result.durationSec,
    });
  }

  function handleTogglePlayVoice(msg: ChatMessage) {
    if (playingId === msg.id) {
      playerRef.current?.stop();
      playerRef.current = null;
      setPlayingId(null);
      return;
    }
    playerRef.current?.stop();
    setPlayingId(msg.id);
    playerRef.current = playAudioUri(msg.mediaUrl, () => {
      setPlayingId(null);
      playerRef.current = null;
    });
  }

  async function openThread(msg: ChatMessage) {
    setThreadParent(msg);
    if (isLiveMode) {
      try {
        const replies = await apiRequest<ChatMessage[]>(
          `/chat/rooms/${room.id}/messages?parentMessageId=${msg.id}`,
        );
        setThreadReplies(replies);
        return;
      } catch {
        // fallback below
      }
    }
    setThreadReplies([
      {
        id: 'demo-reply-1',
        roomId: room.id,
        senderId: 'demo-siti',
        type: 'TEXT',
        content: 'Siap Pak, saya sudah berhasil check-in dengan jarak 6 meter!',
        createdAt: new Date().toISOString(),
        sender: { id: 'demo-siti', fullName: 'Siti Rahmawati', role: 'STUDENT' },
      },
    ]);
  }

  async function handleSendThreadReply() {
    if (!threadParent || !threadText.trim()) return;
    const content = threadText.trim();
    setThreadText('');
    await sendPayload({ type: 'TEXT', content, parentMessageId: threadParent.id });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved Header matching Chat-1.png (periwinkle phone & peach video buttons) */}
      <CurvedHeader style={{ paddingBottom: SPACING.md }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Avatar name={room.name} size={40} color={COLORS.periwinkle} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {room.name}
            </Text>
            <View style={styles.activeRow}>
              <View style={styles.greenDot} />
              <Text style={styles.headerSub}>
                {typingUser ? `${typingUser} mengetik...` : 'Aktif'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.callSquareBtn, { backgroundColor: COLORS.periwinkleSoft }]}
            onPress={() => navigation.navigate('CallRoom', { room, mode: 'voice' })}
          >
            <Ionicons name="call" size={18} color={COLORS.periwinkle} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.callSquareBtn, { backgroundColor: COLORS.coralSoft }]}
            onPress={() => navigation.navigate('CallRoom', { room, mode: 'video' })}
          >
            <Ionicons name="videocam" size={18} color={COLORS.coral} />
          </TouchableOpacity>
        </View>
      </CurvedHeader>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.msgList}>
          {messages.map((msg) => {
            const isMine = msg.senderId === user?.id || msg.sender.fullName === user?.fullName;
            return (
              <View
                key={msg.id}
                style={[styles.bubbleWrap, isMine ? styles.bubbleRight : styles.bubbleLeft]}
              >
                {!isMine ? (
                  <Avatar name={msg.sender.fullName} size={30} color={COLORS.periwinkle} />
                ) : null}

                <View
                  style={[
                    styles.bubble,
                    isMine ? styles.bubbleMine : styles.bubbleOther,
                  ]}
                >
                  {!isMine ? (
                    <Text style={styles.senderName}>{msg.sender.fullName}</Text>
                  ) : null}

                  {msg.type === 'VOICE_NOTE' ? (
                    <TouchableOpacity
                      style={[
                        styles.voiceBox,
                        !isMine && {
                          backgroundColor: COLORS.coralSoft,
                          padding: 10,
                          borderRadius: RADIUS.md,
                        },
                      ]}
                      onPress={() => handleTogglePlayVoice(msg)}
                    >
                      <Ionicons
                        name={playingId === msg.id ? 'pause-circle' : 'play-circle'}
                        size={30}
                        color={isMine ? '#FFFFFF' : COLORS.coral}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.msgText,
                            isMine ? { color: '#FFFFFF' } : { color: COLORS.coral, fontWeight: '700' },
                          ]}
                        >
                          {msg.content}
                        </Text>
                        <Text
                          style={[
                            styles.voiceDur,
                            isMine && { color: 'rgba(255,255,255,0.85)' },
                          ]}
                        >
                          {playingId === msg.id
                            ? 'Memutar audio...'
                            : `${msg.durationSeconds ?? 18}s • Voice Note`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[styles.msgText, isMine && { color: '#FFFFFF' }]}>
                      {msg.content}
                    </Text>
                  )}

                  <TouchableOpacity style={styles.threadBtn} onPress={() => openThread(msg)}>
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={12}
                      color={isMine ? '#E8F9F1' : COLORS.periwinkle}
                    />
                    <Text
                      style={[
                        styles.threadText,
                        isMine && { color: '#E8F9F1' },
                      ]}
                    >
                      {msg._count?.replies ? `${msg._count.replies} Balasan Thread` : 'Balas Thread'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* Live Recording Pill */}
        {isRecording ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: COLORS.dangerSoft,
              paddingHorizontal: SPACING.xl,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: COLORS.danger, fontSize: 12.5, fontWeight: '700' }}>
              ● Merekam Voice Note... 00:{String(recordSeconds).padStart(2, '0')}
            </Text>
            <TouchableOpacity onPress={handleToggleVoiceNote}>
              <Text style={{ color: COLORS.danger, fontSize: 12.5, fontWeight: '800' }}>
                Stop & Kirim
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Floating Pill Composer (matches Chat-1.png) */}
        <View style={styles.composerBar}>
          <TouchableOpacity
            style={[styles.vnBtn, isRecording && { backgroundColor: COLORS.danger }]}
            onPress={handleToggleVoiceNote}
          >
            <Ionicons
              name={isRecording ? 'stop' : 'mic-outline'}
              size={22}
              color={isRecording ? '#FFFFFF' : COLORS.textSecondary}
            />
          </TouchableOpacity>
          <View style={styles.pillInputWrap}>
            <TextInput
              style={styles.input}
              placeholder={
                isRecording ? 'Merekam voice note... ketuk stop' : 'Tulis pesan...'
              }
              placeholderTextColor={COLORS.textMuted}
              value={text}
              onChangeText={setText}
            />
          </View>
          <TouchableOpacity style={styles.sendIconBtn} onPress={handleSendText}>
            <Ionicons name="paper-plane" size={21} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Thread Replies Modal */}
      <Modal visible={Boolean(threadParent)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.threadModal}>
            <View style={styles.threadHeader}>
              <Text style={styles.threadTitle}>Thread Diskusi</Text>
              <TouchableOpacity onPress={() => setThreadParent(null)}>
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            {threadParent ? (
              <View style={styles.threadParentBox}>
                <BadgePill
                  label={threadParent.sender.fullName}
                  color={COLORS.periwinkle}
                  backgroundColor={COLORS.periwinkleSoft}
                />
                <Text style={styles.threadParentText}>{threadParent.content}</Text>
              </View>
            ) : null}
            <ScrollView style={{ maxHeight: 240, marginVertical: 10 }}>
              {threadReplies.map((r) => (
                <View key={r.id} style={styles.replyItem}>
                  <Text style={styles.replySender}>{r.sender.fullName}</Text>
                  <Text style={styles.replyBody}>{r.content}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={styles.threadComposer}>
              <TextInput
                style={styles.threadInput}
                placeholder="Balas di dalam thread..."
                placeholderTextColor={COLORS.textMuted}
                value={threadText}
                onChangeText={setThreadText}
              />
              <TouchableOpacity style={styles.threadSendBtn} onPress={handleSendThreadReply}>
                <Ionicons name="send" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  headerSub: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  callSquareBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgList: { padding: SPACING.xl, gap: 12 },
  bubbleWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubbleLeft: { justifyContent: 'flex-start' },
  bubbleRight: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '78%',
    borderRadius: RADIUS.md,
    padding: 13,
    gap: 5,
  },
  bubbleMine: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  bubbleOther: {
    backgroundColor: COLORS.surfaceMuted,
    borderBottomLeftRadius: 4,
  },
  senderName: { fontSize: 11.5, fontWeight: '800', color: COLORS.periwinkle },
  msgText: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  voiceBox: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 180 },
  voiceDur: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  threadBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  threadText: { fontSize: 11.5, fontWeight: '700', color: COLORS.periwinkle },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
    ...SHADOWS.header,
  },
  vnBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillInputWrap: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#FAFAFF',
  },
  input: { fontSize: 14, color: COLORS.text },
  sendIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'flex-end',
  },
  threadModal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.xl,
    paddingBottom: 28,
  },
  threadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  threadTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  threadParentBox: {
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
    gap: 6,
  },
  threadParentText: { fontSize: 13.5, color: COLORS.text },
  replyItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  replySender: { fontSize: 12, fontWeight: '800', color: COLORS.periwinkle },
  replyBody: { fontSize: 13.5, color: COLORS.text, marginTop: 2 },
  threadComposer: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  threadInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.text,
  },
  threadSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
