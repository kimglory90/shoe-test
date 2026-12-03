import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { RunRow } from '../components/RunRow';
import { colors } from '../components/ui';
import { useStore } from '../store/StoreProvider';

export default function Runs() {
  const { runs, durability } = useStore();
  const { shoeByRun, wearByRun } = useMemo(() => {
    const shoeByRun = new Map<string, string>();
    const wearByRun = new Map<string, (typeof durability)[number]['runs'][number]>();
    for (const d of durability)
      for (const w of d.runs) {
        shoeByRun.set(w.run.id, d.shoe.id);
        wearByRun.set(w.run.id, w);
      }
    return { shoeByRun, wearByRun };
  }, [durability]);
  const sorted = useMemo(() => [...runs].sort((a, b) => b.start.localeCompare(a.start)), [runs]);

  return (
    <FlatList
      data={sorted}
      keyExtractor={(r) => r.id}
      contentContainerStyle={styles.container}
      ListHeaderComponent={
        <Text style={styles.hint}>러닝을 탭하면 어떤 신발로 달렸는지 바꿀 수 있습니다.</Text>
      }
      ListEmptyComponent={<Text style={styles.hint}>아직 러닝 기록이 없습니다. 홈에서 동기화하세요.</Text>}
      renderItem={({ item }) => (
        <View>
          <RunRow run={item} wear={wearByRun.get(item.id)} currentShoeId={shoeByRun.get(item.id)} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingBottom: 48 },
  hint: { fontSize: 13, color: colors.sub, paddingVertical: 8 },
});
