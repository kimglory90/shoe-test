import { BRAND_ALIASES, SHOE_DB, type DbEntry } from '../data/shoeDb';
import { FOAMS, minConfidence } from './foams';
import type { MidsoleLayer, PlateType, ShoeCategory, SpecInfo } from './types';

export interface ShoeSpecResult {
  brand: string;
  model: string;
  category: ShoeCategory;
  midsole: MidsoleLayer[];
  plate?: PlateType;
  spec: SpecInfo;
}

/** 검색 비교용 정규화: 소문자, 공백/하이픈/점 제거 */
export const normalize = (s: string) => s.toLowerCase().replace(/[\s\-_.·]/g, '');

/** 사용자들이 흔히 생략하는 라인 접두어 */
const OPTIONAL_PREFIXES = ['adizero ', 'gel-', 'fresh foam x ', 'fuelcell ', 'wave '];
/** 버전 뒤에 붙는 무시 가능한 접미어 */
const IGNORABLE_SUFFIX = /^(pb|gtx|goretex|wide|2e|4e|mens?|womens?|남성|여성|와이드)*$/;

function lineKeys(entry: DbEntry): string[] {
  const keys = new Set<string>([entry.line, ...(entry.aliases ?? [])]);
  const lower = entry.line.toLowerCase();
  for (const p of OPTIONAL_PREFIXES) if (lower.startsWith(p)) keys.add(entry.line.slice(p.length));
  return [...keys].map(normalize);
}

function stripBrand(q: string): { rest: string; brand?: string } {
  const candidates = Object.entries(BRAND_ALIASES).flatMap(([brand, aliases]) =>
    [brand, ...aliases].map((a) => ({ brand, key: normalize(a) })),
  );
  // 긴 별칭부터 ("onrunning" 이 "on" 보다 먼저)
  candidates.sort((a, b) => b.key.length - a.key.length);
  for (const { brand, key } of candidates) {
    if (q.startsWith(key)) {
      const rest = q.slice(key.length);
      // "on" 처럼 짧은 브랜드명이 모델명 일부("onyx")를 삼키지 않도록, 남은 게 있어야 함
      if (rest.length > 0) return { rest, brand };
    }
  }
  return { rest: q };
}

/** "41", "v14", "14", "v5" 같은 버전 + 무시 가능한 접미어를 파싱 */
function parseVersion(rest: string): number | null | undefined {
  if (rest === '' || IGNORABLE_SUFFIX.test(rest)) return null; // 버전 없음
  const m = rest.match(/^v?(\d{1,3})(.*)$/);
  if (!m || !IGNORABLE_SUFFIX.test(m[2])) return undefined; // 매칭 실패
  return Number(m[1]);
}

export function toSpecResult(entry: DbEntry, version: number | null): ShoeSpecResult {
  const midsole: MidsoleLayer[] = entry.midsole.map(([id, share]) => {
    const foam = FOAMS[id];
    return { foamName: foam.name, family: foam.family, share, confidence: foam.confidence, note: foam.note };
  });
  return {
    brand: entry.brand,
    model: version != null ? `${entry.line} ${version}` : entry.line,
    category: entry.category,
    midsole,
    plate: entry.plate,
    spec: {
      source: 'db',
      confidence: minConfidence(entry.conf, ...midsole.map((m) => m.confidence)),
    },
  };
}

/**
 * 데이터베이스에서 모델을 찾는다. "나이키 페가수스 41", "pegasus41", "Gel-Nimbus 27",
 * "1080v14" 같은 입력을 처리한다. 가장 길게 일치한 라인명을 우선한다.
 * 버전이 DB 범위 밖이면 결과에서 제외된다 (→ AI 조회 대상).
 */
export function findInDb(query: string): ShoeSpecResult[] {
  const { rest: q, brand } = stripBrand(normalize(query));
  if (q.length < 2) return [];

  let best: { len: number; results: ShoeSpecResult[] } = { len: 0, results: [] };
  for (const entry of SHOE_DB) {
    if (brand && entry.brand !== brand) continue;
    for (const key of lineKeys(entry)) {
      if (!q.startsWith(key) || key.length < best.len) continue;
      const version = parseVersion(q.slice(key.length));
      if (version === undefined) continue;
      const versioned = entry.from !== undefined;
      if (versioned && (version === null || version < entry.from! || version > entry.to!)) continue;
      if (!versioned && version !== null) continue;
      const result = toSpecResult(entry, version);
      if (key.length > best.len) best = { len: key.length, results: [result] };
      else if (!best.results.some((r) => r.brand === result.brand && r.model === result.model))
        best.results.push(result);
    }
  }
  return best.results;
}

/** 입력 중 자동완성: 라인명 부분 일치 후보 (버전 무관, 최대 n개) */
export function suggestLines(query: string, n = 8): { brand: string; line: string; versions?: string }[] {
  const { rest: q, brand } = stripBrand(normalize(query));
  if (q.length < 2) return [];
  const seen = new Map<string, { brand: string; line: string; rank: number; min?: number; max?: number }>();
  for (const entry of SHOE_DB) {
    if (brand && entry.brand !== brand) continue;
    const keys = lineKeys(entry);
    // 0: 접두 일치, 1: 입력이 라인명+버전, 2: 부분 일치
    const rank = keys.some((k) => k.startsWith(q))
      ? 0
      : keys.some((k) => q.startsWith(k))
        ? 1
        : keys.some((k) => k.includes(q))
          ? 2
          : -1;
    if (rank < 0) continue;
    const id = `${entry.brand}|${entry.line}`;
    const cur = seen.get(id) ?? { brand: entry.brand, line: entry.line, rank };
    cur.rank = Math.min(cur.rank, rank);
    if (entry.from !== undefined) {
      cur.min = Math.min(cur.min ?? entry.from, entry.from);
      cur.max = Math.max(cur.max ?? entry.to!, entry.to!);
    }
    seen.set(id, cur);
  }
  return [...seen.values()]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, n)
    .map((s) => ({
    brand: s.brand,
    line: s.line,
    versions: s.min !== undefined ? (s.min === s.max ? `${s.min}` : `${s.min}–${s.max}`) : undefined,
  }));
}
