# 장독대 도깨비불 (`jangdok-dokkaebi`)

밤마다 지붕에서 내려오는 검댕이를 도깨비불로 털어 내고 한옥 마당의 장독대를 지키는 **짧은 판 로그라이크 스킬 디펜스**(토스 미니앱 게임 4호). 기획·공식은 [PRD.md](PRD.md), 등급 자료는 [docs/RATING_DESCRIPTION.md](docs/RATING_DESCRIPTION.md), 콘솔 입력값·점검표는 [docs/LAUNCH.md](docs/LAUNCH.md), 장르 근거는 [../game-research/TOP_GAMES_ANALYSIS.md](../game-research/TOP_GAMES_ANALYSIS.md).

**베끼지 않은 오리지널**: 장르 규칙(웨이브 → 재화 → 3개 중 1개 고르기 → 같은 것 3번이면 진화)만 빌렸다. 이름·캐릭터(도깨비불·검댕이)·힘 8가지·진화 이름·수치 공식·화면 배치·문구는 모두 새로 만들었고, 그림은 전부 코드로 그린 도형(캔버스·SVG, 밖에서 받은 그림 0개, 그림 속 글자 없음). 효과음도 Web Audio로 즉석에서 만든다(소리 파일 0개).

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + `@apps-in-toss/web-framework`(TDS Provider) — 별빛 원정대와 같은 구성 |
| `app/src/lib/waves.ts` | 웨이브 공식(수·체력·속도·간격·대장·반딧불 단지 크기) |
| `app/src/lib/skills.ts` | 힘 8가지 + 장독 닦기·불씨 키우기, 카드 3장 뽑기, 단계 올리기·진화 |
| `app/src/lib/engine.ts` | 한 판 상태와 1/60초 진행(이동·공격·피해·반딧불·웨이브·끝). 화면과 떨어진 순수 로직 |
| `app/src/lib/sim.ts` | 자동 플레이(밸런스 시험용) |
| `app/src/lib/save.ts` | 기록(최고·오늘 최고·연속 방문·소리·따라 하기), 오늘 밤의 축복 |
| `app/src/lib/tutorial.ts` | 따라 하기 4단계(해 봐야 넘어감) |
| `app/src/lib/backNav.ts` | 휴대폰 뒤로 가기(찰떡 떡집과 같은 구조 + 판 중에는 멈춤) |
| `app/src/lib/platform.ts` | 토스 어댑터: 저장·햅틱·SafeArea·뒤로 가기·앱 닫기·리더보드(꺼짐). 광고·결제 코드 없음 |
| `app/src/lib/sound.ts` | 효과음(Web Audio), 소리 켜기/끄기 |
| `app/src/render.ts`, `Field.tsx`, `TitleArt.tsx`, `Icons.tsx` | 캔버스 그림·고정 간격 진행·끌기, 첫 화면 그림, 힘 아이콘 |
| `app/src/App.tsx`, `Coach.tsx` | 화면(첫 화면·판·힘 고르기·멈춤·결과·게임 방법·종료 확인), 따라 하기 안내 |
| `app/src/fonts/` | Jua·Gowun Dodum(SIL OFL 1.1) 게임 글자만 남긴 woff2 + 라이선스 |
| `app/src/_preview/`, `app/vite.preview.config.ts` | 토스 밖 링크 미리보기용 TDS 대체품 |
| `tools/qa.mjs` | 자체 QA(흐름 + 화면 측정 + 스크린샷 `screens/`) |
| `tools/store-shots.mjs`, `tools/render-logo.mjs`, `tools/subset-fonts.py` | 콘솔 스크린샷 5장, 아이콘, 글꼴 줄이기 |
| `assets/` | `logo-1024.png`, `logo-600.png`, `store-01~05.png` |
| `release/` | `jangdok-dokkaebi-0.1.0.ait` |

## 실행
```bash
cd app
npm install
npm test            # vitest 46개(웨이브·힘·진화·피해·흐름·밸런스·기록·따라 하기·뒤로 가기)
npm run lint        # oxlint
npm run build       # tsc + vite
npm run build:toss  # .ait → release/ 로 옮김
npx vite build --config vite.preview.config.ts   # 링크 미리보기(dist-preview, 토스 밖에서 열림)
cd ..
node tools/qa.mjs           # 자체 QA + screens/ (playwright 필요)
node tools/store-shots.mjs  # assets/store-01~05.png
node tools/render-logo.mjs  # 아이콘·파비콘
```

## 스크린샷 (`screens/`, 390x844 @2x · 360x640)
| 파일 | 화면 |
|---|---|
| `00-title-first.png` | 처음 연 첫 화면("따라 하며 시작하기") |
| `01-tut-drag.png` ~ `03-tut-pick.png` | 따라 하기: 끌기 → 검댕이 털기 → 힘 고르기 |
| `04-pause.png`, `05-help.png`, `06-exit-ask.png` | 멈춤, 게임 방법(?), 종료 확인 |
| `07-evolve-card.png` | 진화 카드 |
| `08-play-wave6.png`, `10-boss.png` | 판(웨이브 6), 대장 웨이브 10 |
| `09-result.png` | 결과(새 최고 기록) |
| `11-360-play.png`, `12-360-title.png`, `13-360-big-pick.png` | 360x640, 글자 120% |
