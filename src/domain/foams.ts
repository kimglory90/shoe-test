/**
 * 미드솔 폼 사전.
 *
 * 브랜드 폼 이름은 마케팅 명칭이고 정확한 배합은 대부분 비공개다.
 * 그래서 폼을 "계열(family)" 단위로 분류하고, 분류 근거의 신뢰도를 함께 기록한다.
 *  - official : 제조사가 소재를 명시 (제품 페이지/기술 페이지)
 *  - reported : 리뷰·랩 테스트 매체가 보도 (RunRepeat, RoadTrailRun 등)
 *  - estimated: 공개 정보가 없어 동일 라인/유사 제품으로 추정
 *
 * 2026-12 기준으로 웹에서 확인한 내용이다. 브랜드는 같은 이름을 유지한 채
 * 배합을 바꾸기도 하므로, 버전이 바뀌면 다시 확인이 필요하다.
 */

export type FoamFamily =
  | 'EVA' // 일반 압축성형 EVA (CMEVA 등)
  | 'SC_EVA' // 초임계/질소 주입 EVA
  | 'EVA_BLEND' // EVA + TPE/OBC/고무 등 혼합
  | 'TPU' // 발포 TPU 비드 (Boost, PWRRUN+)
  | 'ATPU' // 지방족 TPU 발포체 (FF Leap 등)
  | 'PEBA' // PEBA 단일 계열
  | 'PEBA_BLEND' // PEBA + EVA 등 혼합
  | 'TPEE' // 열가소성 폴리에스터 엘라스토머 (Lightstrike Pro 등)
  | 'PU' // 폴리우레탄 (Brooks DNA AMP)
  | 'UNKNOWN';

export type Confidence = 'official' | 'reported' | 'estimated';

export interface FoamDef {
  name: string;
  brand: string;
  family: FoamFamily;
  confidence: Confidence;
  note?: string;
}

export interface FamilyParams {
  label: string;
  /** 데일리 트레이너 기준 권장 교체 거리(km) */
  lifespanKm: number;
  /** 쿠션 유지율이 수렴하는 하한 (0~1) */
  retentionFloor: number;
  /** 쿠션 손실이 진행되는 특성 거리(km). 작을수록 초반에 빨리 빠짐 */
  decayKm: number;
  /** 'study' = 연구 데이터 기반, 'estimate' = 소재 특성으로부터의 추정 */
  evidence: 'study' | 'estimate';
}

/**
 * 계열별 파라미터.
 * EVA 곡선은 Cook 외(1985, Am J Sports Med) — 약 80km에서 충격흡수 ~75%,
 * 400~800km에서 ~55~60%로 수렴 — 에 맞춘 값이다.
 * 나머지 계열은 공개된 장기 마모 측정 데이터가 거의 없어 소재 특성
 * (TPU·PU 는 영구 압축변형이 작음, 저밀도 PEBA·TPEE 는 고반발이지만 내구성 낮음)
 * 으로부터 추정한 값이며, 사용자 피드백으로 보정되어야 한다.
 */
export const FAMILY_PARAMS: Record<FoamFamily, FamilyParams> = {
  EVA: { label: 'EVA', lifespanKm: 600, retentionFloor: 0.58, decayKm: 90, evidence: 'study' },
  SC_EVA: { label: '초임계/질소 EVA', lifespanKm: 650, retentionFloor: 0.6, decayKm: 100, evidence: 'estimate' },
  EVA_BLEND: { label: 'EVA 혼합', lifespanKm: 700, retentionFloor: 0.62, decayKm: 110, evidence: 'estimate' },
  TPU: { label: 'TPU (비드)', lifespanKm: 850, retentionFloor: 0.75, decayKm: 150, evidence: 'estimate' },
  ATPU: { label: 'A-TPU', lifespanKm: 750, retentionFloor: 0.7, decayKm: 130, evidence: 'estimate' },
  PEBA: { label: 'PEBA', lifespanKm: 550, retentionFloor: 0.62, decayKm: 100, evidence: 'estimate' },
  PEBA_BLEND: { label: 'PEBA 혼합', lifespanKm: 600, retentionFloor: 0.62, decayKm: 100, evidence: 'estimate' },
  TPEE: { label: 'TPEE', lifespanKm: 550, retentionFloor: 0.62, decayKm: 100, evidence: 'estimate' },
  PU: { label: 'PU', lifespanKm: 900, retentionFloor: 0.78, decayKm: 160, evidence: 'estimate' },
  UNKNOWN: { label: '미확인', lifespanKm: 600, retentionFloor: 0.6, decayKm: 100, evidence: 'estimate' },
};

