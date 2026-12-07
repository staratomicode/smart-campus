import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme';
import { CalendarReminderIllustration } from './EStudyIllustrations';
import { PrimaryButton } from './PrimaryButton';

export const REMINDER_STORAGE_KEY = '@smartcampus_reminder';

export interface ReminderPreference {
  timeOfDay: 'Pagi' | 'Siang' | 'Malam';
  frequency: 'Hari Kuliah' | 'Akhir Pekan';
  enabled: boolean;
}

interface ReminderModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: (pref: ReminderPreference) => void;
}

export function ReminderModal({ visible, onClose, onSaved }: ReminderModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [timeOfDay, setTimeOfDay] = useState<ReminderPreference['timeOfDay']>('Siang');
  const [frequency, setFrequency] = useState<ReminderPreference['frequency']>('Hari Kuliah');

  useEffect(() => {
    if (visible) {
      setStep(1);
      AsyncStorage.getItem(REMINDER_STORAGE_KEY)
        .then((raw) => {
          if (raw) {
            const parsed = JSON.parse(raw) as ReminderPreference;
            if (parsed.timeOfDay) setTimeOfDay(parsed.timeOfDay);
            if (parsed.frequency) setFrequency(parsed.frequency);
          }
        })
        .catch(() => undefined);
    }
  }, [visible]);

  async function handleSave() {
    const pref: ReminderPreference = { timeOfDay, frequency, enabled: true };
    await AsyncStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(pref)).catch(() => undefined);
    onSaved?.(pref);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {step === 1 ? (
            <View style={styles.stepWrap}>
              <CalendarReminderIllustration />
              <Text style={styles.title}>Buat Jadwal Belajar</Text>
              <Text style={styles.subtitle}>
                Atur pengingat agar Anda selalu hadir tepat waktu dan konsisten menyelesaikan
                perkuliahan & kuis kelas.
              </Text>
              <PrimaryButton
                title="Atur Pengingat"
                onPress={() => setStep(2)}
                style={{ width: '100%', marginTop: 18 }}
              />
              <TouchableOpacity onPress={onClose} style={styles.laterBtn}>
                <Text style={styles.laterText}>Nanti Saja</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.stepWrap}>
              <Text style={styles.title}>Buat Jadwal Belajar</Text>
              <Text style={styles.subtitle}>Pengingat membantu belajar menjadi kebiasaan</Text>

              <View style={styles.chipsRow}>
                {(['Pagi', 'Siang', 'Malam'] as const).map((slot) => {
                  const active = timeOfDay === slot;
                  return (
                    <TouchableOpacity
                      key={slot}
                      onPress={() => setTimeOfDay(slot)}
                      style={[styles.choiceBox, active && styles.choiceBoxActive]}
                    >
                      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.freqLabel}>Seberapa Sering</Text>
              <View style={styles.chipsRow}>
                {(['Hari Kuliah', 'Akhir Pekan'] as const).map((freq) => {
                  const active = frequency === freq;
                  return (
                    <TouchableOpacity
                      key={freq}
                      onPress={() => setFrequency(freq)}
                      style={[styles.choiceBox, { flex: 1 }, active && styles.choiceBoxActive]}
                    >
                      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                        {freq}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <PrimaryButton
                title="Simpan Pengingat"
                onPress={handleSave}
                style={{ width: '100%', marginTop: 22 }}
              />
              <TouchableOpacity onPress={onClose} style={styles.laterBtn}>
                <Text style={styles.laterText}>Nanti Saja</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.xxl,
    paddingBottom: 32,
  },
  stepWrap: { alignItems: 'center' },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 20,
  },
  choiceBox: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  choiceBoxActive: {
    borderColor: COLORS.periwinkle,
    backgroundColor: COLORS.periwinkleSoft,
  },
  choiceText: { fontSize: 13.5, fontWeight: '600', color: COLORS.text },
  choiceTextActive: { color: COLORS.periwinkle, fontWeight: '700' },
  freqLabel: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 22,
  },
  laterBtn: { paddingVertical: 12, marginTop: 6 },
  laterText: { fontSize: 14.5, fontWeight: '600', color: COLORS.text },
});
