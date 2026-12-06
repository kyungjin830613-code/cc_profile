# 우리집 집안일 당번표 (`jibanil-dangbeon`)

가족·신혼부부·룸메이트가 집안일을 공평하게 돌아가며 나누는 토스 미니앱(비게임, TDS). 틀 하나를 누르면 이번 주 당번표가 바로 나오고, 오늘 할 일 체크·주간 표·무게 나눔 막대·단톡방 공유 글을 제공한다. 서버·로그인·광고·결제·알림·외부 링크 없음. 콘솔 입력값·정책 위험은 [docs/LAUNCH.md](docs/LAUNCH.md), 벤치마킹은 [docs/BENCHMARK.md](docs/BENCHMARK.md).

## 핵심
- **1탭 시작**: 둘이 살아요(2명·7가지) / 4인 가족(4명·9가지) / 룸메이트 3명(3명·6가지), 또는 직접 만들기. 이름·얼굴(동물 8종)·색(색약 안전 6색)·못 하는 요일은 나중에 고친다. 식구 2~6명, 집안일 20가지까지.
- **주기**: 매일 · 주 n회(고르게 펼침) · 요일 지정 · 격주(기준 주) · 매월 n일(없으면 말일).
- **무게**: 가벼움 1 · 보통 2 · 힘듦 3. 공평하게 나누는 기준일 뿐 점수·보상이 아니다.
- **자동 당번**: 무거운 일부터 → 이번 주 무게 합이 적은 사람 → 그날 일이 적은 사람 → 같은 일을 덜 한 사람(이번 주·지난주) → 씨앗 순번. 못 하는 요일 제외, 결정적(같은 씨앗 = 같은 표).
- **오늘**: 사람별 할 일 '했어요'(불꽃 움직임·햅틱), 내 몫 끝·모두 끝 축하, 되돌리기.
- **주간 표**: 요일×식구 표, 칸을 눌러 사람 바꾸기·했어요 표시, 남은 날 다시 나누기, 무게 나눔 막대(고르게/조금 차이/한쪽으로 몰림), 다음 주 미리 보기.
- **공유**: "이번 주 집안일 당번표 (12월 7일 ~ 13일)" 요일별·사람별 글을 토스 공유창으로(토스 밖은 복사).

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (yearend-check와 같은 설정, 빌드 대상 iOS 15) |
| `app/src/lib/dates.ts` | KST 날짜, 주(월~일), 달 길이 |
| `app/src/lib/model.ts` · `schedule.ts` | 식구·집안일 모양, 주기별 이번 주 날짜 |
| `app/src/lib/rotation.ts` | 공평 나누기·고친 뒤 맞추기·다시 나누기·바꾸기·무게 합·고른 정도 |
| `app/src/lib/store.ts` | 버전 있는 저장·복원(v0 옮기기, 깨진 값 backup 키), 주 표 만들기·정리 |
| `app/src/lib/templates.ts` · `share.ts` | 시작 틀 3개, 단톡방 글 |
| `app/src/lib/app.test.ts` | vitest 83개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%, 일요일 자정, 깨진 저장값) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` · `screens/` · `release/` | 로고·스토어 5장 / QA 스크린샷(`screens/dist/`는 실제 TDS 빌드) / `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 83개
npm run test:tz        # 다른 시간대(LA·서울·키리티마티)에서도
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build:toss     # .ait (나온 파일을 ../release/jibanil-dangbeon-0.1.0.ait로 옮긴다). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-07)
미리보기 빌드 문제 0건·콘솔 오류 0, 실제 TDS 빌드 흐름 모두 통과·콘솔 오류 0(대비 측정 오탐 5건: TDS 바텀시트 숨은 이름표·CSS 변수 배경 버튼).

### QA·자체 검토에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 주중에 식구를 더하면 새 식구 몫이 0(새로 생긴 칸만 나눔) | 식구·쉬는 요일·무게·주기가 바뀌면 오늘부터 남은 칸(한 칸·손으로 바꾼 칸 빼고)을 같은 씨앗으로 다시 고르게(`rebalance`) + 테스트 |
| 실제 TDS 세그먼트가 좌우 24px 안쪽 여백으로 줄 전체를 못 채움 | `.seg` 래퍼로 여백 제거 |
| 주기 고르기 5칸 세그먼트가 320px에서 글자가 세로로 꺾임 | 줄바꿈되는 버튼 묶음(radiogroup)으로 바꿈 |
| 토스트 등장 움직임이 가운데 정렬(translateX)을 덮어 글자 120%에서 화면 밖 | 등장 키프레임에 translate(-50%) 포함 |
| 제안 칩 높이 40px(44px 미만) | 44px |
| '다음 주'를 보는 중에 주가 바뀌거나 자정 뒤 '되돌리기'면 표가 없어 빈 화면 | 항상 이번 주·다음 주 표를 만들어 둠(불러올 때·자정·되돌리기·고친 뒤) |
| 무게 안내 '차이 0 안쪽이면' 어색한 문장 | '가장 많은 사람과 적은 사람 차이가 2 이하면 고른 편' |
| '보내기'가 금지어 검사 '내기'에 걸림 | 검사식을 '보내기' 제외로 |
| 효과(effect) 안에서 setState(린트 경고) | 불러올 때·자정·버튼 누를 때 표 만들기 |

## 남은 일
- 정책 사전 검사(위험 낮음, LAUNCH.md 4장) → APPROVED일 때만 등록.
- 실기기: 토스 공유창·앱 링크, 햅틱, 한글 조합 중 이름 8자 자르기, 바텀시트 안 스크롤.
- 가족끼리 같은 표를 함께 고치는 동기화는 없다(서버 없음). 한 사람이 관리하고 단톡방 글로 나눈다.
