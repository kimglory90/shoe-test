import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Run, RunWear } from '../domain/types';
import { useStore } from '../store/StoreProvider';
import { colors, fmtDate, fmtKm, fmtPace } from './ui';

/** 러닝 한 줄. 탭하면 다른 신발로 재배정할 수 있다. */
export function RunRow({ run, wear, currentShoeId }: { run: Run; wear?: RunWear; currentShoeId?: string }) {
  const { shoes, assignRun } = useStore();
  const [open, setOpen] = useState(false);
  const f = wear?.factors;
  return (
    <Pressable onPress={() => setOpen((o) => !o)} style={styles.row}>
      <View style={styles.line}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {fmtDate(run.start)} · {fmtKm(run.distanceM / 1000)}
            {run.indoor ? ' · 트레드밀' : ''}
          </Text>
          <Text style={styles.sub}>
            {fmtPace(run)} · {run.sourceName}
          </Text>
        </View>
        {wear && (
          <Text style={styles.effective}>
            마모 {fmtKm(wear.effectiveKm)}
          </Text>
        )}
      </View>
      {open && (
        <View style={{ marginTop: 8, gap: 8 }}>
          {f && (
            <Text style={styles.sub}>
              계수 — 페이스 ×{f.pace} · 체중 ×{f.weight} · 회복 ×{f.recovery} · 고도 ×
              {f.elevation}
            </Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {shoes.map((s) => (
              <Chip
                key={s.id}
                label={`${s.brand} ${s.model}`}
                selected={s.id === currentShoeId}
                onPress={() => assignRun(run.id, s.id)}
              />
            ))}
            <Chip label="신발 없음" selected={!currentShoeId} onPress={() => assignRun(run.id, null)} />
          </ScrollView>
        </View>
      )}
    </Pressable>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  sub: { fontSize: 12, color: colors.sub, marginTop: 2 },
  effective: { fontSize: 13, color: colors.sub },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 13, color: colors.text },
});
