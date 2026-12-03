import type { Run } from './types';

/** 같은 러닝이 여러 앱에 동시에 기록되는 경우가 흔하다
 *  (예: Apple Watch 운동 앱 + Nike Run Club 이 둘 다 HealthKit 에 기록,
 *   Samsung Health 와 Garmin 이 둘 다 Health Connect 에 기록).
 *  시간이 50% 이상 겹치는 러닝은 하나로 합친다. */
const PRIORITY: Record<string, number> = {
  'com.nike.nikeplus-gps': 3, // Nike Run Club (iOS)
  'com.nike.plusgps': 3, // Nike Run Club (Android)
  'com.sec.android.app.shealth': 2, // Samsung Health
  'com.apple.health': 1,
};

function overlapRatio(a: Run, b: Run): number {
  const s = Math.max(Date.parse(a.start), Date.parse(b.start));
  const e = Math.min(Date.parse(a.end), Date.parse(b.end));
  const overlap = Math.max(0, e - s);
  const shorter = Math.min(
    Date.parse(a.end) - Date.parse(a.start),
    Date.parse(b.end) - Date.parse(b.start),
  );
  return shorter > 0 ? overlap / shorter : 0;
}

function score(r: Run): number {
  // 소스 우선순위 → 거리 데이터 유무 순으로 비교. 거리는 tie-breaker.
  const prio = PRIORITY[r.sourceId] ?? (r.sourceId.startsWith('com.apple.health') ? 1 : 0);
  return prio * 1e9 + r.distanceM;
}

export function dedupeRuns(runs: Run[]): Run[] {
  const sorted = [...runs].sort((a, b) => a.start.localeCompare(b.start));
  const kept: Run[] = [];
  for (const run of sorted) {
    const dupIdx = kept.findIndex((k) => overlapRatio(k, run) >= 0.5);
    if (dupIdx === -1) kept.push(run);
    else if (score(run) > score(kept[dupIdx])) kept[dupIdx] = run;
  }
  return kept;
}

const SOURCE_NAMES: Record<string, string> = {
  'com.nike.nikeplus-gps': 'Nike Run Club',
  'com.nike.plusgps': 'Nike Run Club',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.strava': 'Strava',
};

export function sourceNameFor(sourceId: string, fallback?: string): string {
  if (SOURCE_NAMES[sourceId]) return SOURCE_NAMES[sourceId];
  if (sourceId.startsWith('com.apple.health')) return 'Apple 건강';
  return fallback || sourceId;
}
