# 주차 위치 메모 (`jucha-memo`)

"주차 어디 했더라?" 차에서 내리면 버튼 한 번으로 주차 시각을 남기고, 층·구역·짧은 메모를 적어 두는 토스 미니앱(비게임, TDS). 지난 시간과 (직접 넣은 요금표로) 예상 요금, 출차 예정까지 남은 시간을 카드 하나로 보여 준다. 위치(GPS)·카메라·서버·로그인·광고·결제 없음. 콘솔 입력값·정책 위험은 [docs/LAUNCH.md](docs/LAUNCH.md).

## 핵심
- **여기 주차했어요**: 누르는 순간 시각 저장 → 장소 이름·층(B5~5, 직접 입력)·구역/기둥(예: C-12)·짧은 메모(40자)를 이어서 적는다. 주차 시각은 나중에 고칠 수 있다.
- **주차 중 카드**: 층·구역 크게, 메모, 주차 시각, 지난 시간(30초마다·앱으로 돌아오면 바로 갱신), 출차 예정까지 남은/지난 시간(알림 없음).
- **요금 미리 계산(선택)**: 무료 시간(넘으면 처음부터 / 무료 빼고), 기본 시간·요금, 추가 단위·요금(올림), 하루 최대(24시간마다). "직접 입력한 요금 기준 예상" 표시, 다음 요금까지 남은 분.
- **가족에게 보내기·글 복사**: "내 차 여기 있어요: 하늘몰 B3층 C-12 (파란 기둥 옆), 14:05 주차".
- **출차 완료** → 최근 기록(20개, 날짜별, 하나씩 지우기 + 되돌리기). 잘못 눌렀으면 '기록 없이 지우기'.
- **자주 가는 곳**(10곳): 장소·층·요금표를 저장해 두고 다음엔 한 번에 채움.

## 폴더
| 경로 | 내용 |
|---|---|
| `app/` | Vite + React 18 + TypeScript + TDS 2.5.1 (yearend-check와 같은 설정, 빌드 대상 iOS 15) |
| `app/src/lib/time.ts` | KST 시각, 지난 시간, 출차 예정(자정 넘김), 주차 시각 고치기 |
| `app/src/lib/fee.ts` | 요금표 입력 검사·예상 요금(무료 시간 두 방식, 올림, 하루 최대) |
| `app/src/lib/spot.ts`, `store.ts` | 주차·기록·자주 가는 곳, 보낼 글, 버전 있는 저장·복원(모르는 값은 backup 키) |
| `app/src/lib/app.test.ts` | vitest 58개 |
| `app/src/_preview/` + `app/vite.preview.config.ts` | 토스 밖 미리보기용 TDS 대체품(`npm run build:preview` → `dist-preview/`) |
| `tools/shots.mjs` | 스크린샷 + 자체 QA(390·320, 밝게·어둡게, 글자 120%, 자정 넘김, 긴 글) |
| `tools/logo.mjs`, `tools/render-logo.mjs` | 로고 1024·600, 파비콘 |
| `assets/` · `screens/` · `release/` | 로고·스토어 5장 / QA 스크린샷(`screens/dist/`는 실제 TDS 빌드) / `.ait` 번들 |

## 실행
```bash
cd app
npm install
npm test               # vitest 58개
npm run test:tz        # LA·서울 시간대에서도
npm run typecheck      # tsc -b
npm run lint           # oxlint
npm run build:toss     # .ait (나온 파일을 ../release/로 옮긴다). ait deploy는 하지 않는다
npm run build:preview  # 토스 밖 미리보기 → dist-preview/
cd ..
node tools/shots.mjs          # 미리보기 빌드 QA (screens/)
node tools/shots.mjs dist     # 실제 TDS 빌드 QA (screens/dist/) + assets/store-01~05 복사
node tools/render-logo.mjs    # 로고
```

## 자체 QA (2026-12-07)
미리보기 빌드·실제 TDS 빌드 모두 흐름 통과, 콘솔 오류 0. 자세한 결과는 [docs/LAUNCH.md](docs/LAUNCH.md) 5장.

### QA에서 찾아 고친 것
| 문제 | 고친 방법 |
|---|---|
| 층 칩 'B5층'이 390px에서 두 줄 | 칩 안쪽 여백 줄이고 줄바꿈 금지, 320px에선 글자 작게 |
| 요금 칸 두 칸씩 놓으면 칸 여백이 어긋남(320px은 붙어 보임) | 칸 자체 여백만 쓰고 줄 간격 12px |
| 무료 방식 버튼 '넘으면 처음부터'가 320px에서 두 줄 | '처음부터 / 무료 빼고' + 아래에 뜻 풀이 한 줄 |
| 첫 화면 핀 그림 윗부분이 잘림 | SVG 보는 범위 넓힘 |
| 잘못 눌러도 주차를 없앨 방법이 없음(출차하면 0분 기록이 남음) | '잘못 눌렀어요(기록 없이 지우기)' + 확인 시트 + 되돌리기 |
| 스토어 사진에 안내 토스트가 겹침 | 토스트가 사라진 뒤 찍기, 요금 화면은 주차 2시간 뒤 상태로 |
| 요금표가 모자란 채로 '다 했어요'를 누르면 계산이 조용히 사라짐 | 막고 해당 칸에 빨간 안내, 요금 칸으로 스크롤 |

## 남은 일
- 정책 사전 검사(위험 낮음, LAUNCH.md 4장) → APPROVED일 때만 등록.
- 실기기: 시간 고르기(iOS 휠), 토스 공유창, 글 복사(웹 클립보드 → 안 되면 글상자 복사).
