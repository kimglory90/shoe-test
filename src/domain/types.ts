import type { Confidence, FoamFamily } from './foams';

/** 러닝화 카테고리 — 기본 수명(km)이 카테고리마다 다르다. */
export type ShoeCategory = 'racing' | 'daily' | 'maxCushion' | 'stability' | 'trail';

/** 미드솔을 구성하는 폼 한 층 */
export interface MidsoleLayer {
  /** 브랜드 폼 이름 (예: ZoomX, FF Blast+) */
  foamName: string;
  family: FoamFamily;
  /** 미드솔에서 차지하는 비중 (0~1, 합계 1) */
  share: number;
  /** 이 폼의 소재 분류 신뢰도 */
  confidence: Confidence;
  note?: string;
}

export type PlateType = 'carbon' | 'carbonRods' | 'nylon' | 'pebax' | 'none';

/** 신발 스펙 정보의 출처 */
export interface SpecInfo {
  source: 'db' | 'ai' | 'manual';
  /** 모델 ↔ 폼 매핑 신뢰도 */
  confidence: Confidence;
  /** AI 조회 시 근거 URL */
  sources?: string[];
  note?: string;
}

export interface Shoe {
  id: string;
  brand: string;
  model: string;
  category: ShoeCategory;
  /** 사용 시작일 (ISO). 이 날짜 이후 러닝만 자동 배정 대상 */
  startDate: string;
  /** 은퇴일 (ISO). 지정되면 이후 러닝은 배정되지 않음 */
  retiredAt?: string;
  /** 사용자가 지정한 수명(km). 없으면 카테고리 기본값 */
  lifespanKm?: number;
  /** 앱 사용 전 이미 달린 거리(km) */
  initialKm: number;
  /** 자동 배정 시 우선되는 기본 신발 */
  isDefault: boolean;
  /** 미드솔 구성. 없으면 카테고리 기본값으로 계산 */
  midsole?: MidsoleLayer[];
  plate?: PlateType;
  spec?: SpecInfo;
}

export type HealthPlatform = 'healthkit' | 'healthconnect' | 'mock';

export interface Run {
  /** 플랫폼 내 고유 ID (HealthKit UUID / Health Connect record id) */
  id: string;
  platform: HealthPlatform;
  /** 데이터를 기록한 앱 (번들 ID 또는 패키지명) */
  sourceId: string;
  /** 사람이 읽을 수 있는 출처명: Nike Run Club, Samsung Health 등 */
  sourceName: string;
  start: string;
  end: string;
  distanceM: number;
  durationS: number;
  indoor: boolean;
  elevationGainM?: number;
}

export interface Profile {
  weightKg: number;
}

/** 러닝 1회의 마모 계수 분해 — UI에서 왜 그만큼 닳았는지 설명할 때 사용 */
export interface WearFactors {
  pace: number;
  weight: number;
  recovery: number;
  elevation: number;
}

export interface RunWear {
  run: Run;
  factors: WearFactors;
  /** 실제 거리(km) */
  km: number;
  /** 계수가 반영된 유효 마모 거리(km) */
  effectiveKm: number;
}

export type WearStatus = 'good' | 'worn' | 'replaceSoon' | 'replace';

export interface ShoeDurability {
  shoe: Shoe;
  runs: RunWear[];
  actualKm: number;
  effectiveKm: number;
  /** 시간 경과에 따른 폼 노화분 (km 환산) */
  agingKm: number;
  lifespanKm: number;
  /** 0~1 남은 내구성 (권장 교체 거리 대비) */
  remaining: number;
  /** 0~1 추정 쿠션 유지율 (새 신발 = 1) */
  cushionRetention: number;
  /** 쿠션 곡선 근거: 연구 기반 비중 (0~1) */
  retentionEvidenceShare: number;
  status: WearStatus;
  /** 최근 8주 페이스 기준 교체 예상일 (ISO), 데이터 부족 시 undefined */
  projectedReplaceDate?: string;
}
