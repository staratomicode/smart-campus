import { Platform } from 'react-native';
import { Socket } from 'socket.io-client';

export interface WebRtcCallbacks {
  onRemoteStream?: (stream: any) => void;
  onStateChange?: (state: string) => void;
  onRemoteHangup?: () => void;
  onScreenShareEnded?: () => void;
}

export interface WebRtcSession {
  startLocalMedia: (videoEnabled: boolean) => Promise<{ stream: any | null; error?: string }>;
  initPeerConnection: (
    roomId: string,
    socket: Socket,
    localStream: any | null,
    callbacks: WebRtcCallbacks,
  ) => void;
  toggleAudio: (muted: boolean) => void;
  toggleVideo: (enabled: boolean) => void;
  startScreenShare: () => Promise<{ stream: any | null; error?: string }>;
  stopScreenShare: () => void;
  cleanup: () => void;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function createWebRtcSession(userId?: string): WebRtcSession {
  const g = globalThis as any;
  let localStream: any = null;
  let screenStream: any = null;
  let peer: any = null;
  let activeSocket: Socket | null = null;
  let signalHandler: ((payload: any) => void) | null = null;
  let activeCallbacks: WebRtcCallbacks = {};

  async function startLocalMedia(videoEnabled: boolean) {
    if (Platform.OS !== 'web' || !g?.navigator?.mediaDevices?.getUserMedia) {
      return { stream: null, error: 'Kamera/Mikrofon WebRTC hanya aktif pada browser modern.' };
    }

    try {
      localStream = await g.navigator.mediaDevices.getUserMedia({
        audio: true,
        video: videoEnabled ? { facingMode: 'user' } : false,
      });
      return { stream: localStream };
    } catch {
      if (videoEnabled) {
        // Fallback to audio-only if webcam is missing/busy
        try {
          localStream = await g.navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          return { stream: localStream, error: 'Kamera tidak terdeteksi, beralih ke audio.' };
        } catch {
          return {
            stream: null,
            error: 'Izin kamera/mikrofon ditolak atau perangkat tidak tersedia.',
          };
        }
      }
      return {
        stream: null,
        error: 'Izin mikrofon ditolak atau perangkat audio tidak tersedia.',
      };
    }
  }

  function initPeerConnection(
    roomId: string,
    socket: Socket,
    stream: any | null,
    callbacks: WebRtcCallbacks,
  ) {
    activeSocket = socket;
    activeCallbacks = callbacks;
    if (stream) {
      localStream = stream;
    }

    if (Platform.OS !== 'web' || typeof g?.RTCPeerConnection === 'undefined') {
      return;
    }

    const pc = new g.RTCPeerConnection({ iceServers: ICE_SERVERS });
    peer = pc;

    if (localStream) {
      localStream.getTracks?.().forEach((track: any) => {
        pc.addTrack(track, localStream);
      });
    }

    pc.ontrack = (event: any) => {
      const remote = event.streams?.[0];
      if (remote) {
        activeCallbacks.onRemoteStream?.(remote);
      }
    };

    pc.onicecandidate = (event: any) => {
      if (event.candidate) {
        socket.emit('call:signal', {
          roomId,
          type: 'ice-candidate',
          fromUserId: userId,
          data: event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      activeCallbacks.onStateChange?.(pc.connectionState || 'connecting');
    };

    signalHandler = async (payload: any) => {
      if (!payload || payload.roomId !== roomId) return;
      if (userId && payload.fromUserId === userId) return;

      try {
        if (payload.type === 'ready' || payload.type === 'invite') {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('call:signal', {
            roomId,
            type: 'offer',
            fromUserId: userId,
            data: offer,
          });
        } else if (payload.type === 'offer' && payload.data) {
          await pc.setRemoteDescription(new g.RTCSessionDescription(payload.data));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('call:signal', {
            roomId,
            type: 'answer',
            fromUserId: userId,
            data: answer,
          });
        } else if (payload.type === 'answer' && payload.data) {
          await pc.setRemoteDescription(new g.RTCSessionDescription(payload.data));
        } else if (payload.type === 'ice-candidate' && payload.data) {
          await pc.addIceCandidate(new g.RTCIceCandidate(payload.data));
        } else if (payload.type === 'hangup') {
          activeCallbacks.onRemoteHangup?.();
        }
      } catch {
        // Ignore transient out-of-order signaling errors
      }
    };

    socket.on('call:signal', signalHandler);
  }

  function toggleAudio(muted: boolean) {
    localStream?.getAudioTracks?.().forEach((t: any) => {
      t.enabled = !muted;
    });
  }

  function toggleVideo(enabled: boolean) {
    localStream?.getVideoTracks?.().forEach((t: any) => {
      t.enabled = enabled;
    });
  }

  function replacePeerVideoTrack(newTrack: any | null) {
    if (!peer || !newTrack) return;
    const senders = peer.getSenders?.() || [];
    const videoSender = senders.find((s: any) => s.track?.kind === 'video');
    if (videoSender) {
      videoSender.replaceTrack(newTrack).catch(() => undefined);
    }
  }

  async function startScreenShare() {
    if (Platform.OS !== 'web' || !g?.navigator?.mediaDevices?.getDisplayMedia) {
      return { stream: null, error: 'Berbagi layar hanya didukung di browser desktop.' };
    }
    try {
      screenStream = await g.navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = screenStream.getVideoTracks?.()[0];
      if (screenTrack) {
        replacePeerVideoTrack(screenTrack);
        screenTrack.onended = () => {
          stopScreenShare();
          activeCallbacks.onScreenShareEnded?.();
        };
      }
      return { stream: screenStream };
    } catch {
      return { stream: null, error: 'Berbagi layar dibatalkan oleh pengguna.' };
    }
  }

  function stopScreenShare() {
    if (screenStream) {
      screenStream.getTracks?.().forEach((t: any) => t.stop?.());
      screenStream = null;
    }
    const camTrack = localStream?.getVideoTracks?.()[0] || null;
    replacePeerVideoTrack(camTrack);
  }

  function cleanup() {
    stopScreenShare();
    if (localStream) {
      localStream.getTracks?.().forEach((t: any) => t.stop?.());
      localStream = null;
    }
    if (activeSocket && signalHandler) {
      activeSocket.off('call:signal', signalHandler);
      signalHandler = null;
    }
    if (peer) {
      peer.close?.();
      peer = null;
    }
  }

  return {
    startLocalMedia,
    initPeerConnection,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    cleanup,
  };
}
