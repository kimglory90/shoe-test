# 러닝화 수명 (shoe-wear)

Apple 건강(HealthKit) / Android Health Connect에 기록된 러닝 기록을 읽어서 러닝화마다 남은 내구성을 추정하는 Expo(React Native) 앱입니다.

## 데이터 경로
| 앱 | iPhone | Android |
|---|---|---|
| Nike Run Club | NRC → Apple 건강 | NRC → Health Connect |
| Samsung Health | (해당 없음) | Samsung Health → Health Connect |
| Apple Watch / Strava / Garmin | → Apple 건강 | → Health Connect |

Nike Run Club과 Samsung Health는 공개 API가 없거나 제한적이라서, OS 건강 플랫폼을 통해 데이터를 받습니다. 시간이 50% 이상 겹치는 기록은 같은 러닝으로 보고 하나로 합칩니다.

## 러닝화 스펙: 내장 DB + AI 조회
1. **내장 DB** (`src/data/shoeDb.ts`, 폼 사전 `src/domain/foams.ts`): 주요 11개 브랜드, 141개 항목(버전 범위 포함)
   - 한글·영문·붙여쓰기 검색 지원: "페가수스 41", "젤님버스 27", "1080v14"
   - 같은 라인이라도 버전마다 폼이 다르면 따로 기록 (예: Bondi 8은 CMEVA, Bondi 9는 초임계 EVA)
   - 폼마다 소재 신뢰도 표시: 제조사 공개 / 매체 보도 / 추정
2. **AI 조회** (`server/`): DB에 없는 모델·버전은 Claude가 웹 검색으로 미드솔 구성을 찾고, 근거 URL과 함께 돌려줍니다. 사용자가 확인하고 고친 뒤 저장합니다.

## 내구성 모델 (`src/domain/wearModel.ts`)
- **권장 교체 거리** = 폼 계열별 기준 거리(비중 가중) × 신발 종류 보정(레이싱 ×0.75 등). 신발별로 직접 지정할 수도 있음
- **러닝 1회 마모량** = 거리 × 페이스 × 체중 × 회복 간격 × 고도 (노면은 미드솔 마모에 반영하지 않음: 아래 참고)
- **추정 쿠션 유지율** = 계열별 곡선 floor + (1−floor)·e^(−거리/decay)
  - EVA 곡선은 Cook 외(1985) 측정에 맞춘 값입니다. 나머지 계열은 공개된 장기 측정 데이터가 없어 추정값입니다.
- 폼 노화: 1년에 수명의 8%
- 교체 예상일: 최근 8주 동안의 마모 속도로 계산

### 노면을 계산에 넣지 않는 이유
- 러너는 노면이 딱딱하면 무릎을 더 굽혀 다리를 부드럽게 만들고, 그 결과 최대 충격력은 노면이 달라도 비슷하게 유지됩니다(Dixon 외 2000). 노면이 달라진 것은 충격이 가해지는 속도(부하율) 정도입니다.
- 미드솔과 노면은 직렬 스프링처럼 같은 힘을 나눠 받습니다. 그래서 미드솔이 눌리는 양은 노면의 단단함보다 그 힘의 크기로 정해집니다.
- 노면별 미드솔 열화 속도를 직접 비교한 연구는 찾지 못했습니다.
- 반면 **아웃솔(밑창 고무)** 마모는 노면에 따라 크게 다릅니다. 아스팔트와 콘크리트는 빨리 닳고 트레드밀은 적게 닳습니다. 필요하면 별도 지표로 추가할 수 있습니다.

## AI 조회 서버
```bash
cd server && npm install
ANTHROPIC_API_KEY=... npm start           # :8787, POST /lookup {"query": "Novablast 6"}
# 앱 쪽: EXPO_PUBLIC_SHOE_LOOKUP_URL=https://<배포 주소> npx expo start
```
- API 키는 서버에만 둡니다. 앱에 넣으면 누구나 꺼내 쓸 수 있습니다.
- 결과는 30일 동안 캐시합니다. 요청 제한은 IP당 시간당 20회이고, `APP_SHARED_KEY`로 간단한 접근 제한을 걸 수 있습니다.
- 모델은 Claude Opus 5.5입니다. 요청이 거절되면 서버 측 폴백(`fallbacks: "default"`)으로 다른 모델이 이어서 처리합니다.

## 테스터로 써보기 (배포 없이)
건강 데이터 연동은 Expo Go에서는 동작하지 않아 개발용 빌드가 필요합니다. EAS(Expo 클라우드 빌드)를 쓰면 Mac이나 Android Studio가 없어도 됩니다.
```bash
npx eas-cli@latest login          # Expo 계정 (무료)
npx eas-cli@latest build --profile development --platform android   # 또는 ios
# 빌드가 끝나면 나오는 링크/QR로 폰에 설치한 뒤:
npx expo start --dev-client
```
- **Android**: APK가 나오므로 링크를 열어 바로 설치하면 됩니다.
- **iPhone**: 기기에 설치하려면 Apple Developer 계정($99/년)이 필요합니다. EAS가 기기 등록 과정을 안내합니다.
- **AI 조회 테스트**: PC에서 `server/`를 실행하고, 폰에서 접근할 수 있는 주소를 `EXPO_PUBLIC_SHOE_LOOKUP_URL`로 지정합니다. 같은 Wi-Fi의 PC IP를 쓰거나, HTTPS 터널을 쓰는 것을 권장합니다.

## 실행
```bash
npm install
npm test            # 도메인 로직 테스트
npm run typecheck
npx expo start --web            # 데모 데이터로 UI 확인
npx expo run:ios / run:android  # 실제 건강 데이터 (개발 빌드 필요, Expo Go 불가)
```
