import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { assignRuns, type Overrides } from '../domain/assignment';
import { dedupeRuns } from '../domain/dedupe';
import type { Profile, Run, Shoe, ShoeDurability } from '../domain/types';
import { computeDurability } from '../domain/wearModel';
import { healthSource } from '../health';

const STORAGE_KEY = 'shoe-wear/state/v1';
/** 처음 동기화 시 가져올 기간 */
const INITIAL_LOOKBACK_DAYS = 730;

interface PersistedState {
  shoes: Shoe[];
  runs: Run[];
  overrides: Overrides;
  profile: Profile;
  lastSyncAt?: string;
}

const initialState: PersistedState = {
  shoes: [],
  runs: [],
  overrides: {},
  profile: { weightKg: 70 },
};

interface Store extends PersistedState {
  loaded: boolean;
  syncing: boolean;
  syncError?: string;
  durability: ShoeDurability[];
  /** 어떤 신발에도 배정되지 않은 러닝 */
  unassignedRuns: Run[];
  sourceLabel: string;
  sourceDescription: string;
  sync(): Promise<void>;
  upsertShoe(shoe: Shoe): void;
  deleteShoe(id: string): void;
  assignRun(runId: string, shoeId: string | null): void;
  setProfile(profile: Profile): void;
  /** 건강 앱 내보내기 등 외부에서 가져온 러닝을 반영 (데모 데이터는 제거) */
  importRuns(runs: Run[], weightKg?: number): number;
  resetAll(): void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(initialState);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string>();

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setState({ ...initialState, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, loaded]);

  const sync = useCallback(async () => {
    setSyncing(true);
    setSyncError(undefined);
    try {
      if (!(await healthSource.isAvailable())) {
        throw new Error(`${healthSource.label}을(를) 이 기기에서 사용할 수 없습니다.`);
      }
      if (!(await healthSource.requestAccess())) {
        throw new Error('건강 데이터 읽기 권한이 필요합니다.');
      }
      // 마지막 동기화 1주 전부터 다시 읽어 늦게 동기화된 기록도 반영
      const since = state.lastSyncAt
        ? new Date(Date.parse(state.lastSyncAt) - 7 * 86_400_000)
        : new Date(Date.now() - INITIAL_LOOKBACK_DAYS * 86_400_000);
      const [fetched, weightKg] = await Promise.all([
        healthSource.fetchRuns(since),
        healthSource.fetchWeightKg().catch(() => undefined),
      ]);
      setState((prev) => {
        const byId = new Map(prev.runs.map((r) => [r.id, r]));
        for (const r of fetched) byId.set(r.id, r);
        return {
          ...prev,
          runs: dedupeRuns([...byId.values()]),
          profile: weightKg ? { ...prev.profile, weightKg: Math.round(weightKg * 10) / 10 } : prev.profile,
          lastSyncAt: new Date().toISOString(),
        };
      });
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }, [state.lastSyncAt]);

  const upsertShoe = useCallback((shoe: Shoe) => {
    setState((prev) => {
      let shoes = prev.shoes.some((s) => s.id === shoe.id)
        ? prev.shoes.map((s) => (s.id === shoe.id ? shoe : s))
        : [...prev.shoes, shoe];
      // 기본 신발은 하나만
      if (shoe.isDefault) shoes = shoes.map((s) => (s.id === shoe.id ? s : { ...s, isDefault: false }));
      return { ...prev, shoes };
    });
  }, []);

  const deleteShoe = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shoes: prev.shoes.filter((s) => s.id !== id),
      overrides: Object.fromEntries(Object.entries(prev.overrides).filter(([, v]) => v !== id)),
    }));
  }, []);

  const assignRun = useCallback((runId: string, shoeId: string | null) => {
    setState((prev) => ({ ...prev, overrides: { ...prev.overrides, [runId]: shoeId } }));
  }, []);

  const importRuns = useCallback((runs: Run[], weightKg?: number) => {
    setState((prev) => {
      const byId = new Map(prev.runs.filter((r) => r.platform !== 'mock').map((r) => [r.id, r]));
      for (const r of runs) byId.set(r.id, r);
      return {
        ...prev,
        runs: dedupeRuns([...byId.values()]),
        profile: weightKg ? { ...prev.profile, weightKg } : prev.profile,
        lastSyncAt: new Date().toISOString(),
      };
    });
    return runs.length;
  }, []);

  const resetAll = useCallback(() => setState(initialState), []);

  const setProfile = useCallback((profile: Profile) => setState((prev) => ({ ...prev, profile })), []);

  const derived = useMemo(() => {
    const assignment = assignRuns(state.runs, state.shoes, state.overrides);
    const assigned = new Set([...assignment.values()].flat().map((r) => r.id));
    return {
      durability: state.shoes.map((s) => computeDurability(s, assignment.get(s.id) ?? [], state.profile)),
      unassignedRuns: state.runs.filter((r) => !assigned.has(r.id)),
    };
  }, [state]);

  const value: Store = {
    ...state,
    ...derived,
    loaded,
    syncing,
    syncError,
    sourceLabel: healthSource.label,
    sourceDescription: healthSource.description,
    sync,
    upsertShoe,
    deleteShoe,
    assignRun,
    setProfile,
    importRuns,
    resetAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used within StoreProvider');
  return s;
}
