import type { Run } from '../domain/types';

/**
 * iPhone 건강 앱 "모든 건강 데이터 내보내기" 결과(export.zip 안의 export.xml)를 읽는다.
 * 파일이 수백 MB 이상일 수 있으므로 문자열 조각(chunk)을 순서대로 받아 스트리밍으로 처리한다.
 *
 * 러닝 운동 예 (iOS 16+):
 * <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.5" durationUnit="min"
 *          sourceName="Nike Run Club" startDate="2024-01-01 07:00:00 +0900" endDate="...">
 *   <MetadataEntry key="HKIndoorWorkout" value="0"/>
 *   <MetadataEntry key="HKElevationAscended" value="4500 cm"/>
 *   <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="5.01" unit="km"/>
 * </Workout>
 * 예전 형식은 totalDistance / totalDistanceUnit 속성에 거리가 있다.
 */

const SOURCE_IDS: Record<string, string> = {
  'nike run club': 'com.nike.nikeplus-gps',
  'samsung health': 'com.sec.android.app.shealth',
};

const METERS: Record<string, number> = { m: 1, km: 1000, mi: 1609.344, ft: 0.3048, yd: 0.9144, cm: 0.01 };
const SECONDS: Record<string, number> = { s: 1, sec: 1, min: 60, hr: 3600, h: 3600 };
const KG: Record<string, number> = { kg: 1, lb: 0.45359237, g: 0.001 };

const ATTR_RE = /([\w:]+)="([^"]*)"/g;
function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(ATTR_RE)) out[m[1]] = m[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return out;
}

/** "2024-01-01 07:00:00 +0900" → ISO */
export function exportDateToIso(s: string): string {
  const m = s.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-])(\d{2})(\d{2})$/);
  if (!m) return new Date(s).toISOString();
  return new Date(`${m[1]}T${m[2]}${m[3]}${m[4]}:${m[5]}`).toISOString();
}

/** "4500 cm" 같은 값+단위 문자열 → 미터 */
function quantityToMeters(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const m = v.match(/^([\d.]+)\s*(\w+)$/);
  if (!m || METERS[m[2]] === undefined) return undefined;
  return Number(m[1]) * METERS[m[2]];
}

export function parseWorkout(xml: string): Run | null {
  const openEnd = xml.indexOf('>');
  const a = attrs(xml.slice(0, openEnd));
  if (a.workoutActivityType !== 'HKWorkoutActivityTypeRunning') return null;

  let distanceM = 0;
  if (a.totalDistance) distanceM = Number(a.totalDistance) * (METERS[a.totalDistanceUnit] ?? 1000);
  const meta: Record<string, string> = {};
  for (const m of xml.matchAll(/<MetadataEntry\s[^>]*>/g)) {
    const e = attrs(m[0]);
    if (e.key) meta[e.key] = e.value;
  }
  for (const m of xml.matchAll(/<WorkoutStatistics\s[^>]*>/g)) {
    const s = attrs(m[0]);
    if (s.type === 'HKQuantityTypeIdentifierDistanceWalkingRunning' && s.sum) {
      distanceM = Math.max(distanceM, Number(s.sum) * (METERS[s.unit] ?? 1000));
    }
  }
  if (!(distanceM > 0)) return null;

  const start = exportDateToIso(a.startDate);
  const end = exportDateToIso(a.endDate);
  const durationS = a.duration
    ? Number(a.duration) * (SECONDS[a.durationUnit] ?? 60)
    : (Date.parse(end) - Date.parse(start)) / 1000;
  const sourceName = a.sourceName ?? '알 수 없음';
  const sourceId = SOURCE_IDS[sourceName.toLowerCase()] ?? `name:${sourceName}`;

  return {
    // 내보내기에는 UUID 가 없으므로 시작 시각 + 출처로 식별
    id: `ahx:${start}:${sourceName}`,
    platform: 'healthkit',
    sourceId,
    sourceName,
    start,
    end,
    distanceM,
    durationS,
    indoor: meta.HKIndoorWorkout === '1',
    elevationGainM: quantityToMeters(meta.HKElevationAscended),
  };
}

export interface ExportResult {
  runs: Run[];
  /** 가장 최근 체중 (kg) */
  weightKg?: number;
}

/** 스트리밍 파서. push() 로 텍스트 조각을 넣고 finish() 로 결과를 받는다. */
export function createExportParser() {
  let buf = '';
  const runs: Run[] = [];
  let weight: { date: string; kg: number } | undefined;

  const consume = () => {
    let pos = 0;
    for (;;) {
      const w = buf.indexOf('<Workout ', pos);
      const r = buf.indexOf('<Record type="HKQuantityTypeIdentifierBodyMass"', pos);
      const next = w === -1 ? r : r === -1 ? w : Math.min(w, r);
      if (next === -1) {
        // 다음 태그 시작이 잘렸을 수 있으므로 꼬리 일부만 남긴다
        pos = Math.max(pos, buf.length - 64);
        break;
      }
      const tagEnd = buf.indexOf('>', next);
      if (tagEnd === -1) {
        pos = next;
        break;
      }
      if (next === w) {
        const selfClosing = buf[tagEnd - 1] === '/';
        const end = selfClosing ? tagEnd + 1 : buf.indexOf('</Workout>', tagEnd);
        if (end === -1) {
          pos = next;
          break;
        }
        const run = parseWorkout(buf.slice(next, selfClosing ? end : end + 10));
        if (run) runs.push(run);
        pos = selfClosing ? end : end + 10;
      } else {
        const a = attrs(buf.slice(next, tagEnd));
        const kg = Number(a.value) * (KG[a.unit] ?? 1);
        if (kg > 0 && (!weight || a.startDate > weight.date)) weight = { date: a.startDate, kg };
        pos = tagEnd + 1;
      }
    }
    buf = buf.slice(pos);
  };

  return {
    push(chunk: string) {
      buf += chunk;
      consume();
    },
    finish(): ExportResult {
      consume();
      return { runs, weightKg: weight ? Math.round(weight.kg * 10) / 10 : undefined };
    },
  };
}
