import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../theme';

interface AvatarProps {
  name: string;
  size?: number;
  color?: string;
}

export function Avatar({ name, size = 44, color = COLORS.primary }: AvatarProps) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: RADIUS.full,
          backgroundColor: `${color}20`,
          borderColor: `${color}40`,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.round(size * 0.36), color }]}>
        {initials || 'SC'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  text: {
    fontWeight: '800',
  },
});
