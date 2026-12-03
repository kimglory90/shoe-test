import type { Confidence, FoamId } from '../domain/foams';
import type { ShoeCategory } from '../domain/types';

export type Plate = 'carbon' | 'carbonRods' | 'nylon' | 'pebax' | 'none';

export interface DbEntry {
  brand: string;
  /** 라인명 (버전 번호 제외) */
  line: string;
  /** 검색용 별칭 (한글 표기 등) */
  aliases?: string[];
  /** 이 미드솔 구성이 적용되는 버전 범위 (포함). 버전 없는 모델은 생략 */
  from?: number;
  to?: number;
  category: ShoeCategory;
  /** [폼, 비중] — 비중 합은 1 */
  midsole: [FoamId, number][];
  plate?: Plate;
  /** 모델 ↔ 폼 매핑 자체의 신뢰도 (폼 소재 신뢰도와 별개) */
  conf: Confidence;
}

const R: Confidence = 'reported';
const O: Confidence = 'official';
const E: Confidence = 'estimated';

type Opts = Partial<Pick<DbEntry, 'from' | 'to' | 'plate' | 'aliases'>>;
const e = (
  brand: string,
  line: string,
  category: ShoeCategory,
  midsole: DbEntry['midsole'],
  conf: Confidence,
  opts: Opts = {},
): DbEntry => ({ brand, line, category, midsole, conf, ...opts });

/** 같은 라인의 여러 버전 범위를 한 번에 정의 */
const versions = (
  brand: string,
  line: string,
  category: ShoeCategory,
  aliases: string[],
  ranges: [from: number, to: number, midsole: DbEntry['midsole'], conf: Confidence, plate?: Plate][],
): DbEntry[] =>
  ranges.map(([from, to, midsole, conf, plate]) =>
    e(brand, line, category, midsole, conf, { from, to, plate, aliases }),
  );

/**
 * 주요 러닝화 데이터베이스 (2026-12 기준, 국내 판매 주요 브랜드).
 * 범위 밖 버전이나 목록에 없는 모델은 AI 조회로 넘어간다.
 * 확실하지 않은 버전은 범위를 넓히지 않고 비워 두었다.
 */
