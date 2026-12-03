import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { Run, WearStatus } from '../domain/types';

export const colors = {
  bg: '#F6F7F9',
  card: '#FFFFFF',
  text: '#14171F',
  sub: '#6B7280',
  border: '#E5E7EB',
  accent: '#2563EB',
  good: '#16A34A',
  worn: '#CA8A04',
  replaceSoon: '#EA580C',
  replace: '#DC2626',
};

export const STATUS_LABEL: Record<WearStatus, string> = {
  good: '양호',
  worn: '사용감 있음',
  replaceSoon: '곧 교체',
  replace: '교체 필요',
};

export function WearBar({ remaining, status }: { remaining: number; status: WearStatus }) {
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${remaining * 100}%`, backgroundColor: colors[status] }]} />
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? colors.replace : colors.card;
  const fg = variant === 'secondary' ? colors.text : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export const fmtKm = (km: number) => `${km.toFixed(km < 100 ? 1 : 0)} km`;

export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

export const fmtPace = (run: Run) => {
  const s = run.durationS / (run.distanceM / 1000);
  return `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"/km`;
};

const styles = StyleSheet.create({
  barTrack: { height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  button: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
