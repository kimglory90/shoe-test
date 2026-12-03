import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { Button, Card, colors } from '../components/ui';
import { useStore } from '../store/StoreProvider';

export default function Settings() {
  const store = useStore();
  const [weight, setWeight] = useState(String(store.profile.weightKg));
  const parsed = Number(weight);
  const valid = parsed >= 30 && parsed <= 200;

  const confirmReset = () => {
    const msg = '신발과 러닝 기록을 모두 지울까요? 되돌릴 수 없습니다.';
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) store.resetAll();
      return;
    }
    Alert.alert('데이터 초기화', msg, [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: store.resetAll },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.h}>체중 (kg)</Text>
        <Text style={styles.sub}>
          체중이 무거울수록 미드솔에 가해지는 하중이 커집니다. 건강 앱에 체중 기록이 있으면 동기화 때 자동으로
          갱신됩니다.
        </Text>
        <TextInput style={styles.input} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        <Button title="저장" disabled={!valid} onPress={() => store.setProfile({ ...store.profile, weightKg: parsed })} />
      </Card>

      <Card>
        <Text style={styles.h}>데이터 출처: {store.sourceLabel}</Text>
        <Text style={styles.sub}>{store.sourceDescription}</Text>
        <Text style={styles.sub}>
          • iPhone: Nike Run Club 앱 설정에서 '건강' 연동을 켜면 러닝이 Apple 건강에 기록됩니다.{'\n'}• Android:
          Samsung Health / Nike Run Club 의 Health Connect 연동을 켜 주세요.{'\n'}• 같은 러닝이 여러 앱에 기록되면 시간이
          겹치는 기록을 하나로 합칩니다.
        </Text>
      </Card>

      <Card>
        <Text style={styles.h}>데이터 초기화</Text>
        <Text style={styles.sub}>등록한 신발과 러닝 기록을 모두 지웁니다. 데이터는 이 기기에만 저장되어 있습니다.</Text>
        <Button title="모두 지우기" variant="danger" onPress={confirmReset} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  h: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.sub, marginTop: 6, marginBottom: 6, lineHeight: 19 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 12,
    color: colors.text,
  },
});
