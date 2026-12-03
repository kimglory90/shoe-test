import { FAMILY_PARAMS } from './foams';
import type {
  MidsoleLayer,
  Profile,
  Run,
  RunWear,
  Shoe,
  ShoeCategory,
  ShoeDurability,
  WearFactors,
  WearStatus,
} from './types';

/**
 * 카테고리별 기본 수명(km).
 * 업계에서 통상 말하는 500~800km 범위를 기준으로, 경량 레이싱화는 짧게,
 * 맥스 쿠션/안정화는 길게 잡았다. 사용자가 신발별로 덮어쓸 수 있다.
 */
export const DEFAULT_LIFESPAN_KM: Record<ShoeCategory, number> = {
  racing: 400,
  daily: 650,
  maxCushion: 700,
  stability: 700,
  trail: 600,
};

export const CATEGORY_LABEL: Record<ShoeCategory, string> = {
  racing: '레이싱/카본',
  daily: '데일리 트레이너',
  maxCushion: '맥스 쿠션',
  stability: '안정화',
  trail: '트레일',
};

const REFERENCE_PACE_S_PER_KM = 360; // 6:00/km
const REFERENCE_WEIGHT_KG = 70;
/** 사용하지 않아도 폼은 산화/경화된다: 연간 수명의 8%를 노화로 간주 */
const AGING_FRACTION_PER_YEAR = 0.08;
const DAY_MS = 86_400_000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * 카테고리 보정: 같은 폼이라도 레이싱화는 미드솔이 얇고 아웃솔 고무가 적어 수명이 짧다.
 * (데일리 = 1.0)
 */
export const CATEGORY_LIFESPAN_FACTOR: Record<ShoeCategory, number> = {
  racing: 0.75,
  daily: 1,
  maxCushion: 1.05,
  stability: 1,
  trail: 0.95,
};

const weighted = (midsole: MidsoleLayer[], pick: (l: MidsoleLayer) => number) => {
  const total = midsole.reduce((s, l) => s + l.share, 0) || 1;
  return midsole.reduce((s, l) => s + pick(l) * l.share, 0) / total;
};

/** 권장 교체 거리: 사용자 지정 > 미드솔 폼 계열 기반 > 카테고리 기본값 */
export function lifespanOf(shoe: Shoe): number {
  if (shoe.lifespanKm) return shoe.lifespanKm;
  if (shoe.midsole?.length) {
    const base = weighted(shoe.midsole, (l) => FAMILY_PARAMS[l.family].lifespanKm);
    return Math.round((base * CATEGORY_LIFESPAN_FACTOR[shoe.category]) / 10) * 10;
  }
  return DEFAULT_LIFESPAN_KM[shoe.category];
}

/**
 * 추정 쿠션 유지율. 폼 층마다 R(d) = floor + (1 - floor)·e^(-d/decay) 를 비중으로 가중평균.
 * 초반에 크게 떨어지고 일정 수준에서 수렴하는 곡선 (Cook 외 1985 의 EVA 측정 경향).
 * 미드솔 정보가 없으면 EVA 곡선을 쓴다.
 */
export function cushionRetention(effectiveKm: number, midsole?: MidsoleLayer[]): number {
  const layers: MidsoleLayer[] = midsole?.length
    ? midsole
    : [{ foamName: 'EVA', family: 'EVA', share: 1, confidence: 'estimated' }];
  return weighted(layers, (l) => {
    const p = FAMILY_PARAMS[l.family];
    return p.retentionFloor + (1 - p.retentionFloor) * Math.exp(-effectiveKm / p.decayKm);
  });
}

/** 빠를수록 착지 충격이 커져 미드솔 압축이 커진다. 6:00/km = 1.0 */
export function paceFactor(run: Run): number {
  const km = run.distanceM / 1000;
  if (km <= 0 || run.durationS <= 0) return 1;
  const pace = run.durationS / km;
  return clamp(1 + ((REFERENCE_PACE_S_PER_KM - pace) / REFERENCE_PACE_S_PER_KM) * 0.45, 0.9, 1.25);
}

/** 체중에 비례해 하중 증가 (70kg = 1.0) */
export function weightFactor(profile: Profile): number {
  return clamp(profile.weightKg / REFERENCE_WEIGHT_KG, 0.8, 1.4);
}

