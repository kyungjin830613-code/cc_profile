# 연말정산 12월 체크 (`yeonmal-check`)

12월 31일 전에 직장인이 스스로 확인할 일 9가지를 '왜?'와 함께 체크하고, 원천징수 비율 80·100·120%를 내 숫자로 비교하고, 카드 공제 25% 문턱을 알려 주는 토스 미니앱(비게임, TDS). 유튜브 경제 채널 머니레일 1편(연말정산)과 이어지는 앱. 콘솔 입력값·정책 위험은 [docs/LAUNCH.md](docs/LAUNCH.md), 사실 출처는 [docs/FACTS.md](docs/FACTS.md).

## 핵심
- **12월 안에 할 일 9가지**: 미리보기 · 카드 25% · 연금저축·IRP · 기부금 · 월세 서류 · 부양가족 · 영수증 · 분납 · 원천징수 비율. 체크는 해(귀속 연도)별로 기기에 저장, 1~2월엔 지난해 목록을 그대로 보여 준다. 진행 고리 + 남은 날.
- **원천징수 80·100·120% 비교**: 사용자가 넣은 결정세액과 100% 기준 세액(매달 또는 1년)으로 비율별 '1년 미리 낸 돈 / 2월 정산(환급·추가 납부) / 매달 월급 차이'. "1년 진짜 세금은 셋 다 같고 시점만 다르다". 세율 계산 없음.
- **카드 25% 문턱**: 총급여 → 문턱, 사용액을 넣으면 넘었는지·남았는지. 공제 금액은 계산하지 않음.
- **준비도 카드**(canvas 1080×1350, 금액 없음) 저장·공유.
- '가상 예시 넣기'는 머니레일 1편 숫자, 화면에 '가상 예시' 표시. 모든 화면에 "참고용 · 정확한 금액은 회사·국세청 안내 확인".

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (reading-log와 같은 설정, 빌드 대상 iOS 15) |
| `app/src/lib/checklist.ts` | 할 일 9가지(2026년 귀속 기준), 귀속 연도·남은 날·진행 문구 |
| `app/src/lib/withholding.ts`, `card.ts` | 원천징수 비교, 25% 문턱 |
| `app/src/lib/money.ts`, `dates.ts`, `store.ts` | 금액 입력·표시, KST 날짜, 버전 있는 저장·복원(모르는 값은 backup 키) |
| `app/src/lib/shareCard.ts` | 준비도 카드 |
| `app/src/lib/app.test.ts` | vitest 51개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%, 자정 넘김, 2027년 3월) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` · `screens/` · `release/` | 로고·스토어 5장 / QA 스크린샷(`screens/dist/`는 실제 TDS 빌드) / `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 51개
npm run test:tz        # 다른 시간대(LA·키리티마티)에서도
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build:toss     # .ait (나온 파일을 ../release/로 옮기고, 예전 번들은 release/old/로). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-06)
미리보기 빌드 문제 0건·콘솔 오류 0, 실제 TDS 빌드 흐름 모두 통과·콘솔 오류 0(대비 측정 오탐 6건: TDS 버튼·시트 배경이 CSS 변수).

### QA·자체 검토에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 캔버스 `roundRect`는 iOS 16부터 → iOS 15에서 카드 만들기 실패 | `arcTo`로 직접 그림 + 소스 테스트 |
| 첫 칸만 쳐도 빨간 오류가 뜸 | 두 칸을 다 채웠을 때만 오류 |
| '매달'에 1년 금액을 넣으면 막아 버리는 검사(정상 값도 막힐 수 있음) | 막지 않고 안내 문구만 |
| 카드 공유·'왜?' 안 버튼 높이 40px(44px 미만) | 큰 버튼 |
| 320px에서 세그먼트 '매달 떼는 세금으로'가 두 줄 | '매달 금액으로' |
| '세금·보험료'가 줄 첫머리에 '·'로 끊김 | '세금이나 보험료' |
| 계산 결과 숫자가 가상 예시인지 결과 쪽에서 안 보임 | 결과 문장·문턱 제목에도 '가상 예시' |
| 공유 카드 '8/9' 글자가 고리 안쪽에 닿음 | 글자 크기 줄임 |
| React 컴파일러 경고(useMemo) | 해마다 목록을 고정 배열로 캐시 |

## 남은 일
- 정책 사전 검사(위험 높음, LAUNCH.md 4장) → APPROVED일 때만 등록.
- 실기기: 사진첩 저장·공유창, 숫자 키패드에서 쉼표 입력 중 커서 위치.
- 입력칸 위 이름표의 포커스 색은 TDS 고정 파랑(앱 초록으로 못 바꿈, reading-log와 같음).
