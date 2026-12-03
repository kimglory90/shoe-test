import { Link, Stack, router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppleImportCard } from '../components/AppleImportCard';
import { Button, Card, colors, fmtDate, fmtKm, STATUS_LABEL, WearBar } from '../components/ui';
import { useStore } from '../store/StoreProvider';

export default function Home() {
  const store = useStore();
  const { durability, syncing, syncError, lastSyncAt, unassignedRuns, runs } = store;
  const active = durability.filter((d) => !d.shoe.retiredAt).sort((a, b) => a.remaining - b.remaining);
  const retired = durability.filter((d) => d.shoe.retiredAt);
  const isWeb = Platform.OS === 'web';
  const hasRealData = runs.some((r) => r.platform !== 'mock');

  if (!store.loaded) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={isWeb ? undefined : <RefreshControl refreshing={syncing} onRefresh={store.sync} />}
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/settings" style={styles.headerLink}>
              설정
            </Link>
          ),
        }}
      />

      {isWeb && <AppleImportCard />}

      {(!isWeb || !hasRealData) && (
      <Card>
        <Text style={styles.sourceTitle}>{isWeb ? '샘플 데이터로 체험' : `${store.sourceLabel} 연동`}</Text>
        <Text style={styles.sub}>
          {lastSyncAt ? `마지막 동기화 ${fmtDate(lastSyncAt)} · 러닝 ${runs.length}회` : store.sourceDescription}
        </Text>
        {syncError && <Text style={styles.error}>{syncError}</Text>}
        <View style={{ height: 12 }} />
        <Button
          title={syncing ? '불러오는 중…' : isWeb ? '샘플 러닝 기록 넣기' : '러닝 기록 동기화'}
          variant={isWeb ? 'secondary' : 'primary'}
          onPress={store.sync}
          disabled={syncing}
        />
      </Card>
      )}

      {durability.length === 0 && (
        <Card>
          <Text style={styles.emptyTitle}>러닝화를 등록해 주세요</Text>
          <Text style={styles.sub}>
            신발을 등록하면 사용 시작일 이후의 러닝이 자동으로 배정되어, 거리·페이스·체중·휴식 간격·미드솔 폼을 반영한
            내구성이 계산됩니다.
          </Text>
        </Card>
      )}

      {active.map((d) => (
        <Pressable key={d.shoe.id} onPress={() => router.push(`/shoe/${d.shoe.id}`)}>
          <Card>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>{d.shoe.brand}</Text>
                <Text style={styles.model}>
                  {d.shoe.model}
                  {d.shoe.isDefault ? '  ★' : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.pct, { color: colors[d.status] }]}>{Math.round(d.remaining * 100)}%</Text>
                <Text style={[styles.status, { color: colors[d.status] }]}>{STATUS_LABEL[d.status]}</Text>
              </View>
            </View>
            <WearBar remaining={d.remaining} status={d.status} />
            <Text style={styles.sub}>
              {fmtKm(d.actualKm)} 주행 · 예상 수명 {fmtKm(d.lifespanKm)}
              {d.projectedReplaceDate ? ` · 교체 예상 ${fmtDate(d.projectedReplaceDate)}` : ''}
            </Text>
          </Card>
        </Pressable>
      ))}

      {unassignedRuns.length > 0 && (
        <Pressable onPress={() => router.push('/runs')}>
          <Card style={{ borderColor: colors.worn }}>
            <Text style={styles.sourceTitle}>배정되지 않은 러닝 {unassignedRuns.length}회</Text>
            <Text style={styles.sub}>탭해서 어떤 신발로 달렸는지 지정하세요.</Text>
          </Card>
        </Pressable>
      )}

      <Button title="+ 러닝화 추가" variant="secondary" onPress={() => router.push('/shoe/edit')} />
      <Button title="전체 러닝 기록" variant="secondary" onPress={() => router.push('/runs')} />

      {retired.length > 0 && (
        <>
          <Text style={styles.section}>은퇴한 신발</Text>
          {retired.map((d) => (
            <Pressable key={d.shoe.id} onPress={() => router.push(`/shoe/${d.shoe.id}`)}>
              <Card style={{ opacity: 0.7 }}>
                <Text style={styles.model}>
                  {d.shoe.brand} {d.shoe.model}
                </Text>
                <Text style={styles.sub}>
                  총 {fmtKm(d.actualKm)} · {fmtDate(d.shoe.startDate)} ~ {fmtDate(d.shoe.retiredAt!)}
                </Text>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 48 },
  headerLink: { color: colors.accent, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  brand: { fontSize: 13, color: colors.sub },
  model: { fontSize: 18, fontWeight: '700', color: colors.text },
  pct: { fontSize: 26, fontWeight: '800' },
  status: { fontSize: 12, fontWeight: '600' },
  sub: { fontSize: 13, color: colors.sub, marginTop: 8, lineHeight: 19 },
  sourceTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  error: { color: colors.replace, marginTop: 8 },
  section: { fontSize: 15, fontWeight: '700', color: colors.sub, marginTop: 12 },
});
