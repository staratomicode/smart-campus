import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { COLORS, SHADOWS } from '../theme';

export function EStudyLogo({ size = 64 }: { size?: number }) {
  return (
    <View
      style={[
        styles.logoWrap,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
        },
      ]}
    >
      <Svg width={size * 0.56} height={size * 0.56} viewBox="0 0 36 36">
        <Path
          d="M18 4C10.8 4 6 8.8 6 18C6 27.2 10.8 32 18 32H26V26.5H18C14.2 26.5 12 24.4 12 20.5H26V15.5H12C12 11.6 14.2 9.5 18 9.5H26V4H18Z"
          fill="#FFFFFF"
        />
      </Svg>
    </View>
  );
}

export function CourseCardDecorations() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 260 150" preserveAspectRatio="none">
        {/* Subtle top-left wave */}
        <Path
          d="M-10 35 Q 40 15, 95 45 T 210 25"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={1.5}
          fill="none"
        />
        <Path
          d="M115 72 Q 135 58, 155 72 T 195 72"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
        />
        {/* Tilted coral square */}
        <Rect
          x="196"
          y="22"
          width="18"
          height="18"
          rx="3"
          transform="rotate(14 205 31)"
          stroke="#FF8A5B"
          strokeWidth={2}
          fill="none"
        />
        {/* Small white circle */}
        <Circle cx="155" cy="36" r="5.5" stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} fill="none" />
        {/* Hollow bottom circle */}
        <Circle cx="158" cy="106" r="8" stroke="rgba(255,255,255,0.65)" strokeWidth={1.8} fill="none" />
        {/* Mint/cyan outlined triangle */}
        <Polygon
          points="204,76 224,88 202,102"
          stroke="#7FE5B8"
          strokeWidth={1.8}
          fill="none"
        />
      </Svg>
    </View>
  );
}

export function ScoreArcGauge({
  percent,
  subtitle,
}: {
  percent: number;
  subtitle: string;
}) {
  const safePercent = Math.max(0, Math.min(100, percent));
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.72; // 260 degree arc like Achieved Badge.png
  const totalArc = circumference * arcFraction;
  const filledArc = totalArc * (safePercent / 100);

  return (
    <View style={styles.gaugeWrap}>
      <Svg width={170} height={160} viewBox="0 0 170 160">
        <Defs>
          <SvgLinearGradient id="arcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#7C8CF8" />
            <Stop offset="55%" stopColor="#44C08A" />
            <Stop offset="100%" stopColor="#58D69D" />
          </SvgLinearGradient>
        </Defs>
        {/* Background track */}
        <Circle
          cx="85"
          cy="82"
          r={radius}
          stroke="#E5E9F6"
          strokeWidth={11}
          fill="none"
          strokeDasharray={`${totalArc} ${circumference}`}
          strokeLinecap="round"
          rotation={140}
          origin="85, 82"
        />
        {/* Progress arc */}
        <Circle
          cx="85"
          cy="82"
          r={radius}
          stroke="url(#arcGrad)"
          strokeWidth={11}
          fill="none"
          strokeDasharray={`${filledArc} ${circumference}`}
          strokeLinecap="round"
          rotation={140}
          origin="85, 82"
        />
      </Svg>

      <View style={styles.gaugeCenter}>
        <Text style={styles.gaugePercent}>{safePercent}%</Text>
        <Text style={styles.gaugeSub}>{subtitle}</Text>
      </View>

      <View style={styles.crownBadge}>
        <Ionicons name="trophy" size={18} color="#FDE047" />
      </View>
    </View>
  );
}

export function CalendarReminderIllustration() {
  return (
    <View style={{ width: 150, height: 120, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={150} height={120} viewBox="0 0 150 120">
        {/* Calendar Body */}
        <Rect x="22" y="24" width="96" height="78" rx="10" fill="#ECEEFE" />
        <Rect x="22" y="24" width="96" height="22" rx="10" fill="#7C8CF8" />
        {/* Calendar Rings */}
        <Circle cx="44" cy="35" r="4" fill="#FFFFFF" />
        <Circle cx="70" cy="35" r="4" fill="#FFFFFF" />
        <Circle cx="96" cy="35" r="4" fill="#FFFFFF" />
        {/* Calendar Grid Dots */}
        <Rect x="34" y="56" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="54" y="56" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="74" y="56" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="94" y="56" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="34" y="74" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="54" y="74" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="74" y="74" width="12" height="10" rx="3" fill="#CBD2FA" />
        <Rect x="94" y="74" width="12" height="10" rx="3" fill="#CBD2FA" />
        {/* Top-Right Mint Clock */}
        <Circle cx="116" cy="24" r="18" fill="#44C08A" />
        <Path d="M116 14 V24 L123 28" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" fill="none" />
        {/* Bottom-Left Coral Rocket Badge */}
        <Circle cx="26" cy="96" r="15" fill="#FF784E" />
        <Path d="M21 101 L31 91 M26 90 L32 90 L32 96" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" fill="none" />
        {/* Bottom-Right Green Cursor */}
        <Polygon points="112,86 116,112 123,103 134,104" fill="#84CC16" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  logoWrap: {
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.soft,
  },
  gaugeWrap: {
    width: 170,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCenter: {
    position: 'absolute',
    alignItems: 'center',
    top: 50,
  },
  gaugePercent: {
    fontSize: 30,
    fontWeight: '900',
    color: '#6C84C9',
  },
  gaugeSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  crownBadge: {
    position: 'absolute',
    bottom: 6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
});
