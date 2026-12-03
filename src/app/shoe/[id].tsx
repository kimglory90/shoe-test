import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MidsoleView } from '../../components/MidsoleView';
import { RunRow } from '../../components/RunRow';
import { Button, Card, colors, fmtDate, fmtKm, STATUS_LABEL, WearBar } from '../../components/ui';
import { FAMILY_PARAMS } from '../../domain/foams';
import { CATEGORY_LABEL } from '../../domain/wearModel';
import { useStore } from '../../store/StoreProvider';

export default function ShoeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const d = store.durability.find((x) => x.shoe.id === id);
  if (!d) return <Text style={{ padding: 16 }}>신발을 찾을 수 없습니다.</Text>;
  const { shoe } = d;
  const used = d.effectiveKm + d.agingKm;
  const multiplier = d.actualKm > 0 ? d.effectiveKm / d.actualKm : 1;

  const toggleRetire = () =>
    store.upsertShoe({ ...shoe, retiredAt: shoe.retiredAt ? undefined : new Date().toISOString(), isDefault: false });

  const remove = () => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${shoe.brand} ${shoe.model}을(를) 삭제할까요?`)) {
        store.deleteShoe(shoe.id);
        router.back();
      }
      return;
    }
    Alert.alert('신발 삭제', `${shoe.brand} ${shoe.model}을(를) 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          store.deleteShoe(shoe.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: shoe.model }} />
      <Card>
        <Text style={styles.sub}>
          {shoe.brand} · {CATEGORY_LABEL[shoe.category]} · {fmtDate(shoe.startDate)}부터
        </Text>
        <View style={styles.big}>
          <Text style={[styles.pct, { color: colors[d.status] }]}>{Math.round(d.remaining * 100)}%</Text>
          <Text style={[styles.status, { color: colors[d.status] }]}>{STATUS_LABEL[d.status]}</Text>
        </View>
        <WearBar remaining={d.remaining} status={d.status} />
        {d.projectedReplaceDate && (
          <Text style={styles.sub}>최근 8주 페이스라면 {fmtDate(d.projectedReplaceDate)} 무렵 교체가 필요합니다.</Text>
        )}
      </Card>

      <Card>
        <Text style={styles.h}>추정 쿠션 유지율</Text>
        <View style={styles.big}>
          <Text style={[styles.pct, { fontSize: 32, color: colors.text }]}>{Math.round(d.cushionRetention * 100)}%</Text>
          <Text style={styles.sub}>새 신발 대비</Text>
        </View>
        <Text style={styles.note}>
          폼은 초반 수십~100km 에서 쿠션이 크게 줄고 이후 완만해집니다.{' '}
          {d.retentionEvidenceShare >= 0.99
            ? '이 신발의 폼(EVA)은 연구 측정 데이터에 맞춘 곡선을 씁니다.'
            : shoe.midsole?.length
              ? '이 신발의 폼은 장기 측정 데이터가 공개되어 있지 않아, 소재 특성으로 추정한 곡선입니다.'
              : '미드솔 정보가 없어 EVA 곡선으로 계산했습니다. 정보 수정에서 모델을 검색해 보세요.'}
        </Text>
      </Card>

      {shoe.midsole?.length ? (
        <Card>
          <Text style={styles.h}>미드솔</Text>
          <MidsoleView midsole={shoe.midsole} plate={shoe.plate} spec={shoe.spec} />
        </Card>
      ) : null}

      <Card>
        <Text style={styles.h}>내구성 계산</Text>
        <Stat label="실제 주행 거리" value={fmtKm(d.actualKm)} />
        <Stat label={`유효 마모 거리 (평균 ×${multiplier.toFixed(2)})`} value={fmtKm(d.effectiveKm)} />
        <Stat label="시간 경과에 따른 폼 노화" value={fmtKm(d.agingKm)} />
        <Stat label="누적 소모" value={`${fmtKm(used)} / ${fmtKm(d.lifespanKm)}`} bold />
        <Text style={styles.note}>
          권장 교체 거리 {fmtKm(d.lifespanKm)}:{' '}
          {shoe.lifespanKm
            ? '직접 지정한 값'
            : shoe.midsole?.length
              ? `미드솔 폼 계열(${[...new Set(shoe.midsole.map((l) => FAMILY_PARAMS[l.family].label))].join(', ')})과 신발 종류로 계산`
              : '신발 종류 기본값'}
        </Text>
        <Text style={styles.note}>
          유효 마모 거리는 러닝마다 페이스(빠를수록↑), 체중({store.profile.weightKg}kg), 직전 러닝과의
          간격(48시간 미만↑), 고저차를 곱해 계산합니다. 밑창이 눈에 띄게 닳았거나 쿠션이 꺼진 느낌이 들면 수치와
          관계없이 교체를 고려하세요.
        </Text>
      </Card>

      <Card>
        <Text style={styles.h}>러닝 {d.runs.length}회</Text>
        {d.runs.length === 0 && <Text style={styles.sub}>배정된 러닝이 없습니다.</Text>}
        {[...d.runs].reverse().map((w) => (
          <RunRow key={w.run.id} run={w.run} wear={w} currentShoeId={shoe.id} />
        ))}
      </Card>

      <Button title="정보 수정" variant="secondary" onPress={() => router.push(`/shoe/edit?id=${shoe.id}`)} />
      <Button title={shoe.retiredAt ? '다시 사용하기' : '은퇴시키기'} variant="secondary" onPress={toggleRetire} />
      <Button title="삭제" variant="danger" onPress={remove} />
    </ScrollView>
  );
}

function Stat({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.statValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 48 },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginVertical: 10 },
  pct: { fontSize: 44, fontWeight: '800' },
  status: { fontSize: 16, fontWeight: '700' },
  sub: { fontSize: 13, color: colors.sub, marginTop: 6, lineHeight: 19 },
  h: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 6 },
  stat: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  statLabel: { fontSize: 14, color: colors.sub, flex: 1 },
  statValue: { fontSize: 14, color: colors.text },
  bold: { fontWeight: '700', color: colors.text },
  note: { fontSize: 12, color: colors.sub, marginTop: 10, lineHeight: 18 },
});
