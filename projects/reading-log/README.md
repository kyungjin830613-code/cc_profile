# 올해 독서 기록장 (`dokseo-girokjang`)

올해 몇 권 읽을지 정하고, 읽은 만큼 두 번 눌러 적는 독서 기록 토스 미니앱(비게임, TDS). 기획·경쟁 조사·겹침 점검은 [PRD.md](PRD.md), 콘솔 입력값은 [docs/LAUNCH.md](docs/LAUNCH.md).

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (moving-checklist와 같은 설정) |
| `app/src/lib/reading.ts` | 책·기록·연속 일수·목표 속도·달력 요약·공유 글 |
| `app/src/lib/dates.ts`, `store.ts` | KST 날짜, 버전 있는 기기 저장·복원(모르는 값은 backup 키에 보관) |
| `app/src/lib/shareCard.ts` | '나의 책장' 카드(canvas 1080×1350) |
| `app/src/lib/reading.test.ts` | vitest 41개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` | 로고, 스토어 스크린샷 5장 |
| `screens/` | 미리보기 빌드 QA 스크린샷(`screens/dist/qa-report.json`은 실제 TDS 빌드 결과) |
| `release/` | `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 41개
npm run test:tz        # 다른 시간대(LA·키리티마티)에서도
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build:toss     # .ait (나온 파일을 ../release/로 옮김). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-05)
기기 시간대 뉴욕 + 시계 서울 고정(첫 실행 2026-12-05, 사용 중 2027-03-15, 자정 2027-03-15 23:59:50, 1월 초 2027-01-05). 390×844·320×640 × 밝게·어둡게 + 320 글자 120%, 화면마다 콘솔 오류·가로 넘침·화면 밖·글자 잘림·44px 미만 탭·글자 대비를 잰다(달력 날짜 칸은 7칸 격자라 탭 크기 검사 제외). **미리보기 빌드 문제 0건·콘솔 오류 0**, 실제 TDS 빌드는 흐름 모두 통과·콘솔 오류 0(대비 측정 오탐만).

### QA에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 첫 책 입력칸이 카드 밖으로 넘침(320·390) | 카드·2열 칸에 `min-width: 0` |
| 연속 일수 숫자(금색)·달력 중간 칸(흰 글자) 대비 부족 | 금색 글자 `--gold-ink`, 달력 진하기 색 다시 고름 |
| 속도 문구 "29권 · 딱 맞게"가 어색 | 앞섬/맞음/뒤처짐을 예측 권 수로 판단 |
| 책장 카드 책등이 작고 선반이 비어 보임 | 책이 적으면 큰 책등 2칸, 많으면 3~4칸으로 자동 |
| TDS 입력·세그먼트 좌우 여백이 시트 여백과 겹쳐 안쪽으로 밀림 | 시트 여백 0, 내 요소에만 20px |
| 입력칸에 앱 테두리가 이중으로 그려짐 | 입력칸 포커스 테두리는 TDS에 맡김, 강조색을 버건디로 |
| 320 다크에서 '+20쪽'이 두 줄 | 줄바꿈 없음 + 작은 화면 글자 크기 |
| 다크에서 토스트가 바탕과 구분 안 됨 | 다크 토스트 색 밝게 |
| 첫 기록 토스트 "1일째 이어 읽기" | "오늘 첫 기록" |
| 달력 요약 '1시간 35분'이 두 줄 | 분으로 표시 |

## 남은 일
- 토스 콘솔: 정책 사전 검사(설명만) → 등록. 실기기에서 사진첩 저장·공유창·숫자 키패드·햅틱 확인.
- 사장님 휴대폰 화면 확인 후 등록(품질 기준 4번).