/** 미드솔 폼은 회복에 24~48시간이 필요하다. 연속 사용 시 가중 */
export function recoveryFactor(hoursSincePrevRun: number | undefined): number {
  if (hoursSincePrevRun === undefined) return 1;
  if (hoursSincePrevRun < 24) return 1.1;
  if (hoursSincePrevRun < 48) return 1.03;
  return 1;
}

/** 고저차가 큰 코스(특히 내리막)는 충격이 커진다. km당 상승고도 기준, 최대 +15% */
export function elevationFactor(run: Run): number {
  const km = run.distanceM / 1000;
  if (!run.elevationGainM || km <= 0) return 1;
  return 1 + clamp(run.elevationGainM / km / 100, 0, 0.15);
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** 한 신발에 배정된 러닝들의 마모를 계산 (시간순 정렬 가정 안 함) */
export function computeRunWear(shoe: Shoe, runs: Run[], profile: Profile): RunWear[] {
  const sorted = [...runs].sort((a, b) => a.start.localeCompare(b.start));
  const wf = weightFactor(profile);
  let prevEnd: number | undefined;
  return sorted.map((run) => {
    const start = Date.parse(run.start);
    const hours = prevEnd === undefined ? undefined : (start - prevEnd) / 3_600_000;
    prevEnd = Date.parse(run.end);
    const factors: WearFactors = {
      pace: round2(paceFactor(run)),
      weight: round2(wf),
      recovery: recoveryFactor(hours),
      elevation: round2(elevationFactor(run)),
    };
    const km = run.distanceM / 1000;
    const multiplier =
      factors.pace * factors.weight * factors.recovery * factors.elevation;
    return { run, factors, km, effectiveKm: km * multiplier };
  });
}

export function statusOf(remaining: number): WearStatus {
  if (remaining <= 0) return 'replace';
  if (remaining < 0.2) return 'replaceSoon';
  if (remaining < 0.5) return 'worn';
  return 'good';
}

export function computeDurability(
  shoe: Shoe,
  runs: Run[],
  profile: Profile,
  now: Date = new Date(),
): ShoeDurability {
  const runWear = computeRunWear(shoe, runs, profile);
  const lifespanKm = lifespanOf(shoe);
  const actualKm = shoe.initialKm + runWear.reduce((s, r) => s + r.km, 0);
  // 앱 이전 사용분은 계수 정보가 없으므로 체중 계수만 적용
  const effectiveKm =
    shoe.initialKm * weightFactor(profile) + runWear.reduce((s, r) => s + r.effectiveKm, 0);

  const endOfUse = shoe.retiredAt ? Date.parse(shoe.retiredAt) : now.getTime();
  const ageYears = Math.max(0, endOfUse - Date.parse(shoe.startDate)) / (365 * DAY_MS);
  const agingKm = lifespanKm * AGING_FRACTION_PER_YEAR * ageYears;

  const used = effectiveKm + agingKm;
  const remaining = clamp(1 - used / lifespanKm, 0, 1);

  // 최근 8주 유효 마모 속도로 교체 시점 예측
  let projectedReplaceDate: string | undefined;
  const windowStart = now.getTime() - 56 * DAY_MS;
  const recentKm = runWear
    .filter((r) => Date.parse(r.run.start) >= windowStart)
    .reduce((s, r) => s + r.effectiveKm, 0);
  const perDay = recentKm / 56 + (lifespanKm * AGING_FRACTION_PER_YEAR) / 365;
  if (!shoe.retiredAt && remaining > 0 && recentKm > 0) {
    const daysLeft = (lifespanKm - used) / perDay;
    projectedReplaceDate = new Date(now.getTime() + daysLeft * DAY_MS).toISOString();
  }

  const layers = shoe.midsole ?? [];
  const retentionEvidenceShare = layers.length
    ? weighted(layers, (l) => (FAMILY_PARAMS[l.family].evidence === 'study' ? 1 : 0))
    : 0;

  return {
    shoe,
    runs: runWear,
    actualKm,
    effectiveKm,
    agingKm,
    lifespanKm,
    remaining,
    cushionRetention: cushionRetention(used, shoe.midsole),
    retentionEvidenceShare,
    status: statusOf(remaining),
    projectedReplaceDate,
  };
}
