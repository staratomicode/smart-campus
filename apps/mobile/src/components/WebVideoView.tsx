import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, ViewStyle } from 'react-native';

interface WebVideoViewProps {
  stream: any | null;
  muted?: boolean;
  mirror?: boolean;
  objectFit?: 'cover' | 'contain';
  style?: ViewStyle;
}

export function WebVideoView({
  stream,
  muted = false,
  mirror = false,
  objectFit = 'cover',
  style,
}: WebVideoViewProps) {
  const videoRef = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS === 'web' && videoRef.current) {
      videoRef.current.srcObject = stream || null;
    }
  }, [stream]);

  if (Platform.OS !== 'web' || !stream) {
    return null;
  }

  const flatStyle = StyleSheet.flatten([
    {
      width: '100%',
      height: '100%',
      objectFit,
      transform: mirror ? 'scaleX(-1)' : undefined,
      backgroundColor: '#141724',
    },
    style,
  ]) as any;

  return React.createElement('video', {
    ref: videoRef,
    autoPlay: true,
    playsInline: true,
    muted,
    style: flatStyle,
  });
}
