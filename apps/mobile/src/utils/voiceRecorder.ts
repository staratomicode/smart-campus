import { Audio } from 'expo-av';
import { Platform } from 'react-native';

export interface VoiceRecordingResult {
  uri: string;
  blob?: any;
  mimeType?: string;
  fileName?: string;
  durationSec: number;
  isSimulated: boolean;
}

export interface VoiceRecorderController {
  stop: () => Promise<VoiceRecordingResult>;
}

/**
 * Starts real microphone recording via MediaRecorder on Web or expo-av Audio.Recording on iOS/Android,
 * falling back cleanly if hardware mic access is unavailable on unsupported browsers.
 */
export async function startVoiceRecording(): Promise<VoiceRecorderController> {
  const startedAt = Date.now();
  const g = globalThis as any;

  if (Platform.OS === 'web') {
    if (g?.navigator?.mediaDevices?.getUserMedia && typeof g?.MediaRecorder !== 'undefined') {
      try {
        const stream = await g.navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new g.MediaRecorder(stream);
        const chunks: any[] = [];

        recorder.ondataavailable = (evt: any) => {
          if (evt?.data && evt.data.size > 0) {
            chunks.push(evt.data);
          }
        };

        recorder.start();

        return {
          stop: () =>
            new Promise<VoiceRecordingResult>((resolve) => {
              recorder.onstop = () => {
                const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
                const mimeType = recorder.mimeType || 'audio/webm';
                const blob =
                  typeof g.Blob !== 'undefined' ? new g.Blob(chunks, { type: mimeType }) : undefined;
                const uri = blob && g.URL?.createObjectURL ? g.URL.createObjectURL(blob) : '';
                stream.getTracks?.().forEach((t: any) => t.stop?.());
                resolve({
                  uri,
                  blob,
                  mimeType,
                  fileName: `voicenote-${Date.now()}.webm`,
                  durationSec,
                  isSimulated: !uri,
                });
              };
              recorder.stop();
            }),
        };
      } catch {
        // Fallback to simulated recording below
      }
    }

    return {
      stop: async () => ({
        uri: '',
        durationSec: Math.max(2, Math.round((Date.now() - startedAt) / 1000)),
        isSimulated: true,
      }),
    };
  }

  // Native Android / iOS recording via expo-av
  const perm = await Audio.requestPermissionsAsync();
  if (!perm.granted) {
    throw new Error(
      'Izin mikrofon diperlukan untuk merekam Voice Note. Aktifkan izin mikrofon di pengaturan perangkat.',
    );
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY,
  );

  return {
    stop: async () => {
      const statusBeforeStop = await recording.getStatusAsync().catch(() => null);
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      }).catch(() => undefined);

      const uri = recording.getURI() || '';
      const durationMs = statusBeforeStop?.durationMillis ?? Date.now() - startedAt;
      const durationSec = Math.max(1, Math.round(durationMs / 1000));

      return {
        uri,
        mimeType: 'audio/m4a',
        fileName: `voicenote-${Date.now()}.m4a`,
        durationSec,
        isSimulated: !uri,
      };
    },
  };
}

/**
 * Plays a recorded audio URI on Web (HTMLAudioElement) or Native (expo-av Audio.Sound) and returns a stop handle.
 */
export function playAudioUri(
  uri?: string | null,
  onEnded?: () => void,
): { stop: () => void; isRealAudio: boolean } {
  const g = globalThis as any;
  if (Platform.OS === 'web' && uri && typeof g?.Audio !== 'undefined') {
    try {
      const audio = new g.Audio(uri);
      audio.onended = () => onEnded?.();
      audio.onerror = () => onEnded?.();
      audio.play().catch(() => onEnded?.());
      return {
        isRealAudio: true,
        stop: () => {
          audio.pause?.();
          audio.currentTime = 0;
        },
      };
    } catch {
      // fallback below
    }
  }

  if (Platform.OS !== 'web' && uri) {
    let cancelled = false;
    let soundObj: Audio.Sound | null = null;

    (async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
        });
        const { sound } = await Audio.Sound.createAsync(
          { uri },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded && status.didJustFinish) {
              sound.unloadAsync().catch(() => undefined);
              if (!cancelled) onEnded?.();
            }
          },
        );
        if (cancelled) {
          await sound.stopAsync().catch(() => undefined);
          await sound.unloadAsync().catch(() => undefined);
          return;
        }
        soundObj = sound;
      } catch {
        if (!cancelled) onEnded?.();
      }
    })();

    return {
      isRealAudio: true,
      stop: () => {
        cancelled = true;
        if (soundObj) {
          const active = soundObj;
          soundObj = null;
          active
            .stopAsync()
            .then(() => active.unloadAsync())
            .catch(() => undefined);
        }
      },
    };
  }

  const timer = setTimeout(() => onEnded?.(), 3000);
  return {
    isRealAudio: false,
    stop: () => clearTimeout(timer),
  };
}
