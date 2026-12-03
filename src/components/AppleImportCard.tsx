import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pickFile, readAppleExport } from '../health/importAppleExport';
import { useStore } from '../store/StoreProvider';
import { Button, Card, colors } from './ui';

/** 웹(홈 화면에 추가한 웹앱)용: 건강 앱 내보내기 파일로 러닝 기록 가져오기 */
export function AppleImportCard() {
  const store = useStore();
  const [state, setState] = useState<{ progress?: number; message?: string; error?: string }>({});
  const busy = state.progress !== undefined;
  const hasRealData = store.runs.some((r) => r.platform !== 'mock');

  const run = async () => {
    const file = await pickFile();
    if (!file) return;
    setState({ progress: 0 });
    try {
      const { runs, weightKg } = await readAppleExport(file, (p) => setState({ progress: p }));
      store.importRuns(runs, weightKg);
      setState({
        message: `러닝 ${runs.length}회를 가져왔습니다${weightKg ? ` (체중 ${weightKg}kg 반영)` : ''}.`,
      });
    } catch (e) {
      setState({ error: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <Card style={{ gap: 8 }}>
      <Text style={styles.title}>Apple 건강 데이터 가져오기</Text>
      {!hasRealData && (
        <Text style={styles.sub}>
          1. 아이폰 <Text style={styles.b}>건강</Text> 앱 → 오른쪽 위 프로필 사진 →{' '}
          <Text style={styles.b}>모든 건강 데이터 내보내기</Text>
          {'\n'}2. 공유 시트에서 <Text style={styles.b}>파일에 저장</Text>
          {'\n'}3. 아래 버튼으로 저장한 <Text style={styles.b}>내보내기.zip</Text> 선택
          {'\n'}Nike Run Club·Apple Watch 등 건강 앱에 기록된 러닝이 모두 들어옵니다. 파일은 기기 안에서만
          처리되고 어디에도 업로드되지 않습니다.
        </Text>
      )}
      {hasRealData && (
        <Text style={styles.sub}>새 러닝을 반영하려면 건강 앱에서 다시 내보낸 뒤 가져오세요. 기존 기록과 자동으로 합쳐집니다.</Text>
      )}
      {busy ? (
        <View style={{ gap: 6 }}>
          <Text style={styles.sub}>읽는 중… {Math.round((state.progress ?? 0) * 100)}% (큰 파일은 1~2분 걸릴 수 있어요)</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(state.progress ?? 0) * 100}%` }]} />
          </View>
        </View>
      ) : (
        <Button title={hasRealData ? '다시 가져오기' : '내보내기 파일 선택'} onPress={run} />
      )}
      {state.message && <Text style={[styles.sub, { color: colors.good }]}>{state.message}</Text>}
      {state.error && <Text style={[styles.sub, { color: colors.replace }]}>{state.error}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.sub, lineHeight: 20 },
  b: { fontWeight: '700', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent },
});
