# 월급 실수령액 계산기 (`wolgeup-silsuryeong`)

세전 연봉·월급, 비과세, 부양가족·자녀 수로 4대보험과 소득세를 빼고 한 달 실수령액을 계산하는 토스 미니앱. 기획·요율 출처는 [PRD.md](PRD.md), 콘솔 입력은 [docs/LAUNCH.md](docs/LAUNCH.md).

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 앱 |
| `app/src/lib/salary.ts` | 계산(4대보험·간이세액·자녀 공제·연봉별 표·막대·공유 글) |
| `app/src/lib/rates.ts` | 2026/2027 요율·상하한·미확정 안내 |
| `app/src/lib/taxTable.ts` | 근로소득 간이세액표(2026.2.27 개정) 646구간 |
| `app/src/lib/salary.test.ts` | vitest 36개 |
| `app/src/_preview/`, `app/vite.preview.config.ts` | 토스 밖 링크 미리보기용 TDS 대체품 |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(화면 측정) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` | 로고, 스토어 스크린샷 `store-01~05.png` |
| `screens/` | QA 스크린샷(390·360·다크·글자 120%) |
| `release/` | `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 36개
npm run lint           # oxlint
npm run build          # tsc + vite
npm run build:toss     # .ait (app/wolgeup-silsuryeong.ait → ../release/ 로 옮김)
npm run build:preview  # 링크 미리보기 dist-preview/
cd ..
node tools/shots.mjs        # 스크린샷 + QA (playwright 필요, 먼저 npm run build)
node tools/render-logo.mjs  # 로고
```

## 요율을 바꿀 때
`app/src/lib/rates.ts`만 고치고 `npm test`. 간이세액표가 개정되면 `taxTable.ts`를 새 별표 2로 바꾸고 테스트의 '원문 대조' 값도 새 표에서 다시 옮긴다. 갱신 일정은 LAUNCH.md 3장.
