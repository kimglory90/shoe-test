import type { Run } from '../domain/types';
import type { HealthSource } from './types';

/** 최근 ~5개월간 주 4회 러닝 데모 데이터 (결정적) */
function generate(since: Date): Run[] {
  const runs: Run[] = [];
  const now = Date.now();
  const sources = [
    ['com.nike.nikeplus-gps', 'Nike Run Club'],
    ['com.sec.android.app.shealth', 'Samsung Health'],
    ['com.apple.health.demo', 'Apple 건강'],
  ] as const;
  for (let d = 150; d >= 1; d--) {
    if (![1, 3, 5, 6].includes(d % 7)) continue;
    const start = new Date(now - d * 86_400_000);
    start.setHours(6, 30, 0, 0);
    if (start < since) continue;
    const long = d % 7 === 6;
    const km = long ? 16 + (d % 5) : 6 + (d % 4);
    const pace = long ? 375 : d % 7 === 3 ? 290 : 340; // s/km
    const durationS = Math.round(km * pace);
    const [sourceId, sourceName] = sources[d % 3];
    runs.push({
      id: `demo-${d}`,
      platform: 'mock',
      sourceId,
      sourceName,
      start: start.toISOString(),
      end: new Date(start.getTime() + durationS * 1000).toISOString(),
      distanceM: km * 1000,
      durationS,
      indoor: d % 13 === 0,
      elevationGainM: long ? 180 : 40,
    });
  }
  return runs;
}

export const mockSource: HealthSource = {
  platform: 'mock',
  label: '데모 데이터',
  description: '이 환경에서는 건강 데이터에 접근할 수 없어 샘플 러닝 기록을 사용합니다.',
  isAvailable: async () => true,
  requestAccess: async () => true,
  fetchRuns: async (since) => generate(since),
  fetchWeightKg: async () => undefined,
};
