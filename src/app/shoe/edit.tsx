import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MidsoleView } from '../../components/MidsoleView';
import { Button, Card, colors } from '../../components/ui';
import { FAMILY_PARAMS } from '../../domain/foams';
import { findInDb, suggestLines, type ShoeSpecResult } from '../../domain/shoeSearch';
import type { MidsoleLayer, PlateType, Shoe, ShoeCategory, SpecInfo } from '../../domain/types';
import { CATEGORY_LABEL, lifespanOf } from '../../domain/wearModel';
import { aiLookup, aiLookupAvailable } from '../../lookup/aiLookup';
import { useStore } from '../../store/StoreProvider';

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export default function EditShoe() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const store = useStore();
  const existing = store.shoes.find((s) => s.id === id);

  const [query, setQuery] = useState('');
  const [aiState, setAiState] = useState<{ loading: boolean; error?: string }>({ loading: false });

  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [category, setCategory] = useState<ShoeCategory>(existing?.category ?? 'daily');
  const [midsole, setMidsole] = useState<MidsoleLayer[] | undefined>(existing?.midsole);
  const [plate, setPlate] = useState<PlateType | undefined>(existing?.plate);
  const [spec, setSpec] = useState<SpecInfo | undefined>(existing?.spec);
  const [startDate, setStartDate] = useState(existing?.startDate.slice(0, 10) ?? today());
  const [initialKm, setInitialKm] = useState(String(existing?.initialKm ?? 0));
  const [lifespan, setLifespan] = useState(existing?.lifespanKm ? String(existing.lifespanKm) : '');
  const [isDefault, setIsDefault] = useState(existing?.isDefault ?? store.shoes.length === 0);

  const dbHits = useMemo(() => findInDb(query), [query]);
  const suggestions = useMemo(() => (dbHits.length ? [] : suggestLines(query)), [query, dbHits]);

  const applySpec = (r: ShoeSpecResult) => {
    setBrand(r.brand);
    setModel(r.model);
    setCategory(r.category);
    setMidsole(r.midsole);
    setPlate(r.plate);
    setSpec(r.spec);
    setQuery('');
    setAiState({ loading: false });
  };

  const runAi = async () => {
    setAiState({ loading: true });
    try {
      applySpec(await aiLookup(query.trim()));
    } catch (e) {
      setAiState({ loading: false, error: e instanceof Error ? e.message : String(e) });
    }
  };

  const changeFamily = (i: number, family: MidsoleLayer['family']) => {
    if (!midsole) return;
    setMidsole(midsole.map((l, j) => (j === i ? { ...l, family, confidence: 'estimated' } : l)));
    // 사용자가 고친 값은 직접 입력으로 표시
    setSpec((s) => (s ? { ...s, source: 'manual', note: s.note } : { source: 'manual', confidence: 'estimated' }));
  };

  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && !isNaN(Date.parse(startDate));
  const valid = brand.trim() && model.trim() && dateValid;

  const draft: Shoe = {
    id: existing?.id ?? newId(),
    brand: brand.trim(),
    model: model.trim(),
    category,
    startDate: dateValid ? new Date(`${startDate}T00:00:00`).toISOString() : new Date().toISOString(),
    retiredAt: existing?.retiredAt,
    initialKm: Math.max(0, Number(initialKm) || 0),
    lifespanKm: Number(lifespan) > 0 ? Number(lifespan) : undefined,
    isDefault,
    midsole,
    plate,
    spec,
  };
  const autoLifespan = lifespanOf({ ...draft, lifespanKm: undefined });

  const save = () => {
    store.upsertShoe(draft);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 10 }}>
        <Text style={styles.h}>모델 검색</Text>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setAiState({ loading: false });
          }}
          placeholder="예: 페가수스 41, Gel-Nimbus 27, 1080v14"
          autoCorrect={false}
        />
        {dbHits.map((r) => (
          <Pressable key={`${r.brand}${r.model}`} onPress={() => applySpec(r)} style={styles.hit}>
            <Text style={styles.hitTitle}>
              {r.brand} {r.model}
            </Text>
            <Text style={styles.sub}>
              {r.midsole.map((l) => `${l.foamName} (${FAMILY_PARAMS[l.family].label})`).join(' + ')} · 탭해서 적용
            </Text>
          </Pressable>
        ))}
        {suggestions.map((s) => (
          <Pressable key={`${s.brand}${s.line}`} onPress={() => setQuery(`${s.brand} ${s.line} `)} style={styles.suggest}>
            <Text style={styles.sub}>
              {s.brand} <Text style={{ color: colors.text }}>{s.line}</Text>
              {s.versions ? `  (DB 수록: ${s.versions})` : ''}
            </Text>
          </Pressable>
        ))}
        {query.trim().length >= 3 && dbHits.length === 0 && (
          <>
            <Text style={styles.sub}>
              내장 DB에 없는 모델/버전입니다.
              {aiLookupAvailable() ? ' AI가 웹에서 미드솔 정보를 찾아볼 수 있어요 (최대 1~2분).' : ''}
            </Text>
            {aiLookupAvailable() &&
              (aiState.loading ? (
                <View style={styles.loading}>
                  <ActivityIndicator />
                  <Text style={styles.sub}>제조사·리뷰 페이지를 확인하는 중…</Text>
                </View>
              ) : (
                <Button title={`"${query.trim()}" AI로 조회`} variant="secondary" onPress={runAi} />
              ))}
            {aiState.error && <Text style={styles.error}>{aiState.error}</Text>}
          </>
        )}
      </Card>

      {midsole && (
        <Card style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.h}>미드솔 구성</Text>
            <Pressable
              onPress={() => {
                setMidsole(undefined);
                setPlate(undefined);
                setSpec(undefined);
              }}
            >
              <Text style={styles.link}>지우기</Text>
            </Pressable>
          </View>
          <MidsoleView midsole={midsole} plate={plate} spec={spec} onChangeFamily={changeFamily} />
          <Text style={styles.sub}>틀린 폼 계열이 있으면 위에서 직접 고칠 수 있습니다.</Text>
        </Card>
      )}

      <Field label="브랜드">
        <TextInput style={styles.input} value={brand} onChangeText={setBrand} placeholder="예: Nike" />
      </Field>
      <Field label="모델">
        <TextInput style={styles.input} value={model} onChangeText={setModel} placeholder="예: Pegasus 42" />
      </Field>
      <Field label="종류">
        <View style={styles.chips}>
          {(Object.keys(CATEGORY_LABEL) as ShoeCategory[]).map((c) => (
            <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, c === category && styles.chipOn]}>
              <Text style={[styles.chipText, c === category && { color: '#fff' }]}>{CATEGORY_LABEL[c]}</Text>
            </Pressable>
          ))}
        </View>
      </Field>
      <Field label="사용 시작일 (YYYY-MM-DD)">
        <TextInput
          style={[styles.input, !dateValid && { borderColor: colors.replace }]}
          value={startDate}
          onChangeText={setStartDate}
          placeholder="2026-01-01"
          autoCapitalize="none"
        />
      </Field>
      <Field label="앱 사용 전 이미 달린 거리 (km)">
        <TextInput style={styles.input} value={initialKm} onChangeText={setInitialKm} keyboardType="decimal-pad" />
      </Field>
      <Field label={`권장 교체 거리 (km, 비우면 ${midsole ? '폼 기준' : '종류 기준'} ${autoLifespan})`}>
        <TextInput
          style={styles.input}
          value={lifespan}
          onChangeText={setLifespan}
          keyboardType="number-pad"
          placeholder={String(autoLifespan)}
        />
      </Field>
      <View style={styles.rowBetween}>
        <Text style={styles.label}>기본 신발 (새 러닝 자동 배정)</Text>
        <Switch value={isDefault} onValueChange={setIsDefault} />
      </View>
      <Button title="저장" onPress={save} disabled={!valid} />
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 48 },
  h: { fontSize: 16, fontWeight: '700', color: colors.text },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.sub, lineHeight: 18 },
  link: { fontSize: 14, color: colors.accent },
  error: { fontSize: 13, color: colors.replace },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  hit: { padding: 12, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', gap: 2 },
  hitTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  suggest: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 14, color: colors.text },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
