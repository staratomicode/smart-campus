import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../theme';

interface CurvedHeaderProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function CurvedHeader({ children, style }: CurvedHeaderProps) {
  return <View style={[styles.header, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    paddingHorizontal: SPACING.xl,
    paddingTop: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.header,
  },
});
