# 토스 미니앱 하루 3개 (12-14~)

사장님 원문: "나는 잘게 리야 오늘부터 토스미니앱 하루 세개만들기 지침으로 넣어줘"

## 규칙 (TOSS_MINIAPP_PLAN.md 2장 정책)

- 3개는 서로, 그리고 기존 앱(projects/ 폴더 70여 개)과 **목적이 완전히 다른 칸**이어야 한다.
- 운세는 더 만들지 않는다. 게임은 등급분류가 끝나기 전에는 만들지 않는다.
- 금융·의료처럼 토스가 직접 하거나 규제가 있는 칸은 피한다. 연말정산은 CARNIVAL 판정을 받았다.
- 서버 없이 기기 안에서만 동작한다. 권한·광고·결제는 넣지 않는다. TDS를 쓰고, 뒤로 가기를 처리한다.
- 앱마다 다음을 만든다.
  - PRD, 코드, 테스트, 아이콘(글자 없음), 스크린샷 5장
  - `docs/LAUNCH.md`: 정책 사전 검사용 설명문 + 콘솔에 붙여 넣을 글
  - `release/*.ait`
- 콘솔 등록은 사전 검사에서 APPROVED를 받은 것만, 사장님 QR 로그인 때 모아서 한다.

## 매일 기록

| 날짜 | 앱 | 폴더(appName) | 칸 | 상태 |
|---|---|---|---|---|
| 12-14 | 식물 물주기 달력 | `plant-water` | 반려식물 돌보기 | ✅ 완성(테스트 24, QA 18흐름, .ait). 정책 위험 **보통**: home-replace와 구조가 비슷('주기→오늘 할 일'), 사전 검사가 APPROVED일 때만 |
| 12-14 | 요리 계량 변환기 | `cook-measure` | 부엌 도구(컵·스푼 → g/ml, 인분 조절) | ✅ 완성(테스트 66, QA 77, .ait). 정책 위험 **보통**: 평수 계산기와 '단위 변환' 구조가 비슷, 사전 검사 먼저 |
| 12-14 | 자소서 글자수 | `char-counter` | 취업·글쓰기 도구(공백 포함/제외, 바이트) | ✅ 완성(테스트 47, QA 21흐름, .ait). 정책 위험 **낮음** |

## 12-15 아이디어 고르기: 기존 앱 구조 유형표

어제 배운 점대로, 기존 앱(projects/ 폴더 70여 개)을 **구조 유형**으로 먼저 나눴다.

| 구조 유형 | 기존 앱 |
|---|---|
| 주기 알림(주기+마지막 날 → 오늘 할 일) | plant-water, home-replace, recycle-helper |
| 변환·계산기 | cook-measure, pyeong, unit-price, salary-net, utility-bill, nbbang, bonus13 |
| 체크리스트·빙고 | moving-checklist, yearend-check, newyear-bingo-2027, shopping-list |
| 기록장·일기·장부 | gratitude-line, dream-note, reading-log, pet-log, baby-log, fuel-log, gyeongjo-book, subscription-box, no-spend, fridge-expiry, parking-memo |
| 숫자 세기(카운터) | water-habit, char-counter |
| 타이머·남은 날 | focus-timer, stretch-5min, dday, sunrise-alarm |
| 무작위 뽑기 | lunch-roulette, ladder-team |
| 질문→결과(테스트·궁합) | psy-tests, money-habit, my-keyword-2026, name-match |
| 오늘의 카드(매일 바뀌는 글) | daily-idiom, daily-words, daily-fortune, daily-tarot, what-to-wear |
| 쉼·감성 화면 | fire-rest, snowball-card, wish-lantern |
| 순번 나누기 | chore-rotation |
| 게임(등급분류 전, 만들지 않음) | jogakbo-puzzle, byeolbit-expedition, chaltteok-ricecake, jangdok-dokkaebi |

**비어 있는 구조**: 소리를 박자에 맞춰 내는 도구, 화면 전체를 글자판으로 쓰는 도구, 규칙대로 점수·세트를 따지는 점수판. 셋 다 목적 칸(음악 연습 / 현장 소통·응원 / 생활체육 경기 운영)도 기존 앱에 없다.

| 고른 앱 | 목적 칸 | 구조 유형 | 고른 이유 |
|---|---|---|---|
| 연습 메트로놈 (`metronome`) | 악기 연습(음악) | 실시간 박자 소리 생성기 | 음악 앱이 하나도 없다. 소리·박자 엔진은 다른 앱에 없는 구조. 권한 없이 웹 오디오로 소리만 낸다 |
| 손 전광판 (`led-board`) | 현장 소통·응원(공연장·공항 마중·식당) | 전체 화면 글자 표시기 | 입력 → 큰 글자 흐르기 화면. 기록·계산·알림이 없는 '보여 주기' 도구 |
| 생활체육 점수판 (`scoreboard`) | 생활체육 경기 운영(배드민턴·탁구·배구) | 규칙 엔진 점수판(2팀·세트·듀스·서브) | 경기 규칙대로 세트·듀스·서브를 자동으로 따진다. 놀이·뽑기·게임이 아니라 심판 도구(점수·순위·보상 없음) |

- 서로 다른 점: 메트로놈은 '소리', 전광판은 '글자 보여 주기', 점수판은 '규칙 계산'. 이름·색·아이콘도 겹치지 않게(자홍 / 검정+호박색 LED / 슬레이트+두 팀 색).
- 뺀 후보: 고민 저울(가중치 비교표, '고르기' 목적이 점심 룰렛·사다리와 겹쳐 보일 수 있음), 수평계(기기 기울기 센서는 iOS에서 권한 필요), 암기 카드(하루 영단어와 '공부' 칸이 겹침), 수면 시간 계산(건강 칸).

## 배운 점(12-14)
- 기존 앱 70여 개와 '구조'가 겹치지 않게 고르기가 점점 어려워진다. 다음부터는 아이디어 단계에서 기존 앱의 구조 유형(주기 알림·변환 계산기·체크리스트·기록장)을 표로 대조하고, 아직 비어 있는 유형부터 고른다.
