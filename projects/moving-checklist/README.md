# 이사 체크리스트 D-day (`isa-checklist-dday`)

이사 날짜·형태를 고르면 D-30부터 이사 후 2주까지 할 일을 날짜별로 보여 주고 체크하는 토스 미니앱(비게임, TDS). 기획·확인한 사실·출처는 [PRD.md](PRD.md), 콘솔 입력값은 [docs/LAUNCH.md](docs/LAUNCH.md).

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 |
| `app/src/lib/checklist.ts` | 할 일 목록(형태별 조건·공식 안내), 오늘 할 일·전입신고 알림·진행률·공유 글 |
| `app/src/lib/dates.ts`, `store.ts` | KST 날짜, 기기 저장·복원 |
| `app/src/lib/checklist.test.ts` | vitest 40개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 링크 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·360, 밝게·어둡게, 글자 120%) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` | 로고, 스토어 스크린샷 5장 |
| `screens/` | QA 스크린샷 |
| `release/` | `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 40개
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build          # tsc + vite → dist/
npm run build:toss     # .ait (나온 파일을 ../release/로 옮김)
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs               # dist 화면 QA + 스크린샷 (playwright 필요)
node tools/shots.mjs dist-preview  # 미리보기 빌드 QA (screens/preview/)
node tools/render-logo.mjs         # 로고
```

## 자체 QA (2026-12-04)
시계를 서울 시간으로 고정(설정 2026-12-04, 사용 중 2027-02-17 = D-10, 이사 후 2027-03-02, 자정 2027-02-26 23:59:50).
390×844·360×780 × 밝게·어둡게 + 360 글자 120%, 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·44px 미만 탭을 잰다. **최종: 문제 0건, 콘솔 오류 0개**(dist·dist-preview 둘 다).

흐름: 처음 설정(날짜·반포장) → 만들기(D-85 확인) → 체크 → 새로고침 복원 / 전입신고 펼치기 / 할 일 추가(D-3) / 빼기 → 되돌리기 / 남은 일 거르기 / 휴대폰 뒤로 = 시트만 닫힘 / 이사 후 전입신고 알림 → 신고했어요 / 켜 둔 채 자정 D-1 → D-Day.

### QA에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 세그먼트·입력칸 배경이 안 보이고 바텀시트가 투명 | TDS 색 변수가 `ColorSchemeArea` 안에만 생김 → 앱을 ColorSchemeArea로 감싸고, body에 그려지는 바텀시트를 위해 같은 변수를 html에도 복사 |
| 진행률 막대가 토스 파랑 | `ProgressBar color="var(--accent)"` |
| 다크 모드 '진행률 공유' 버튼이 파랑 | 약한 버튼에 `weak-btn` 클래스로 초록 계열 지정 |
| '신고했어요' 버튼 높이 38px | size large(44px 이상) |
| 이사 당일 '오늘 할 일'에 밀린 일만 보임 | 오늘 날짜 일을 먼저, 밀린 일은 뒤에 |
| 이사 후 머리말 "새 집에서 4일째"와 알림 "이사 3일째"가 어긋남 | 둘 다 "이사한 지 3일 지났어요" |
| 360px에서 이사 정보 줄이 '·'로 시작 | 항목마다 줄바꿈 안 하는 묶음, '·'는 앞 항목에 붙임 |
| 설정 카드에서 TDS 입력칸·세그먼트와 제목 여백이 어긋남 | 카드 좌우 여백 0 + 제목 20px |
| 우편물 전송에 '법·제도' 꼬리표 | 꼬리표를 '공식 안내'로 |

## 남은 일
- 토스 콘솔: 정책 사전 검사(설명만) → 등록. 실기기에서 날짜 고르기(휴대폰 달력)·햅틱·공유창 확인.
- 사용자 휴대폰 화면 확인 후 등록(품질 기준 4번).