export const SHOE_DB: DbEntry[] = [
  // ───────────── Nike ─────────────
  ...versions('Nike', 'Pegasus', 'daily', ['페가수스', '페가'], [
    [39, 40, [['react', 1]], R],
    [41, 42, [['reactx', 1]], O],
  ]),
  e('Nike', 'Pegasus Plus', 'daily', [['zoomx', 1]], R, { aliases: ['페가수스 플러스'] }),
  e('Nike', 'Pegasus Premium', 'daily', [['zoomx', 0.5], ['reactx', 0.5]], E, { aliases: ['페가수스 프리미엄'] }),
  ...versions('Nike', 'Pegasus Trail', 'trail', ['페가수스 트레일'], [
    [4, 4, [['react', 1]], R],
    [5, 5, [['reactx', 1]], R],
  ]),
  ...versions('Nike', 'Vomero', 'maxCushion', ['보메로'], [
    [17, 17, [['zoomx', 0.5], ['cushlon', 0.5]], R],
    [18, 18, [['zoomx', 0.5], ['reactx', 0.5]], O],
  ]),
  e('Nike', 'Vomero Plus', 'maxCushion', [['zoomx', 1]], R, { aliases: ['보메로 플러스'] }),
  e('Nike', 'Vomero Premium', 'maxCushion', [['zoomx', 1]], E, { aliases: ['보메로 프리미엄'] }),
  ...versions('Nike', 'Invincible', 'maxCushion', ['인빈시블', '인빈'], [[2, 3, [['zoomx', 1]], R]]),
  ...versions('Nike', 'Vaporfly', 'racing', ['베이퍼플라이', '베플'], [[2, 4, [['zoomx', 1]], R, 'carbon']]),
  e('Nike', 'Vaporfly Next%', 'racing', [['zoomx', 1]], R, { plate: 'carbon', aliases: ['베이퍼플라이 넥스트'] }),
  ...versions('Nike', 'Alphafly', 'racing', ['알파플라이', '알파'], [[2, 3, [['zoomx', 1]], R, 'carbon']]),
  ...versions('Nike', 'Streakfly', 'racing', ['스트릭플라이'], [[1, 2, [['zoomx', 1]], R]]),
  ...versions('Nike', 'Zoom Fly', 'racing', ['줌플라이', '줌 플라이'], [
    [5, 5, [['zoomx', 1]], R, 'carbon'],
    [6, 6, [['zoomx', 0.6], ['cushlon', 0.4]], E, 'carbon'],
  ]),
  ...versions('Nike', 'Structure', 'stability', ['스트럭처'], [
    [25, 25, [['react', 1]], R],
    [26, 26, [['reactx', 1]], R],
  ]),
  e('Nike', 'Structure Plus', 'stability', [['zoomx', 1]], E, { aliases: ['스트럭처 플러스'] }),
  ...versions('Nike', 'Winflo', 'daily', ['윈플로'], [[10, 11, [['cushlon', 1]], R]]),
  ...versions('Nike', 'Infinity Run', 'stability', ['인피니티 런'], [[4, 4, [['reactx', 1]], R]]),
  e('Nike', 'Ultrafly', 'trail', [['zoomx', 1]], R, { plate: 'carbon', aliases: ['울트라플라이'] }),
  ...versions('Nike', 'Zegama', 'trail', ['제가마'], [[2, 2, [['zoomx', 1]], R]]),

  // ───────────── adidas ─────────────
  ...versions('adidas', 'Adizero Adios Pro', 'racing', ['아디오스 프로', '아디오스프로'], [
    [3, 4, [['lightstrikePro', 1]], R, 'carbonRods'],
  ]),
  ...versions('adidas', 'Adizero Adios Pro Evo', 'racing', ['아디오스 프로 에보'], [
    [1, 3, [['lightstrikePro', 1]], R, 'carbonRods'],
  ]),
  ...versions('adidas', 'Adizero Boston', 'daily', ['보스턴'], [
    [12, 13, [['lightstrikePro', 0.6], ['lightstrike2', 0.4]], R, 'carbonRods'],
  ]),
  e('adidas', 'Adizero SL', 'daily', [['lightstrikePro', 0.4], ['lightstrike2', 0.6]], R, { aliases: ['아디제로 SL'] }),
  e('adidas', 'Adizero SL2', 'daily', [['lightstrikePro', 0.4], ['lightstrike2', 0.6]], R, { aliases: ['아디제로 SL2', 'SL 2'] }),
  e('adidas', 'Adizero Evo SL', 'daily', [['lightstrikePro', 1]], R, { aliases: ['에보 SL', '에보SL'] }),
  ...versions('adidas', 'Adizero Adios', 'racing', ['아디오스'], [
    [8, 9, [['lightstrike2', 0.5], ['lightstrikePro', 0.5]], E],
  ]),
  ...versions('adidas', 'Adizero Takumi Sen', 'racing', ['타쿠미 센', '타쿠미센'], [
    [9, 11, [['lightstrikePro', 0.7], ['lightstrike2', 0.3]], R, 'carbonRods'],
  ]),
  e('adidas', 'Adizero Prime X 2 Strung', 'racing', [['lightstrikePro', 1]], R, { plate: 'carbon', aliases: ['프라임 X'] }),
  ...versions('adidas', 'Supernova Rise', 'daily', ['슈퍼노바 라이즈'], [[1, 2, [['dreamstrikePlus', 1]], R]]),
  ...versions('adidas', 'Supernova Prima', 'daily', ['슈퍼노바 프리마'], [[1, 2, [['dreamstrikePlus', 1]], R]]),
  ...versions('adidas', 'Supernova Solution', 'stability', ['슈퍼노바 솔루션'], [[1, 2, [['dreamstrikePlus', 1]], E]]),
  ...versions('adidas', 'Ultraboost', 'daily', ['울트라부스트'], [
    [21, 23, [['boost', 1]], O],
    [5, 5, [['lightBoost', 1]], O],
  ]),
  e('adidas', 'Ultraboost Light', 'daily', [['lightBoost', 1]], O, { aliases: ['울트라부스트 라이트'] }),
  e('adidas', 'Ultraboost 5X', 'daily', [['lightBoost', 1]], O, { aliases: ['울트라부스트 5X'] }),
  ...versions('adidas', 'Adistar', 'maxCushion', ['아디스타'], [[2, 3, [['repetitorPlus', 1]], E]]),
  ...versions('adidas', 'Duramo SL', 'daily', ['듀라모'], [[1, 2, [['lightstrike', 1]], R]]),

  // ───────────── ASICS ─────────────
  ...versions('ASICS', 'Novablast', 'daily', ['노바블라스트', '노바'], [
    [3, 3, [['ffBlastPlus', 1]], R],
    [4, 5, [['ffBlastMax', 1]], R],
  ]),
  ...versions('ASICS', 'Gel-Nimbus', 'maxCushion', ['님버스', '젤 님버스', '젤님버스'], [
    [25, 28, [['ffBlastPlus', 1]], R],
  ]),
  ...versions('ASICS', 'Gel-Kayano', 'stability', ['카야노', '젤 카야노', '젤카야노'], [
    [30, 32, [['ffBlastPlus', 1]], R],
  ]),
  ...versions('ASICS', 'Gel-Cumulus', 'daily', ['큐뮬러스', '젤 큐뮬러스'], [[25, 27, [['ffBlastPlus', 1]], R]]),
  ...versions('ASICS', 'GT-2000', 'stability', ['GT2000', '지티2000'], [[12, 14, [['ffBlastPlus', 1]], R]]),
  ...versions('ASICS', 'Superblast', 'daily', ['슈퍼블라스트', '슈블'], [
    [1, 1, [['ffTurbo', 0.5], ['ffBlastPlus', 0.5]], R],
    [2, 2, [['ffTurboPlus', 0.5], ['ffBlastPlus', 0.5]], R],
  ]),
  e('ASICS', 'Megablast', 'daily', [['ffLeap', 1]], R, { aliases: ['메가블라스트'] }),
  e('ASICS', 'Sonicblast', 'daily', [['ffTurboPlus', 0.5], ['ffBlastMax', 0.5]], E, { aliases: ['소닉블라스트'] }),
  e('ASICS', 'Metaspeed Sky Paris', 'racing', [['ffTurboPlus', 1]], R, { plate: 'carbon', aliases: ['메타스피드 스카이 파리'] }),
  e('ASICS', 'Metaspeed Edge Paris', 'racing', [['ffTurboPlus', 1]], R, { plate: 'carbon', aliases: ['메타스피드 엣지 파리'] }),
  e('ASICS', 'Metaspeed Sky+', 'racing', [['ffTurbo', 1]], R, { plate: 'carbon', aliases: ['메타스피드 스카이 플러스'] }),
  e('ASICS', 'Metaspeed Edge+', 'racing', [['ffTurbo', 1]], R, { plate: 'carbon', aliases: ['메타스피드 엣지 플러스'] }),
  e('ASICS', 'Metaspeed Ray', 'racing', [['ffLeap', 1]], R, { plate: 'carbon', aliases: ['메타스피드 레이'] }),
  e('ASICS', 'Metaspeed Sky Tokyo', 'racing', [['ffLeap', 1]], E, { plate: 'carbon', aliases: ['메타스피드 스카이 도쿄'] }),
  e('ASICS', 'Metaspeed Edge Tokyo', 'racing', [['ffLeap', 1]], E, { plate: 'carbon', aliases: ['메타스피드 엣지 도쿄'] }),
  ...versions('ASICS', 'Magic Speed', 'racing', ['매직스피드', '매직 스피드'], [
    [3, 4, [['ffTurboPlus', 0.5], ['ffBlastPlus', 0.5]], R, 'carbon'],
  ]),
  e('ASICS', 'Glideride Max', 'maxCushion', [['ffBlastMax', 1]], R, { aliases: ['글라이드라이드 맥스'] }),
  ...versions('ASICS', 'Gel-Excite', 'daily', ['젤 익사이트'], [[10, 10, [['ampliefoamPlus', 1]], E]]),
  ...versions('ASICS', 'Gel-Trabuco', 'trail', ['트라부코'], [[12, 13, [['ffBlastPlus', 1]], R]]),
  ...versions('ASICS', 'Trabuco Max', 'trail', ['트라부코 맥스'], [[3, 4, [['ffBlastPlus', 1]], E]]),

  // ───────────── Hoka ─────────────
  ...versions('Hoka', 'Clifton', 'daily', ['클리프톤', '클리프턴'], [[9, 11, [['cmeva', 1]], R]]),
  ...versions('Hoka', 'Bondi', 'maxCushion', ['본디'], [
    [8, 8, [['cmeva', 1]], R],
    [9, 9, [['hokaScEva', 1]], R],
  ]),
  ...versions('Hoka', 'Mach', 'daily', ['마하'], [
    [5, 5, [['cmeva', 1]], E],
    [6, 6, [['hokaScEva', 1]], R],
  ]),
  e('Hoka', 'Mach X', 'daily', [['hokaPeba', 0.5], ['cmeva', 0.5]], E, { plate: 'pebax', aliases: ['마하 X', '마하X'] }),
  e('Hoka', 'Mach X 2', 'daily', [['hokaPeba', 0.5], ['hokaScEva', 0.5]], E, { plate: 'pebax', aliases: ['마하 X 2', '마하X2'] }),
  ...versions('Hoka', 'Rocket X', 'racing', ['로켓 X', '로켓X'], [[2, 2, [['hokaPeba', 1]], R, 'carbon']]),
  ...versions('Hoka', 'Cielo X1', 'racing', ['시엘로 X1'], [[2, 3, [['hokaPeba', 1]], R, 'carbon']]),
  e('Hoka', 'Skyward X', 'maxCushion', [['hokaPeba', 0.5], ['hokaScEva', 0.5]], R, { plate: 'carbon', aliases: ['스카이워드 X'] }),
  e('Hoka', 'Skyflow', 'daily', [['hokaScEva', 1]], R, { aliases: ['스카이플로우'] }),
  ...versions('Hoka', 'Arahi', 'stability', ['아라히'], [
    [7, 7, [['cmeva', 1]], R],
    [8, 8, [['hokaScEva', 1]], E],
  ]),
  ...versions('Hoka', 'Gaviota', 'stability', ['가비오타'], [[5, 5, [['cmeva', 1]], R]]),
  ...versions('Hoka', 'Rincon', 'daily', ['린콘'], [[3, 4, [['cmeva', 1]], E]]),
  ...versions('Hoka', 'Speedgoat', 'trail', ['스피드고트'], [
    [5, 5, [['cmeva', 1]], R],
    [6, 6, [['hokaScEva', 1]], E],
  ]),
  ...versions('Hoka', 'Challenger', 'trail', ['챌린저'], [[7, 7, [['cmeva', 1]], R]]),
  ...versions('Hoka', 'Tecton X', 'trail', ['텍톤 X'], [[2, 2, [['hokaPeba', 1]], R, 'carbon']]),
  e('Hoka', 'Transport', 'daily', [['cmeva', 1]], E, { aliases: ['트랜스포트'] }),

  // ───────────── Brooks ─────────────
  ...versions('Brooks', 'Ghost', 'daily', ['고스트'], [
    [15, 15, [['dnaLoftV2', 1]], O],
    [16, 18, [['dnaLoftV3', 1]], O],
  ]),
  ...versions('Brooks', 'Ghost Max', 'maxCushion', ['고스트 맥스'], [[1, 2, [['dnaLoftV2', 1]], E]]),
  ...versions('Brooks', 'Glycerin', 'maxCushion', ['글리세린'], [
    [20, 21, [['dnaLoftV3', 1]], O],
    [22, 22, [['dnaTuned', 1]], R],
  ]),
  e('Brooks', 'Glycerin Max', 'maxCushion', [['dnaTuned', 1]], O, { aliases: ['글리세린 맥스'] }),
  ...versions('Brooks', 'Adrenaline GTS', 'stability', ['아드레날린'], [
    [23, 23, [['dnaLoftV2', 1]], O],
    [24, 25, [['dnaLoftV3', 1]], O],
  ]),
  ...versions('Brooks', 'Launch', 'daily', ['런치'], [[10, 11, [['dnaFlash', 1]], E]]),
  // Hyperion Elite 4 PB 포함 ('PB' 접미사는 검색 시 무시됨)
  ...versions('Brooks', 'Hyperion Elite', 'racing', ['하이페리온 엘리트'], [[4, 5, [['dnaGold', 1]], O, 'carbon']]),
  ...versions('Brooks', 'Hyperion Max', 'daily', ['하이페리온 맥스'], [[2, 2, [['dnaFlashV2', 1]], E, 'nylon']]),
  ...versions('Brooks', 'Hyperion', 'racing', ['하이페리온'], [[2, 2, [['dnaFlashV2', 1]], R]]),
  ...versions('Brooks', 'Cascadia', 'trail', ['캐스케디아'], [[17, 18, [['dnaLoftV2', 1]], E]]),
  ...versions('Brooks', 'Caldera', 'trail', ['칼데라'], [[7, 8, [['dnaLoftV3', 1]], R]]),
  ...versions('Brooks', 'Catamount', 'trail', ['카타마운트'], [[3, 4, [['dnaFlash', 1]], E]]),
  ...versions('Brooks', 'Levitate', 'daily', ['레비테이트'], [[6, 6, [['dnaAmp', 1]], R]]),

  // ───────────── Saucony ─────────────
  ...versions('Saucony', 'Endorphin Pro', 'racing', ['엔돌핀 프로', '엔도르핀 프로'], [
    [3, 3, [['pwrrunPb', 1]], O, 'carbon'],
    [4, 4, [['pwrrunHg', 0.6], ['pwrrunPb', 0.4]], O, 'carbon'],
  ]),
  ...versions('Saucony', 'Endorphin Speed', 'daily', ['엔돌핀 스피드', '엔도르핀 스피드'], [
    [3, 5, [['pwrrunPb', 1]], O, 'nylon'],
  ]),
  ...versions('Saucony', 'Endorphin Elite', 'racing', ['엔돌핀 엘리트', '엔도르핀 엘리트'], [
    [1, 1, [['pwrrunHg', 1]], O, 'carbon'],
    [2, 2, [['incredirun', 1]], O, 'carbon'],
  ]),
  e('Saucony', 'Endorphin Edge', 'trail', [['pwrrunPb', 1]], R, { plate: 'carbon', aliases: ['엔돌핀 엣지'] }),
  ...versions('Saucony', 'Kinvara', 'daily', ['킨바라'], [[14, 16, [['pwrrun', 1]], O]]),
  ...versions('Saucony', 'Ride', 'daily', ['라이드'], [
    [16, 16, [['pwrrun', 1]], O],
    [17, 18, [['pwrrunPlus', 1]], O],
  ]),
  ...versions('Saucony', 'Triumph', 'maxCushion', ['트라이엄프'], [
    [21, 21, [['pwrrunPlus', 1]], O],
    [22, 22, [['pwrrunPb', 1]], R],
  ]),
  ...versions('Saucony', 'Guide', 'stability', ['가이드'], [[17, 18, [['pwrrun', 1]], R]]),
  ...versions('Saucony', 'Hurricane', 'stability', ['허리케인'], [[24, 25, [['pwrrunPb', 0.6], ['pwrrun', 0.4]], R]]),
  ...versions('Saucony', 'Tempus', 'stability', ['템퍼스'], [[1, 2, [['pwrrunPb', 0.6], ['pwrrun', 0.4]], R]]),
  ...versions('Saucony', 'Peregrine', 'trail', ['페레그린'], [[14, 15, [['pwrrun', 1]], R]]),
  ...versions('Saucony', 'Xodus Ultra', 'trail', ['엑소더스 울트라'], [[3, 3, [['pwrrunPb', 1]], R]]),

  // ───────────── New Balance ─────────────
  ...versions('New Balance', 'Fresh Foam X 1080', 'maxCushion', ['1080'], [[12, 14, [['freshFoamX', 1]], R]]),
  ...versions('New Balance', 'Fresh Foam X 880', 'daily', ['880'], [[13, 15, [['freshFoamX', 1]], R]]),
  ...versions('New Balance', 'Fresh Foam X More', 'maxCushion', ['모어', 'More'], [[4, 6, [['freshFoamX', 1]], R]]),
  ...versions('New Balance', 'Fresh Foam X 860', 'stability', ['860'], [[13, 14, [['freshFoamX', 1]], R]]),
  e('New Balance', 'Fresh Foam X Balos', 'maxCushion', [['freshFoamX', 1]], E, { aliases: ['발로스'] }),
  ...versions('New Balance', 'Fresh Foam X Hierro', 'trail', ['히에로'], [[8, 9, [['freshFoamX', 1]], R]]),
  ...versions('New Balance', 'FuelCell Rebel', 'daily', ['레벨', '리벨'], [
    [3, 3, [['fuelcell', 1]], R],
    [4, 4, [['fuelcellPebaEva', 1]], R],
    [5, 5, [['fuelcellPebaEva', 1]], O],
  ]),
  ...versions('New Balance', 'FuelCell SuperComp Elite', 'racing', ['SC 엘리트', 'SC Elite', '슈퍼컴프 엘리트'], [
    [4, 5, [['fuelcellPeba', 1]], R, 'carbon'],
  ]),
  ...versions('New Balance', 'FuelCell SuperComp Trainer', 'daily', ['SC 트레이너', 'SC Trainer'], [
    [2, 3, [['fuelcellPebaEva', 1]], E, 'carbon'],
  ]),
  ...versions('New Balance', 'FuelCell Propel', 'daily', ['프로펠'], [[4, 5, [['fuelcell', 1]], E]]),

  // ───────────── On ─────────────
  ...versions('On', 'Cloudmonster', 'maxCushion', ['클라우드몬스터'], [[1, 2, [['helion', 1]], R]]),
  e('On', 'Cloudmonster Hyper', 'maxCushion', [['helionHf', 1]], R, { aliases: ['클라우드몬스터 하이퍼'] }),
  e('On', 'Cloudsurfer Next', 'daily', [['helion', 1]], R, { aliases: ['클라우드서퍼 넥스트'] }),
  ...versions('On', 'Cloudsurfer', 'daily', ['클라우드서퍼'], [[2, 2, [['helion', 1]], R]]),
  ...versions('On', 'Cloudboom Echo', 'racing', ['클라우드붐 에코'], [[3, 3, [['helionHf', 1]], R, 'carbon']]),
  e('On', 'Cloudboom Strike', 'racing', [['helionHf', 1]], R, { plate: 'carbon', aliases: ['클라우드붐 스트라이크'] }),
  ...versions('On', 'Cloudflow', 'daily', ['클라우드플로우'], [[4, 4, [['helion', 1]], R]]),
  ...versions('On', 'Cloudrunner', 'stability', ['클라우드러너'], [[2, 2, [['helion', 1]], R]]),
  e('On', 'Cloudeclipse', 'maxCushion', [['helionHf', 1]], E, { aliases: ['클라우드이클립스'] }),
  ...versions('On', 'Cloudstratus', 'maxCushion', ['클라우드스트라투스'], [[3, 3, [['helion', 1]], R]]),
  ...versions('On', 'Cloudultra', 'trail', ['클라우드울트라'], [[2, 2, [['helion', 1]], R]]),

  // ───────────── Puma ─────────────
  ...versions('Puma', 'Deviate Nitro', 'daily', ['디비에이트 니트로', '디비에이트'], [
    [2, 3, [['nitroElite', 0.6], ['nitro', 0.4]], R, 'carbon'],
  ]),
  ...versions('Puma', 'Deviate Nitro Elite', 'racing', ['디비에이트 니트로 엘리트'], [
    [2, 4, [['nitroElite', 1]], R, 'carbon'],
  ]),
  ...versions('Puma', 'Fast-R Nitro Elite', 'racing', ['패스트R', '패스트 R'], [[2, 3, [['nitroElite', 1]], R, 'carbon']]),
  ...versions('Puma', 'Velocity Nitro', 'daily', ['벨로시티 니트로', '벨로시티'], [[2, 4, [['nitro', 1]], R]]),
  ...versions('Puma', 'Magnify Nitro', 'maxCushion', ['매그니파이'], [[2, 2, [['nitro', 1]], R]]),
  e('Puma', 'MagMax Nitro', 'maxCushion', [['nitro', 1]], R, { aliases: ['맥맥스', '매그맥스'] }),
  e('Puma', 'ForeverRun Nitro', 'stability', [['nitro', 1]], R, { aliases: ['포에버런'] }),
  ...versions('Puma', 'Liberate Nitro', 'racing', ['리버레이트'], [[2, 2, [['nitro', 1]], R]]),

  // ───────────── Mizuno ─────────────
  ...versions('Mizuno', 'Wave Rider', 'daily', ['웨이브 라이더', '웨이브라이더'], [
    [27, 27, [['enerzy', 1]], E],
    [28, 29, [['enerzyNxt', 1]], R],
  ]),
  ...versions('Mizuno', 'Neo Vista', 'maxCushion', ['네오 비스타', '네오비스타'], [[1, 2, [['enerzyNxt', 1]], R]]),
  e('Mizuno', 'Neo Zen', 'daily', [['enerzyNxt', 1]], R, { aliases: ['네오 젠', '네오젠'] }),
  ...versions('Mizuno', 'Wave Sky', 'maxCushion', ['웨이브 스카이'], [[8, 9, [['enerzyNxt', 1]], O]]),
  ...versions('Mizuno', 'Wave Inspire', 'stability', ['웨이브 인스파이어'], [[20, 21, [['enerzy', 1]], E]]),
  ...versions('Mizuno', 'Wave Rebellion Pro', 'racing', ['웨이브 리벨리온 프로'], [
    [2, 3, [['enerzyXpPeba', 0.6], ['enerzyLite', 0.4]], E, 'carbon'],
  ]),
  ...versions('Mizuno', 'Wave Rebellion Flash', 'daily', ['웨이브 리벨리온 플래시'], [[2, 3, [['enerzyXpPeba', 0.5], ['enerzyLite', 0.5]], E]]),
  e('Mizuno', 'Hyperwarp Elite', 'racing', [['enerzyXpPeba', 0.6], ['enerzyXpTpee', 0.4]], O, { plate: 'carbon', aliases: ['하이퍼워프 엘리트'] }),
  ...versions('Mizuno', 'Hyperwarp Pure', 'racing', ['하이퍼워프 퓨어'], [[2, 2, [['enerzyXpPeba', 1]], E, 'carbon']]),

  // ───────────── Altra ─────────────
  ...versions('Altra', 'Torin', 'daily', ['토린'], [[7, 8, [['egoMax', 1]], R]]),
  ...versions('Altra', 'Via Olympus', 'maxCushion', ['비아 올림푸스'], [[2, 2, [['egoMax', 1]], R]]),
  ...versions('Altra', 'Experience Flow', 'daily', ['익스피리언스 플로우'], [[1, 2, [['ego', 1]], E]]),
  ...versions('Altra', 'Lone Peak', 'trail', ['론피크', '론 피크'], [[8, 9, [['ego', 1]], R]]),
  ...versions('Altra', 'Paradigm', 'stability', ['패러다임'], [[7, 8, [['egoMax', 1]], R]]),
  ...versions('Altra', 'Vanish Carbon', 'racing', ['배니시 카본'], [[2, 2, [['egoPro', 1]], E, 'carbon']]),
];

/** 브랜드 한글/별칭 표기 */
export const BRAND_ALIASES: Record<string, string[]> = {
  Nike: ['나이키'],
  adidas: ['아디다스'],
  ASICS: ['아식스'],
  Hoka: ['호카', 'hoka one one'],
  Brooks: ['브룩스'],
  Saucony: ['써코니', '서코니'],
  'New Balance': ['뉴발란스', '뉴발', 'nb'],
  On: ['온', '온러닝', 'on running'],
  Puma: ['퓨마'],
  Mizuno: ['미즈노'],
  Altra: ['알트라'],
};
