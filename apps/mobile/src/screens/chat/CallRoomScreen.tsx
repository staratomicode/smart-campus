import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { BadgePill } from '../../components/BadgePill';
import { CurvedHeader } from '../../components/CurvedHeader';
import { WebVideoView } from '../../components/WebVideoView';
import { useAuth } from '../../context/AuthContext';
import { connectSocket } from '../../services/socket';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { ChatRoom } from '../../types';
import { createWebRtcSession, WebRtcSession } from '../../utils/webrtcClient';

export function CallRoomScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { user, isLiveMode } = useAuth();
  const room: ChatRoom = route.params?.room;
  const initialMode: 'voice' | 'video' = route.params?.mode || 'video';

  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(initialMode === 'video');
  const [nativeCamPerm, requestNativeCamPerm] = useCameraPermissions();
  const [screenSharing, setScreenSharing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [localStream, setLocalStream] = useState<any | null>(null);
  const [remoteStream, setRemoteStream] = useState<any | null>(null);
  const [screenStream, setScreenStream] = useState<any | null>(null);
  const [statusLabel, setStatusLabel] = useState<string>(
    isLiveMode ? 'Menghubungkan WebRTC...' : 'Preview Kamera & Layar (Demo)',
  );

  const rtcRef = useRef<WebRtcSession | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);

    const session = createWebRtcSession(user?.id);
    rtcRef.current = session;

    (async () => {
      const media = await session.startLocalMedia(initialMode === 'video');
      if (!active) {
        session.cleanup();
        return;
      }

      if (media.stream) {
        setLocalStream(media.stream);
        const hasVideo = media.stream.getVideoTracks?.().length > 0;
        if (!hasVideo) {
          setCameraOn(false);
        }
        setStatusLabel(
          media.error || (isLiveMode ? 'Menunggu peserta lain...' : 'Preview Media Lokal Aktif'),
        );
      } else if (Platform.OS !== 'web') {
        let granted = Boolean(nativeCamPerm?.granted);
        if (!granted && initialMode === 'video') {
          const permRes = await requestNativeCamPerm().catch(() => ({ granted: false }));
          granted = Boolean(permRes?.granted);
        }
        setCameraOn(initialMode === 'video' && granted);
        setStatusLabel(
          initialMode === 'video' && granted
            ? 'Kamera Depan Native Aktif'
            : isLiveMode
              ? 'Menunggu peserta lain...'
              : 'Mode Panggilan Native',
        );
      } else if (media.error) {
        setCameraOn(false);
        setStatusLabel(media.error);
      }

      if (isLiveMode && room?.id) {
        const socket = connectSocket();
        socket.emit('chat:join_room', { roomId: room.id });
        session.initPeerConnection(room.id, socket, media.stream, {
          onRemoteStream: (stream) => {
            setRemoteStream(stream);
            setStatusLabel('Terhubung P2P WebRTC');
          },
          onStateChange: (state) => {
            if (state === 'connected') setStatusLabel('Terhubung P2P WebRTC');
            else if (state === 'disconnected' || state === 'failed') {
              setStatusLabel('Menunggu koneksi ulang...');
            }
          },
          onRemoteHangup: () => {
            setRemoteStream(null);
            setStatusLabel('Peserta lain mengakhiri panggilan');
          },
          onScreenShareEnded: () => {
            setScreenSharing(false);
            setScreenStream(null);
          },
        });

        socket.emit('call:signal', {
          roomId: room.id,
          type: 'ready',
          fromUserId: user?.id,
          fromUserName: user?.fullName,
          callMode: initialMode,
        });
      }
    })();

    return () => {
      active = false;
      clearInterval(timer);
      session.cleanup();
      rtcRef.current = null;
    };
  }, []);

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  function handleToggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    rtcRef.current?.toggleAudio(nextMuted);
  }

  function handleToggleCamera() {
    const nextCam = !cameraOn;
    setCameraOn(nextCam);
    rtcRef.current?.toggleVideo(nextCam);
  }

  async function handleToggleScreenShare() {
    if (!rtcRef.current) return;
    if (screenSharing) {
      rtcRef.current.stopScreenShare();
      setScreenSharing(false);
      setScreenStream(null);
      return;
    }

    const res = await rtcRef.current.startScreenShare();
    if (res.stream) {
      setScreenSharing(true);
      setScreenStream(res.stream);
    } else if (res.error) {
      Alert.alert('Berbagi Layar', res.error);
    }
  }

  function handleEndCall() {
    if (isLiveMode && room?.id) {
      const socket = connectSocket();
      socket.emit('call:signal', {
        roomId: room.id,
        type: 'hangup',
        fromUserId: user?.id,
      });
    }
    rtcRef.current?.cleanup();
    navigation.goBack();
  }

  const hasNativeCamera = Platform.OS !== 'web' && Boolean(nativeCamPerm?.granted) && cameraOn;
  const showMainScreen = Boolean(screenStream);
  const showMainRemote = !showMainScreen && Boolean(remoteStream);
  const showMainLocalPreview =
    !showMainScreen && !showMainRemote && cameraOn && (Boolean(localStream) || hasNativeCamera);
  const showPipVideo =
    (showMainScreen || showMainRemote) && cameraOn && (Boolean(localStream) || hasNativeCamera);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Curved White Top Header matching Video Chat.png */}
      <CurvedHeader style={styles.topHeader}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleEndCall} style={{ padding: 2 }}>
            <Ionicons name="chevron-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {initialMode === 'video' ? 'Video Call' : 'Voice Call'}
          </Text>
          <BadgePill
            label={remoteStream ? 'P2P Live' : 'WebRTC'}
            color={COLORS.primary}
            backgroundColor={COLORS.primarySoft}
          />
        </View>
      </CurvedHeader>

      {/* Main Call Stage */}
      <LinearGradient colors={['#2E354D', '#1F2437', '#141724']} style={styles.stage}>
        {/* Full-bleed Video / Screen Layer */}
        {showMainScreen ? (
          <View style={StyleSheet.absoluteFill}>
            <WebVideoView stream={screenStream} muted objectFit="contain" />
          </View>
        ) : showMainRemote ? (
          <View style={StyleSheet.absoluteFill}>
            <WebVideoView stream={remoteStream} muted={false} objectFit="cover" />
          </View>
        ) : showMainLocalPreview ? (
          <View style={StyleSheet.absoluteFill}>
            {localStream ? (
              <WebVideoView stream={localStream} muted mirror objectFit="cover" />
            ) : (
              <CameraView style={StyleSheet.absoluteFill} facing="front" />
            )}
          </View>
        ) : null}

        {/* Floating PiP Self-View Card (top-right, matches Video Chat.png) */}
        <View style={styles.pipCard}>
          {showPipVideo ? (
            localStream ? (
              <WebVideoView
                stream={localStream}
                muted
                mirror
                objectFit="cover"
                style={{ borderRadius: RADIUS.lg - 2 }}
              />
            ) : (
              <CameraView
                style={{ width: '100%', height: '100%', borderRadius: RADIUS.lg - 2 }}
                facing="front"
              />
            )
          ) : (
            <>
              <Avatar name={user?.fullName || 'Anda'} size={44} color={COLORS.primary} />
              <Text style={styles.pipName} numberOfLines={1}>
                {user?.fullName?.split(' ')[0] || 'Anda'}
              </Text>
            </>
          )}
          <TouchableOpacity style={styles.pipFlipBadge} onPress={handleToggleCamera}>
            <Ionicons name={cameraOn ? 'videocam' : 'videocam-off'} size={12} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Center Fallback Avatar + Status Pill when video is not occupying center */}
        <View style={styles.remoteCenter}>
          {!showMainScreen && !showMainRemote && !showMainLocalPreview ? (
            <Avatar name={room?.name || 'Dr. Hendra'} size={96} color={COLORS.periwinkle} />
          ) : null}
          <View style={{ marginTop: 12 }}>
            <BadgePill
              label={screenSharing ? 'Berbagi Layar Aktif' : statusLabel}
              color={screenSharing ? COLORS.primary : '#FFFFFF'}
              backgroundColor={screenSharing ? '#FFFFFF' : 'rgba(15,23,42,0.55)'}
              icon={screenSharing ? 'share-outline' : 'radio-outline'}
            />
          </View>
        </View>

        {/* Frosted Bottom Caller Info & Controls (matches Video Chat.png) */}
        <View style={styles.bottomOverlay}>
          <Text style={styles.callerName} numberOfLines={1}>
            {room?.name || 'Dr. Hendra Wijaya'}
          </Text>
          <Text style={styles.timer}>
            {mm}:{ss}
          </Text>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={[styles.glassBtn, muted && styles.glassBtnMuted]}
              onPress={handleToggleMute}
            >
              <Ionicons name={muted ? 'mic-off' : 'mic'} size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.hangupBtn} onPress={handleEndCall}>
              <Ionicons
                name="call"
                size={26}
                color="#FFFFFF"
                style={{ transform: [{ rotate: '135deg' }] }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.glassBtn, !cameraOn && styles.glassBtnMuted]}
              onPress={handleToggleCamera}
            >
              <Ionicons name={cameraOn ? 'videocam' : 'videocam-off'} size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.glassBtn, screenSharing && { backgroundColor: COLORS.primary }]}
              onPress={handleToggleScreenShare}
            >
              <Ionicons name="share-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  topHeader: { paddingBottom: SPACING.md, zIndex: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { flex: 1, fontSize: 19, fontWeight: '800', color: COLORS.text },
  stage: {
    flex: 1,
    marginTop: -20,
    paddingTop: 32,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  pipCard: {
    alignSelf: 'flex-end',
    marginRight: 18,
    width: 102,
    height: 132,
    borderRadius: RADIUS.lg,
    backgroundColor: '#374151',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
    zIndex: 3,
    ...SHADOWS.card,
  },
  pipName: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  pipFlipBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remoteCenter: { alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  bottomOverlay: {
    paddingHorizontal: SPACING.xl,
    paddingTop: 22,
    paddingBottom: 34,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    zIndex: 3,
  },
  callerName: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
  timer: { fontSize: 14, color: '#CBD5E1', fontWeight: '600', marginBottom: 24 },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  glassBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassBtnMuted: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  hangupBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FF412C',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF412C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
});
