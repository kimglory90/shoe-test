import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIDENCE_LABEL, FAMILY_PARAMS, type Confidence, type FoamFamily } from '../domain/foams';
import type { MidsoleLayer, PlateType, SpecInfo } from '../domain/types';
import { colors } from './ui';

const PLATE_LABEL: Record<PlateType, string> = {
  carbon: '카본 플레이트',
  carbonRods: '카본 로드',
  nylon: '나일론 플레이트',
  pebax: 'Pebax 플레이트',
  none: '',
};
const SOURCE_LABEL: Record<SpecInfo['source'], string> = { db: '내장 DB', ai: 'AI 웹 조회', manual: '직접 입력' };
const FAMILIES = Object.keys(FAMILY_PARAMS) as FoamFamily[];

export function ConfidenceBadge({ c }: { c: Confidence }) {
  const color = c === 'official' ? colors.good : c === 'reported' ? colors.accent : colors.worn;
  return (
    <Text style={[styles.badge, { color, borderColor: color }]}>{CONFIDENCE_LABEL[c]}</Text>
  );
}

/** 미드솔 구성 표시. onChangeFamily 가 있으면 계열을 직접 고칠 수 있다. */
export function MidsoleView({
  midsole,
  plate,
  spec,
  onChangeFamily,
}: {
  midsole: MidsoleLayer[];
  plate?: PlateType;
  spec?: SpecInfo;
  onChangeFamily?: (index: number, family: FoamFamily) => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      {midsole.map((l, i) => (
        <View key={i} style={{ gap: 4 }}>
          <View style={styles.row}>
            <Text style={styles.foam}>
              {l.foamName} <Text style={styles.sub}>· {FAMILY_PARAMS[l.family].label}</Text>
              {midsole.length > 1 && <Text style={styles.sub}> · {Math.round(l.share * 100)}%</Text>}
            </Text>
            <ConfidenceBadge c={l.confidence} />
          </View>
          {l.note && <Text style={styles.note}>{l.note}</Text>}
          {onChangeFamily && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {FAMILIES.map((fam) => (
                <Pressable
                  key={fam}
                  onPress={() => onChangeFamily(i, fam)}
                  style={[styles.chip, fam === l.family && styles.chipOn]}
                >
                  <Text style={[styles.chipText, fam === l.family && { color: '#fff' }]}>{FAMILY_PARAMS[fam].label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      ))}
      {plate && plate !== 'none' && <Text style={styles.sub}>{PLATE_LABEL[plate]}</Text>}
      {spec && (
        <View style={{ gap: 4 }}>
          <View style={styles.row}>
            <Text style={styles.sub}>출처: {SOURCE_LABEL[spec.source]} · 모델-폼 매핑</Text>
            <ConfidenceBadge c={spec.confidence} />
          </View>
          {spec.note ? <Text style={styles.note}>{spec.note}</Text> : null}
          {spec.sources?.map((url) => (
            <Text key={url} style={styles.link} numberOfLines={1} onPress={() => Linking.openURL(url)}>
              {url}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  foam: { fontSize: 15, fontWeight: '600', color: colors.text, flexShrink: 1 },
  sub: { fontSize: 13, color: colors.sub, fontWeight: '400' },
  note: { fontSize: 12, color: colors.sub, lineHeight: 17 },
  link: { fontSize: 12, color: colors.accent },
  badge: { fontSize: 11, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 12, color: colors.text },
});