const f = (brand: string, name: string, family: FoamFamily, confidence: Confidence, note?: string): FoamDef => ({
  brand,
  name,
  family,
  confidence,
  note,
});

export const FOAMS = {
  // Nike
  zoomx: f('Nike', 'ZoomX', 'PEBA', 'reported'),
  react: f('Nike', 'React', 'EVA_BLEND', 'official', 'Nike: TPE + EVA 혼합'),
  reactx: f('Nike', 'ReactX', 'EVA_BLEND', 'estimated', 'React 후속. 배합 비공개, React 와 같은 계열로 추정'),
  cushlon: f('Nike', 'Cushlon 3.0', 'EVA', 'estimated'),
  // adidas
  lightstrikePro: f('adidas', 'Lightstrike Pro', 'TPEE', 'reported', 'adidas 비공개. 리뷰 매체들이 초임계 TPEE 로 보도'),
  lightstrike2: f('adidas', 'Lightstrike 2.0', 'EVA', 'reported'),
  lightstrike: f('adidas', 'Lightstrike', 'EVA', 'reported'),
  boost: f('adidas', 'Boost', 'TPU', 'official'),
  lightBoost: f('adidas', 'Light Boost', 'TPU', 'official'),
  dreamstrikePlus: f('adidas', 'Dreamstrike+', 'EVA_BLEND', 'estimated', '"혼합 컴파운드"로만 공개'),
  repetitorPlus: f('adidas', 'Repetitor+', 'EVA', 'estimated'),
  // ASICS
  flytefoam: f('ASICS', 'FlyteFoam', 'EVA', 'official'),
  ffBlast: f('ASICS', 'FF Blast', 'EVA', 'official'),
  ffBlastPlus: f('ASICS', 'FF Blast+', 'EVA', 'official', 'ASICS: EVA 코폴리머 기반 (일부 매체는 EVA+OBC 로 분류)'),
  ffBlastMax: f('ASICS', 'FF Blast Max', 'EVA', 'reported'),
  ffTurbo: f('ASICS', 'FF Turbo', 'PEBA_BLEND', 'reported'),
  ffTurboPlus: f('ASICS', 'FF Turbo+', 'PEBA', 'reported'),
  ffLeap: f('ASICS', 'FF Leap', 'ATPU', 'reported', '지방족 TPU (Outside, RunRepeat)'),
  ampliefoamPlus: f('ASICS', 'Ampliefoam+', 'EVA', 'estimated'),
  // Hoka
  cmeva: f('Hoka', 'CMEVA', 'EVA', 'official'),
  hokaScEva: f('Hoka', '초임계 EVA', 'SC_EVA', 'reported'),
  hokaPeba: f('Hoka', 'PEBA', 'PEBA', 'reported'),
  // Brooks
  dnaLoftV2: f('Brooks', 'DNA Loft v2', 'EVA_BLEND', 'official', 'Brooks: EVA + 고무 + 공기'),
  dnaLoftV3: f('Brooks', 'DNA Loft v3', 'EVA_BLEND', 'official', 'Brooks: EVA + 고무, 질소 주입'),
  dnaFlash: f('Brooks', 'DNA Flash', 'SC_EVA', 'estimated', '질소 주입, 기재(基材) 비공개'),
  dnaFlashV2: f('Brooks', 'DNA Flash v2', 'SC_EVA', 'estimated', '질소 주입, 기재 비공개'),
  dnaGold: f('Brooks', 'DNA Gold', 'PEBA', 'official', 'Brooks: 100% PEBA, 질소 주입'),
  dnaTuned: f('Brooks', 'DNA Tuned', 'SC_EVA', 'estimated', '질소 주입 2구역 구조, 기재 비공개'),
  biomogo: f('Brooks', 'BioMoGo DNA', 'EVA', 'official'),
  dnaAmp: f('Brooks', 'DNA AMP', 'PU', 'reported'),
  // Saucony
  pwrrun: f('Saucony', 'PWRRUN', 'EVA', 'official'),
  pwrrunPlus: f('Saucony', 'PWRRUN+', 'TPU', 'official'),
  pwrrunPb: f('Saucony', 'PWRRUN PB', 'PEBA', 'official'),
  pwrrunHg: f('Saucony', 'PWRRUN HG', 'PEBA', 'official'),
  incredirun: f('Saucony', 'IncrediRUN', 'TPEE', 'reported', 'Saucony 비공개, 매체들이 TPEE 로 보도'),
  // New Balance
  freshFoamX: f('New Balance', 'Fresh Foam X', 'EVA', 'reported'),
  fuelcell: f('New Balance', 'FuelCell', 'EVA_BLEND', 'estimated', '모델/버전마다 배합 상이'),
  fuelcellPebaEva: f('New Balance', 'FuelCell (PEBA+EVA)', 'PEBA_BLEND', 'official'),
  fuelcellPeba: f('New Balance', 'FuelCell (PEBA)', 'PEBA', 'reported'),
  // On
  helion: f('On', 'Helion', 'EVA_BLEND', 'reported', 'EVA + 올레핀 계열로 보도'),
  helionHf: f('On', 'Helion HF', 'PEBA_BLEND', 'estimated', '레이싱 라인용 고반발 폼, 소재 미공개'),
  // Puma
  nitro: f('Puma', 'Nitro', 'SC_EVA', 'reported', '질소 주입 EVA'),
  nitroElite: f('Puma', 'Nitro Elite', 'PEBA_BLEND', 'reported', '버전에 따라 PEBA+EVA 혼합 또는 A-TPU 로 변경됨'),
  // Mizuno
  enerzy: f('Mizuno', 'Enerzy', 'EVA', 'estimated'),
  enerzyNxt: f('Mizuno', 'Enerzy NXT', 'SC_EVA', 'official', 'Mizuno: EVA 기반 (초임계 공정은 리테일러 정보)'),
  enerzyXpPeba: f('Mizuno', 'Enerzy XP (PEBA)', 'PEBA', 'official'),
  enerzyXpTpee: f('Mizuno', 'Enerzy XP (TPEE)', 'TPEE', 'official'),
  enerzyLite: f('Mizuno', 'Enerzy Lite', 'EVA', 'estimated'),
  // Altra
  ego: f('Altra', 'Altra EGO', 'EVA', 'estimated'),
  egoMax: f('Altra', 'Altra EGO MAX', 'EVA_BLEND', 'estimated'),
  egoPro: f('Altra', 'Altra EGO PRO', 'UNKNOWN', 'estimated'),
} satisfies Record<string, FoamDef>;

export type FoamId = keyof typeof FOAMS;

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  official: '제조사 공개',
  reported: '매체 보도',
  estimated: '추정',
};

const CONF_RANK: Record<Confidence, number> = { official: 2, reported: 1, estimated: 0 };
export const minConfidence = (...cs: Confidence[]): Confidence =>
  cs.reduce((a, b) => (CONF_RANK[a] <= CONF_RANK[b] ? a : b), 'official');
