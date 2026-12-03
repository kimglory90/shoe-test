import {
  aggregateRecord,
  ExerciseType,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { sourceNameFor } from '../domain/dedupe';
import type { Run } from '../domain/types';
import type { HealthSource } from './types';

const RUN_TYPES: number[] = [ExerciseType.RUNNING, ExerciseType.RUNNING_TREADMILL];

let initialized = false;
async function ensureInit() {
  if (!initialized) initialized = await initialize();
  return initialized;
}

/**
 * Android Health Connect.
 * Samsung Health, Nike Run Club, Google Fit 등이 Health Connect 로 러닝을 동기화한다.
 * (Samsung Health 는 설정 > Health Connect 에서 '운동' 쓰기 권한을 켜야 함)
 */
export const healthSource: HealthSource = {
  platform: 'healthconnect',
  label: 'Health Connect',
  description:
    'Samsung Health, Nike Run Club 등 Health Connect 에 동기화된 러닝을 불러옵니다. Samsung Health 앱의 설정 > Health Connect 에서 운동 데이터 공유를 켜 주세요.',

  async isAvailable() {
    const status = await getSdkStatus();
    return status === SdkAvailabilityStatus.SDK_AVAILABLE;
  },

  async requestAccess() {
    if (!(await ensureInit())) return false;
    const granted = await requestPermission([
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'Distance' },
      { accessType: 'read', recordType: 'ElevationGained' },
      { accessType: 'read', recordType: 'Weight' },
    ]);
    return granted.some((p) => p.recordType === 'ExerciseSession');
  },

  async fetchRuns(since) {
    await ensureInit();
    const sessions: Awaited<ReturnType<typeof readRecords<'ExerciseSession'>>>['records'] = [];
    let pageToken: string | undefined;
    do {
      const page = await readRecords('ExerciseSession', {
        timeRangeFilter: { operator: 'after', startTime: since.toISOString() },
        pageToken,
      });
      sessions.push(...page.records);
      pageToken = page.pageToken || undefined;
    } while (pageToken);

    const runs: Run[] = [];
    for (const s of sessions) {
      if (!RUN_TYPES.includes(s.exerciseType)) continue;
      const range = { operator: 'between' as const, startTime: s.startTime, endTime: s.endTime };
      const origin = s.metadata?.dataOrigin;
      const dataOriginFilter = origin ? [origin] : undefined;
      // 세션에는 거리가 없으므로 같은 앱이 기록한 Distance 를 세션 구간으로 합산
      const [dist, elev] = await Promise.all([
        aggregateRecord({ recordType: 'Distance', timeRangeFilter: range, dataOriginFilter }),
        aggregateRecord({ recordType: 'ElevationGained', timeRangeFilter: range, dataOriginFilter }).catch(
          () => undefined,
        ),
      ]);
      const distanceM = dist.DISTANCE?.inMeters ?? 0;
      if (distanceM <= 0) continue;
      runs.push({
        id: s.metadata?.id ?? `${s.startTime}-${origin}`,
        platform: 'healthconnect',
        sourceId: origin ?? 'unknown',
        sourceName: sourceNameFor(origin ?? '', '알 수 없음'),
        start: new Date(s.startTime).toISOString(),
        end: new Date(s.endTime).toISOString(),
        distanceM,
        durationS: (Date.parse(s.endTime) - Date.parse(s.startTime)) / 1000,
        indoor: s.exerciseType === ExerciseType.RUNNING_TREADMILL,
        elevationGainM: elev?.ELEVATION_GAINED_TOTAL?.inMeters,
      });
    }
    return runs;
  },

  async fetchWeightKg() {
    await ensureInit();
    const { records } = await readRecords('Weight', {
      timeRangeFilter: {
        operator: 'after',
        startTime: new Date(Date.now() - 365 * 86_400_000).toISOString(),
      },
      ascendingOrder: false,
      pageSize: 1,
    });
    return records[0]?.weight.inKilograms;
  },
};
