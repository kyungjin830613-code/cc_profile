# 우리집 교체 달력 (`gyoche-dallyeok`)

"정수기 필터 언제 갈았더라?" — 생활 소모품의 교체 주기와 마지막 교체일을 기록해, 오늘 바꿀 것·곧 바꿀 것·여유 있는 것을 보여 주는 토스 미니앱(비게임, TDS). 콘솔 입력값·정책 위험은 [docs/LAUNCH.md](docs/LAUNCH.md), 벤치마킹은 [docs/BENCHMARK.md](docs/BENCHMARK.md).

## 핵심
- **첫 안내 2단계**: 자주 잊는 13개 중 골라 담기 → 품목마다 '오늘·1주 전·1달 전·3달 전·6달 전'. 건너뛸 수 있음.
- **홈**: 오늘 교체 / 곧(7일 이내) / 여유 묶음, 사용 고리·D-day 칩, '교체했어요' 한 번 → 기록·다음 날짜, 되돌리기 토스트. 장소(주방·욕실·거실·침실·기타) 거르기.
- **항목 자세히**: 주기(일·주·개월) 바꾸기·보통 주기로 되돌리기, 마지막 교체일 고치기, '다른 날 바꿨어요', 교체 기록 최근 10개·평균 간격, 이름·장소·메모(글만), 지우기(되돌리기).
- **항목 추가**: 목록 20개(장소별) 또는 직접 만들기(그림 21개, 코드로 그린 SVG).
- **이번 달 달력**: 예정(주황)·지남(빨강)·바꾼 날(초록) 점, 날짜 누르면 그날 목록, 지난 달·다음 달.
- **가족에게 보내기**: "이번 주 교체할 것" 글(이름·날짜만) + 앱 링크.
- 주기는 늘 "보통 권장 주기 · 제품 설명서 기준으로 바꾸세요" 표시. 서버·로그인·광고·결제·푸시·외부 링크 없음.

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (연말정산 12월 체크와 같은 설정, 빌드 대상 iOS 15) |
| `app/src/lib/dates.ts` | KST 날짜, 말일 보정 달 더하기, 달력 한 장 |
| `app/src/lib/schedule.ts` | 다음 교체일·남은 날·사용률·정렬·묶음·교체 기록·이번 달/주·공유 글 |
| `app/src/lib/catalog.ts` | 품목 목록·장소·그림 키 |
| `app/src/lib/store.ts` | 버전 있는 저장·복원·v1 옮기기·백업 |
| `app/src/lib/text.ts` | 조사(을/를 등) |
| `app/src/lib/app.test.ts` | vitest 61개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%, 자정 넘김, 깨진 저장값) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` · `screens/` · `release/` | 로고·스토어 5장 / QA 스크린샷(`screens/dist/`는 실제 TDS 빌드) / `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 61개
npm run test:tz        # LA·서울·키리티마티 시간대
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build:toss     # .ait (나온 파일을 ../release/로 옮김). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-06)
미리보기 빌드 문제 0건·콘솔 오류 0, 실제 TDS 빌드 흐름 모두 통과·콘솔 오류 0(대비 측정 오탐 5건).

### QA·자체 검토에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 고리 안 아이콘이 오른쪽 아래로 밀림(고리 SVG 규칙이 아이콘 SVG에도 걸림) | `.use-ring > svg`로 좁힘 |
| 날짜 입력이 미리보기에서 '06/04/2026'(영어식)으로 보임 | 한국어 글('2026년 6월 4일(목)') 위에 투명 날짜 입력을 겹친 DateField |
| 메모가 여러 줄인데 한 줄 입력칸이라 줄바꿈이 사라짐 | 메모를 한 줄로 정리(줄바꿈 → ' · ') |
| 달력에서 오늘이 교체일인 항목도 '지났어요' | 오늘이면 '오늘' |
| 아래 고정 버튼이 내용(주기 버튼)을 가림 | 바닥 여백 160px, 토스트도 버튼 위로 |
| 교체 뒤 '되돌리기'가 그사이 바꾼 주기·메모까지 되돌림 | 그 항목의 기록·마지막 교체일만 되돌림, 지우기는 그 자리에 다시 넣기 |
| 휴대폰 뒤로 가기로 나가면 고친 이름이 저장 안 됨(blur 때만 저장) | 칠 때마다 저장(비어 있을 땐 이전 이름 유지) |
| 저장 한도(60개)를 넘게 추가하면 다음 실행 때 잘림 | 추가 전에 막고 안내 |
| '칫솔을/수세미를' 조사 | `josa()` + 테스트 |
| 320px 달력 목록에서 이름이 두 줄로 쪼개짐 | 날짜 칸·아이콘 줄임 |

## 남은 일
- 정책 사전 검사(LAUNCH.md 4장) → APPROVED일 때만 등록.
- 실기기: 날짜 선택창, 토스 공유창, 햅틱, 다크모드.
