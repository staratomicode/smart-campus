import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS } from '../theme';

interface BadgePillProps {
  label: string;
  color?: string;
  backgroundColor?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}

export function BadgePill({
  label,
  color = COLORS.primary,
  backgroundColor = COLORS.primarySoft,
  icon,
  style,
}: BadgePillProps) {
  return (
    <View style={[styles.pill, { backgroundColor }, style]}>
      {icon ? <Ionicons name={icon} size={13} color={color} style={styles.icon} /> : null}
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
