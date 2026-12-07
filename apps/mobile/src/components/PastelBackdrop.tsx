import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';

interface PastelBackdropProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function PastelBackdrop({ children, style }: PastelBackdropProps) {
  return (
    <LinearGradient
      colors={['#E7FBF3', '#FFFFFF', '#F4F5FF', '#FFF1EC']}
      locations={[0, 0.36, 0.72, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.container, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
