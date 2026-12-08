# 주유 연비 기록 (`juyu-yeonbi`)

주유할 때마다 날짜·주행거리·주유량(또는 금액·단가)·가득/부분만 적으면, 가득 → 가득 방식으로 내 차의 진짜 연비와 이번 달 주유비를 보여 주는 토스 미니앱(비게임, TDS). 서버·로그인·광고·결제·알림·위치·외부 링크 없음, 유가 정보도 쓰지 않는다(직접 넣은 단가만). 콘솔 입력값·정책 위험은 [docs/LAUNCH.md](docs/LAUNCH.md), 벤치마킹은 [docs/BENCHMARK.md](docs/BENCHMARK.md), 12월 출시 문서에 붙일 칸은 [docs/DEC_SECTION.md](docs/DEC_SECTION.md).

## 핵심
- **시작**: 차 이름(우리 차·출퇴근 차·주말 차 한 번 누르기) + 연료(휘발유·경유·LPG·전기) → '시작하기'. 또는 '예시 기록으로 둘러보기'.
- **주유 기록**: 날짜, 누적 주행거리 또는 지난 주유 후 거리, 주유량·금액·단가 중 둘(나머지 자동, '지난 단가 넣기'), 가득/부분, '지난 주유를 기록하지 못했어요', 메모 40자. 주행거리가 앞 기록보다 작으면 저장 전에 막는다.
- **연비**: 가득 → 가득 구간, 부분 주유는 다음 가득 때 합산. 최근 연비, 평균 연비(전체 거리 ÷ 전체 연료), 1km당 비용. 계산에서 뺀 구간은 기록마다 이유 한 줄.
- **돈**: 이번 달·지난달 주유비, 월별 막대 6달, 단가 흐름 선(최근 10번), 다음 주유까지 예상 비용(내 평균 연비 × 지난 단가, 300·500·800km).
- **차 3대**, **정비 메모**(바꾼 때 주행거리 + 주기 → 다음 교체까지 남은 km, 앱 안에서만).
- **공유·내보내기**: 이번 달/지난달 요약 글을 토스 공유창으로(밖에서는 복사), 기록을 CSV 모양 글로 복사.

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (unit-price와 같은 설정, 빌드 대상 iOS 15) |
| `app/src/lib/fuel.ts` | 기록 형식, 가득→가득 연비 계산(`analyze`), 요약·달별·단가 흐름·예상 비용, 둘 → 나머지(`solveTrio`), 입력 확인(`check`) |
| `app/src/lib/maint.ts` | 정비 메모·다음 교체 |
| `app/src/lib/store.ts` | 버전 있는 저장·복원(v0 옮기기, 깨진 값 backup 키), 차 3대 |
| `app/src/lib/share.ts` · `num.ts` · `dates.ts` · `examples.ts` | 달 요약 글·CSV, 숫자 읽기/표시, KST 날짜, 예시 기록 |
| `app/src/lib/app.test.ts` | vitest 64개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%, 연타, 깨진 저장값, 화면 금지어). 로컬 서버 포트 5183 |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` · `screens/` · `release/` | 로고·스토어 5장 / QA 스크린샷(`screens/dist/`는 실제 TDS 빌드) / `.ait` 번들 |

## 실행
```bash
cd app
npm install            # (이번에는 unit-price의 node_modules를 그대로 복사해 씀: 같은 package-lock)
npm test               # vitest 64개
npm run test:tz        # 다른 시간대(LA·서울·키리티마티)에서도
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run dev            # 5183 포트
npm run build:toss     # .ait (나온 파일을 ../release/juyu-yeonbi-0.1.0.ait로 옮긴다). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-08)
미리보기 빌드 문제 0건·콘솔 오류 0, 실제 TDS 빌드 흐름 모두 통과·콘솔 오류 0(대비 측정 오탐 7건: TDS 버튼 배경이 CSS 변수라 재지 못함, TDS 바텀시트 숨은 이름표).

### QA·자체 검토에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 같은 날 기록을 주행거리 순으로 줄 세워서, 같은 날 앞 기록보다 작은 주행거리(오타)가 '앞 기록'처럼 숨어 저장됨 | 같은 날은 넣은 순서로 줄 세움 → '앞 기록(12,000km)보다 커야 해요'로 막음 + 테스트 |
| 오래 기록을 못 해 5,000km 넘게 늘면 저장이 아예 막힘 | '지난 주유를 기록하지 못했어요'를 켜면 저장되고 그 구간만 연비에서 뺌(오류 문구에서 안내) |
| 예시 기록의 부분 주유 뒤 구간이 19.8km/L로 튀어 평균이 부풀어 보임 | 예시 주유량을 현실적으로 고침(평균 13.1km/L) |
| 글자 120%·320px에서 '14.0km/L'이 'km/'·'L'로 꺾이고, 300km 칩이 '300k / m'으로 꺾임, '휘발유' 두 줄 | 숫자·칩·연료 버튼 줄바꿈 금지, 좁은 화면 글자·여백 조금 줄임 |
| 저장·시작하기·예시를 빠르게 여러 번 누르면 겹칠 수 있음 | 저장은 한 번만 받는 잠금, 시작·예시는 차가 없을 때만 → QA 연타 검사로 확인 |
| 렌더 중 `Date.now()` 린트 경고 | 바깥 함수(`nowMs`·`nowDay`)로 빼서 누를 때만 부름 |

## 남은 일
- 정책 사전 검사(위험 낮음, LAUNCH.md 4장) → APPROVED일 때만 등록. 주차 위치 메모와 같은 날 검사하지 않기.
- 실기기: 날짜 선택창, 숫자 자판(소수점), 입력 중 숨는 '저장하기', 토스 공유창·앱 링크, 클립보드, 햅틱, 다크모드.
