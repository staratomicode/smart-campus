import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { COLORS, RADIUS, SHADOWS } from '../theme';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'emerald' | 'danger' | 'outline';
  style?: ViewStyle;
}

export function PrimaryButton({
  title,
  onPress,
  icon,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
}: PrimaryButtonProps) {
  const isOutline = variant === 'outline';
  const bg =
    variant === 'secondary'
      ? COLORS.periwinkleSoft
      : variant === 'danger'
        ? COLORS.danger
        : isOutline
          ? '#FFFFFF'
          : COLORS.primary;

  const textColor =
    variant === 'secondary'
      ? COLORS.periwinkle
      : isOutline
        ? COLORS.text
        : '#FFFFFF';

  const shadowStyle =
    variant === 'primary' || variant === 'emerald' ? SHADOWS.soft : undefined;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        shadowStyle,
        {
          backgroundColor: bg,
          opacity: disabled ? 0.55 : 1,
          borderWidth: isOutline ? 1 : 0,
          borderColor: isOutline ? COLORS.border : 'transparent',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={18} color={textColor} style={styles.icon} />
          ) : null}
          <Text style={[styles.title, { color: textColor }]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
  },
  icon: {
    marginRight: 8,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
  },
});
