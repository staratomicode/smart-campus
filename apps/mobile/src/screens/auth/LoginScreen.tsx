import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BadgePill } from '../../components/BadgePill';
import { EStudyLogo } from '../../components/EStudyIllustrations';
import { PastelBackdrop } from '../../components/PastelBackdrop';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme';
import { UserRole } from '../../types';

export function LoginScreen() {
  const { login, register, loginDemo, isLiveMode } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('budi.santoso@smartcampus.ac.id');
  const [password, setPassword] = useState('Password123!');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [nimOrNip, setNimOrNip] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      if (isRegister) {
        if (!fullName.trim()) {
          setError('Nama lengkap wajib diisi.');
          setLoading(false);
          return;
        }
        await register({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
          nimOrNip: nimOrNip.trim() || undefined,
        });
      } else {
        await login(email.trim(), password);
      }
    } catch (e) {
      setError((e as Error).message || 'Gagal masuk. Periksa kembali kredensial Anda.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemo(demoRole: UserRole) {
    setLoading(true);
    setError(null);
    try {
      await loginDemo(demoRole);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PastelBackdrop>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Top Logo Branding (matches Login.png) */}
            <View style={styles.brandBlock}>
              <EStudyLogo size={64} />
              <Text style={styles.brandTitle}>Smart Campus</Text>
              <Text style={styles.brandSub}>Belajar & Absensi Kampus Modern</Text>
              <View style={{ marginTop: 8 }}>
                <BadgePill
                  label={isLiveMode ? 'API Live Terhubung' : 'Mode Demo Lokal'}
                  color={isLiveMode ? COLORS.primary : COLORS.periwinkle}
                  backgroundColor="#FFFFFF"
                  icon={isLiveMode ? 'cloud-done-outline' : 'sparkles-outline'}
                />
              </View>
            </View>

            {/* Heading */}
            <Text style={styles.heading}>{isRegister ? 'Daftar Akun' : 'Masuk'}</Text>
            <Text style={styles.subHeading}>
              {isRegister
                ? 'Masukkan informasi akun kampus Anda'
                : 'Masukkan email kampus dan kata sandi Anda'}
            </Text>

            {isRegister ? (
              <>
                <View style={styles.inputCard}>
                  <View style={styles.inputIconWrap}>
                    <Ionicons name="person-outline" size={20} color={COLORS.text} />
                  </View>
                  <View style={styles.inputDivider} />
                  <View style={styles.inputContent}>
                    <Text style={styles.inputMiniLabel}>Nama Lengkap</Text>
                    <TextInput
                      style={styles.inputField}
                      placeholder="Budi Santoso"
                      placeholderTextColor={COLORS.textMuted}
                      value={fullName}
                      onChangeText={setFullName}
                    />
                  </View>
                </View>

                <View style={styles.roleRow}>
                  {(['STUDENT', 'LECTURER'] as UserRole[]).map((r) => (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setRole(r)}
                      style={[styles.roleChip, role === r && styles.roleChipActive]}
                    >
                      <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
                        {r === 'STUDENT' ? 'Mahasiswa' : 'Dosen'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.inputCard}>
                  <View style={styles.inputIconWrap}>
                    <Ionicons name="card-outline" size={20} color={COLORS.text} />
                  </View>
                  <View style={styles.inputDivider} />
                  <View style={styles.inputContent}>
                    <Text style={styles.inputMiniLabel}>{role === 'STUDENT' ? 'NIM' : 'NIDN'}</Text>
                    <TextInput
                      style={styles.inputField}
                      placeholder="220101045"
                      placeholderTextColor={COLORS.textMuted}
                      value={nimOrNip}
                      onChangeText={setNimOrNip}
                    />
                  </View>
                </View>
              </>
            ) : null}

            {/* Email Floating Input Card */}
            <View style={styles.inputCard}>
              <View style={styles.inputIconWrap}>
                <Ionicons name="mail-outline" size={20} color={COLORS.text} />
              </View>
              <View style={styles.inputDivider} />
              <View style={styles.inputContent}>
                <Text style={styles.inputMiniLabel}>Email</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="budi.santoso@smartcampus.ac.id"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            {/* Password Floating Input Card */}
            <View style={styles.inputCard}>
              <View style={styles.inputIconWrap}>
                <Ionicons name="lock-open-outline" size={20} color={COLORS.text} />
              </View>
              <View style={styles.inputDivider} />
              <View style={styles.inputContent}>
                <Text style={styles.inputMiniLabel}>Kata Sandi</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>

            {!isRegister ? (
              <TouchableOpacity
                style={styles.forgotWrap}
                onPress={() => setError('Gunakan akun demo cepat di bawah atau kata sandi Password123!')}
              >
                <Text style={styles.forgotText}>Lupa kata sandi?</Text>
              </TouchableOpacity>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <PrimaryButton
              title={isRegister ? 'Daftar Sekarang' : 'Masuk'}
              loading={loading}
              onPress={handleSubmit}
              style={{ marginTop: 14 }}
            />

            <Text style={styles.orText}>Atau masuk cepat sebagai</Text>

            {/* Outlined Demo Role Buttons (styled like Facebook / Google buttons in Login.png) */}
            <View style={styles.demoRow}>
              <TouchableOpacity
                style={[styles.demoOutlineBtn, { borderColor: COLORS.periwinkle }]}
                onPress={() => handleDemo('STUDENT')}
              >
                <Ionicons name="person-circle-outline" size={18} color={COLORS.periwinkle} />
                <Text style={[styles.demoOutlineText, { color: COLORS.periwinkle }]}>
                  Mahasiswa
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoOutlineBtn, { borderColor: COLORS.coral }]}
                onPress={() => handleDemo('LECTURER')}
              >
                <Ionicons name="easel-outline" size={18} color={COLORS.coral} />
                <Text style={[styles.demoOutlineText, { color: COLORS.coral }]}>Dosen</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoOutlineBtn, { borderColor: COLORS.primary }]}
                onPress={() => handleDemo('ADMIN')}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
                <Text style={[styles.demoOutlineText, { color: COLORS.primary }]}>Admin</Text>
              </TouchableOpacity>
            </View>

            {/* Footer Toggle (matches "Don't have an account? Sign Up >") */}
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>
                {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
              </Text>
              <TouchableOpacity
                style={styles.footerAction}
                onPress={() => {
                  setError(null);
                  setIsRegister(!isRegister);
                }}
              >
                <Text style={styles.footerLink}>{isRegister ? 'Masuk' : 'Daftar'}</Text>
                <Ionicons name="caret-forward" size={14} color={COLORS.coral} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PastelBackdrop>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: SPACING.xxl, paddingTop: 28, paddingBottom: 36 },
  brandBlock: { alignItems: 'center', marginBottom: 28 },
  brandTitle: { fontSize: 23, fontWeight: '800', color: COLORS.text, marginTop: 12 },
  brandSub: { fontSize: 13.5, color: COLORS.textSecondary, marginTop: 3 },
  heading: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  subHeading: { fontSize: 13.5, color: COLORS.textSecondary, marginBottom: 18 },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    ...SHADOWS.card,
  },
  inputIconWrap: { width: 28, alignItems: 'center', justifyContent: 'center' },
  inputDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border,
    marginHorizontal: 10,
  },
  inputContent: { flex: 1 },
  inputMiniLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600', marginBottom: 2 },
  inputField: { fontSize: 14.5, fontWeight: '600', color: COLORS.text, paddingVertical: 2 },
  eyeBtn: { padding: 4 },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  roleChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  roleText: { fontWeight: '700', color: COLORS.textSecondary, fontSize: 13 },
  roleTextActive: { color: COLORS.primary },
  forgotWrap: { alignSelf: 'flex-end', marginTop: 2, marginBottom: 4 },
  forgotText: { fontSize: 13, fontWeight: '600', color: COLORS.coral },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.dangerSoft,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginTop: 8,
    gap: 8,
  },
  errorText: { color: COLORS.danger, fontSize: 12.5, flex: 1, fontWeight: '600' },
  orText: {
    textAlign: 'center',
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 22,
    marginBottom: 12,
  },
  demoRow: { flexDirection: 'row', gap: 8 },
  demoOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderRadius: RADIUS.sm,
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  demoOutlineText: { fontSize: 12.5, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 26,
  },
  footerPrompt: { fontSize: 13.5, color: COLORS.text },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  footerLink: { fontSize: 13.5, fontWeight: '700', color: COLORS.coral },
});
