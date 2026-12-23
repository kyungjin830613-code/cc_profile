# 앱인토스 콘솔 현황 (2026-12-22 22:12 기준)

- 로그인: QR 로그인 완료 22:11 (워크스페이스 '경진의 앱개발')
- 콘솔 등록 앱 22개 (콘솔 앱 목록 원본에서 확인, 읽기만 함)
- 22:13 '속사정 3D' 예약 작업에 크롬을 넘기려고 22:12에 탭을 닫음. 사전 검사와 등록은 하지 못함

## ① 출시됨 (OPEN / LIVE) — 18개
| 이름 | appName | 첫 출시 |
|---|---|---|
| 찰떡 지갑궁합 | chaltteok-wallet | 11-24 |
| 찰떡 신년운세 | chaltteok-newyear | 11-24 |
| 경조사비 장부 | gyeongjo-memo | 11-29 (release에 0.2.0 있음, 업데이트 후보) |
| 나의 돈 습관 결산 | money-habit-test | 11-29 |
| 물 한 잔 습관 | water-cup-habit | 11-29 |
| 오늘 점심 룰렛 | lunch-roulette-today | 11-29 |
| 무지출 도장판 | mujichul-dojangpan | 11-29 |
| N빵 정산기 | nbbang-jeongsan-gi | 11-29 (release에 0.2.0 있음, 업데이트 후보) |
| 우리집 공과금 계산 | urizip-gonggwagum | 11-29 |
| 새해 소원 등불 | saehae-wish-lantern | 11-29 |
| 디데이 모아보기 | dday-countdown-kr | 11-29 |
| 평수 바로 계산 | pyeongsu-calc-kr | 11-29 |
| 집중 타이머 | jipjung-timer-kr | 11-29 |
| 하루 영단어 | haru-eng-word | 11-29 (release에 0.2.0 있음, 업데이트 후보) |
| 냉장고 유통기한 | naengjanggo-yutong-gihan | 11-29 |
| 12월 선물 달력 | december-gift-cal | 11-29 |
| 기프티콘 지킴이 | gifticon-keeper-kr | 11-29 |
| 몸무게 기록장 | momuge-diary-kr | 11-29 |

## ② 검수 중 또는 반려 — 반려 0개, 미출시(PREPARE) 4개
콘솔 상태값이 PREPARE(출시 전)이고 정책 위반·반려 사유 칸은 비어 있음. 검수 중인지 초안인지는 앱별 화면을 열어 다시 확인해야 함.
| 이름 | appName | 상태 |
|---|---|---|
| 기분 한 줄 일기 | oneul-hanjul | PREPARE |
| 날씨 옷차림 도우미 | nalssi-otcharim | PREPARE |
| 2026 나의 키워드 | my-keyword-2026 | PREPARE |
| 고민 타로 한 장 | gomin-tarot-one | PREPARE |

## ③ 콘솔에 아직 없는 앱 (release/*.ait 기준) — 28개
비게임 24개 (전부 '남음', 사전 검사 안 함):
plant-water, cook-measure(cook-measure), char-counter, metronome(yeonseup-metronome), led-board(son-jeonkwangpan), scoreboard(saenghwal-jeomsupan), screen-ruler(hwamyeon-ja), hangul-trace(hangeul-ttarasseugi), seat-chart(jari-baechipyo),
baby-log(agi-haru-girok), chore-rotation(jibanil-dangbeon), fuel-log(juyu-yeonbi), home-replace(gyoche-dallyeok), ladder-team(sadari-team), moving-checklist(isa-checklist-dday), newyear-bingo-2027(saehae-bingo-2027), parking-memo(jucha-memo), reading-log(dokseo-girokjang), recycle-helper(bunri-alimi), salary-net(wolgeup-silsuryeong), snowball-card, sunrise-alarm(haemaji-alimi), unit-price(danga-bigyo), yearend-check(yeonmal-check)

게임 4개 (등급분류 전, 건너뜀): jogakbo-puzzle, byeolbit-expedition(byeolbit-wonjeongdae), chaltteok-ricecake, jangdok-dokkaebi

## 사전 검사 판정
- 없음 (시간 부족으로 실행 못 함)

## 검수 요청한 앱
- 없음

## 남은 일
- ③ 비게임 24개 사전 검사 → APPROVED만 등록·검수 요청
- ② 4개 상태(검수 중/초안) 앱별 확인
- 업데이트 후보 3개(gyeongjo-memo, nbbang-jeongsan-gi, haru-eng-word)는 기존 앱 수정이라 이번 지시 범위 밖


---

## 12-23 새벽 (00:37~01:15, 리야 노트북 크롬)

- 로그인 유지됨(QR 다시 필요 없었음). 워크스페이스 '경진의 앱개발'.
- 방법: 콘솔 '등록하기' → '앱 만들기' 창의 '어떤 앱을 만들고 싶나요?' 칸에 각 LAUNCH.md 설명(1-1 사전 검사용이 있으면 그것, 없으면 1장 설명)을 넣고 콘솔이 돌려준 판정(`entry-eligibility-check`) 원문을 그대로 적었다. 판정 원본 JSON: `_tools/toss_verdicts_1223.json`.

### 1) 정책 사전 검사 — 24개 (APPROVED 21 · CARNIVAL 3)
| # | 앱 | 폴더 | appName | 판정 | 판정 원문 |
|---|---|---|---|---|---|
| 1 | 월급 실수령액 계산기 | salary-net | `wolgeup-silsuryeong` | **APPROVED** | 출시 가능한 서비스에요. 사용자가 입력한 급여·가족 조건을 바탕으로 실수령액을 참고용으로 계산하는 일반 계산기 서비스로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 2 | 분리수거 알리미 | recycle-helper | `bunri-alimi` | **APPROVED** | 출시 가능한 서비스에요. 분리수거 배출 요일·시간 안내와 물품별 배출 방법 조회를 제공하는 생활 편의 정보 서비스로, 제한 서비스·카니발·추가 확인 필요 기준에 명확히 해당하지 않습니다. |
| 3 | 해맞이 알리미 | sunrise-alarm | `haemaji-alimi` | **APPROVED** | 출시 가능한 서비스에요. 일출·일몰 시각과 낮 길이 등 생활·천문 정보를 조회·계산해 보여주는 서비스로, 제한되는 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 4 | 독서 기록장 | reading-log | `dokseo-girokjang` | **APPROVED** | 출시 가능한 서비스에요. 독서 목표 설정과 읽은 책 기록, 통계·메모·공유 카드 저장 기능으로 제한 서비스, 카니발, 추가 확인 필요 서비스에 해당하지 않습니다. |
| 5 | 자소서 글자수 | char-counter | `char-counter` | **APPROVED** | 출시 가능한 서비스에요. 자기소개서 글자 수·바이트·줄·문단 수를 계산하고 로컬 저장·복사를 제공하는 단순 작성 보조 도구로, 제한 서비스·카니발·추가 확인 필요 기준에 해당하지 않습니다. |
| 6 | 요리 계량 변환기 | cook-measure | `cook-measure` | **APPROVED** | 출시 가능한 서비스에요. 레시피 재료 단위 변환과 인분 계산을 제공하는 생활 편의 계산 서비스로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 7 | 식물 물주기 달력 | plant-water | `plant-water` | **APPROVED** | 출시 가능한 서비스에요. 반려식물 물주기 기록과 알림만 제공하며 제한 서비스, 카니발, 추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 8 | 연습 메트로놈 | metronome | `yeonseup-metronome` | **APPROVED** | 출시 가능한 서비스에요. 메트로놈 기능을 제공하는 단순 연습 도구로, 제한되는 서비스·카니발·추가 확인 필요 서비스 기준에 명확히 해당하지 않습니다. |
| 9 | 생활체육 점수판 | scoreboard | `saenghwal-jeomsupan` | **APPROVED** | 출시 가능한 서비스에요. 생활체육 경기 점수판 도구로, 제한 서비스·카니발·추가 확인 필요 서비스 기준에 명확히 해당하지 않습니다. |
| 10 | 화면 자 | screen-ruler | `hwamyeon-ja` | **APPROVED** | 출시 가능한 서비스에요. 휴대폰 화면을 활용한 길이 측정 도구로, 제한 서비스·카니발·추가 확인 필요 서비스 기준에 명확히 해당하지 않습니다. |
| 11 | 한글 따라쓰기 | hangul-trace | `hangeul-ttarasseugi` | **APPROVED** | 출시 가능한 서비스에요. 한글 쓰기 연습을 위한 교육용 도구로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 12 | 자리 배치표 | seat-chart | `jari-baechipyo` | **APPROVED** | 출시 가능한 서비스에요. 자리표를 직접 배치하고 기기에만 저장하는 단순 도구로, 제한 서비스·카니발·추가 확인 필요 서비스에 해당하지 않습니다. |
| 13 | 손 전광판 | led-board | `son-jeonkwangpan` | **APPROVED** | 출시 가능한 서비스에요. 휴대폰 화면에 사용자가 입력한 문구를 표시하는 단순 전광판 도구로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 14 | 단가 비교 계산기 | unit-price | `danga-bigyo` | **APPROVED** | 출시 가능한 서비스에요. 가격과 수량을 사용자가 직접 입력해 단위당 가격을 계산·비교하는 유틸리티로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 15 | 주유 연비 기록 | fuel-log | `juyu-yeonbi` | **CARNIVAL** |  주유 기록 기반 연비·주유비 계산과 소모품 교체 주기 관리 등 차량 유지비·정비 이력 관리 서비스로 카니발 차량·모빌리티 서비스군에 해당합니다. |
| 16 | 주차 위치 메모 | parking-memo | `jucha-memo` | **APPROVED** | 출시 가능한 서비스에요. 주차 위치를 사용자가 직접 기록하고 예상 주차요금을 계산하는 개인 유틸리티로, 예약·결제·중개·차량 거래나 금융상품 연결 구조가 드러나지 않습니다. |
| 17 | 이사 체크리스트 | moving-checklist | `isa-checklist-dday` | **CARNIVAL** |  이사업체 견적 비교 기능이 포함되어 카니발의 생활서비스 중개 서비스군과 직접 유사합니다. |
| 18 | 우리집 집안일 당번표 | chore-rotation | `jibanil-dangbeon` | **APPROVED** | 출시 가능한 서비스에요. 집안일 당번표를 생성·관리하고 공유하는 생활 편의 도구로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 19 | 우리집 교체 달력 | home-replace | `gyoche-dallyeok` | **APPROVED** | 출시 가능한 서비스에요. 생활 소모품 교체 주기와 기록을 관리하는 알림형 유틸리티로, 제한되는 서비스·카니발·추가 확인 필요 기준에 명확히 해당하지 않습니다. |
| 20 | 아기 하루 기록 | baby-log | `agi-haru-girok` | **APPROVED** | 출시 가능한 서비스에요. 아기 수유·기저귀·수면 등을 기기 내에 기록하는 도구로, 제한 서비스·카니발·추가 확인 필요 서비스 기준에 명확히 해당하지 않습니다. |
| 21 | 사다리 팀 나누기 | ladder-team | `sadari-team` | **APPROVED** | 출시 가능한 서비스에요. 사다리, 팀 나누기, 순서 정하기 등 기존 지인·모임 내 무작위 배정 유틸리티로, 제한 서비스·카니발·추가 확인 필요 서비스에 명확히 해당하지 않습니다. |
| 22 | 스노우볼 카드 | snowball-card | `snowball-card` | **APPROVED** | 출시 가능한 서비스에요. 스노우볼 테마의 메시지 작성·전달 및 답장 기능으로, 제한 서비스·카니발·추가 확인 필요 서비스 기준에 명확히 해당하지 않습니다. |
| 23 | 새해 목표 빙고 | newyear-bingo-2027 | `saehae-bingo-2027` | **APPROVED** | 출시 가능한 서비스에요. 목표를 작성하고 달성 여부를 기록·공유하는 개인 계획표 서비스로, 제한 서비스·카니발·추가 확인 필요 기준에 명확히 해당하지 않습니다. |
| 24 | 연말정산 12월 체크 | yearend-check | `yeonmal-check` | **CARNIVAL** |  연말정산 준비와 세금 관련 입력값 기반 계산·판단 보조 기능이 카니발의 세무·금융 계산 서비스군과 명확히 유사합니다. |

CARNIVAL 3개(주유 연비 기록, 이사 체크리스트, 연말정산 12월 체크)는 **등록하지 않음**. 이사 체크리스트는 '이사업체 견적 비교' 기능을 빼면 다시 검사해 볼 수 있다.

### 2) 콘솔 등록 — 6개 초안 완성(하루 6개 한도)
앱마다 넣은 것: 앱 유형 **비게임**, appName = release 파일 이름, 번들 `.ait`, 출시 노트 '첫 버전 출시', 한국어·영어 앱 이름, 부제, 상세 설명(LAUNCH.md 1장), 고객 문의 이메일(기존 앱들과 같은 콘솔 등록 주소), 카테고리, 앱 로고 600×600, 스크린샷 5장, 검색 키워드, 주요 기능 3개. 모두 **임시저장 완료**.
스크린샷: 콘솔 규격이 세로 636×1048이라 `assets/store-0N.png`(780×1688)를 비율 유지해 가운데 놓은 사본을 `_tools/shots1223/<폴더>/shot-0N.png`로 만들어 올렸다(원본은 그대로).

| # | 앱 | appName | 영어 이름 | 카테고리 | 주요 기능 | 콘솔 주소 |
|---|---|---|---|---|---|---|
| 1 | 해맞이 알리미 | haemaji-alimi (0.1.1) | Sunrise Alarm | 날씨 > 날씨 정보 | 새해 첫 해 / 해 뜨는 순서 / 오늘의 해 | https://apps-in-toss.toss.im/workspace/109105/mini-app/haemaji-alimi/app-build |
| 2 | 새해 목표 빙고 | saehae-bingo-2027 | New Year Bingo | 일상·생활 > 기록·일기 > 일상 기록·일기 | 빙고판 만들기 / 목표 채우기 / 나의 빙고 | https://apps-in-toss.toss.im/workspace/109105/mini-app/saehae-bingo-2027/app-build |
| 3 | 분리수거 알리미 | bunri-alimi | Recycle Helper | 일상·생활 > 생활 정보 > 살림·청소 노하우 | 오늘 내놓을 것 / 품목 찾기 / 우리 집 배출표 | https://apps-in-toss.toss.im/workspace/109105/mini-app/bunri-alimi/app-build |
| 4 | 독서 기록장 | dokseo-girokjang | Reading Log | 일상·생활 > 취미·체험 | 오늘 기록 / 올해 목표 / 나의 책장 | https://apps-in-toss.toss.im/workspace/109105/mini-app/dokseo-girokjang/app-build |
| 5 | 요리 계량 변환기 | cook-measure | Cook Measure | 일상·생활 > 음식 > 레시피·요리 | 계량 변환 / 인분 조절 / 계량 기준표 | https://apps-in-toss.toss.im/workspace/109105/mini-app/cook-measure/app-build |
| 6 | 연습 메트로놈 | yeonseup-metronome | Metronome | 엔터테인먼트 > 음악·오디오 > 악기 연주·연습 | 메트로놈 / 탭으로 재기 / 내 곡 목록 | https://apps-in-toss.toss.im/workspace/109105/mini-app/yeonseup-metronome/app-build |

**검수 요청은 누르지 않았다.** 2단계 맨 아래 '앱을 등록하기 전에 확인해 주세요' 서약 체크 5개(오픈 가능 서비스, 환전·현금화 아님, 인허가 완료, 위법 아님, **위반 시 모든 책임은 파트너사·토스 손해 보상**)가 법적 책임을 지는 동의라서 지침상 사장님이 직접 한다. 체크 전에는 '검토 요청하기' 버튼이 꺼져 있다. 또 콘솔이 '검토를 요청하기 전에 토스앱에서 테스트를 진행해 주세요'라고 안내한다(6개 모두 isTested=false).

**appName 선점으로 등록 못 함(토스 전체에서 이미 사용 중, '이미 사용 중인 appName이에요.')**: 월급 실수령액 계산기 `wolgeup-silsuryeong`, 자소서 글자수 `char-counter`, 식물 물주기 달력 `plant-water`. 새 appName으로 바꾸려면 설정·코드 APP_NAME을 고치고 다시 빌드해야 한다(이번 범위 밖). 후보: `wolgeup-silsuryeong-kr`, `jasoseo-geulja-su`, `sikmul-mulju-gi`.

### 3) '출시 전' 4개 상태 (앱 출시 화면 + 콘솔 API로 읽음)
| 앱 | appName | 상태 | 뜻 |
|---|---|---|---|
| 기분 한 줄 일기 | oneul-hanjul | 버전 20261201-1 **출시 준비됨**(검토 APPROVED, 테스트 완료) | 검수 통과. '출시하기' 버튼만 누르면 출시 |
| 날씨 옷차림 도우미 | nalssi-otcharim | 버전 20261201-1 **출시 준비됨**(APPROVED) | 위와 같음 |
| 2026 나의 키워드 | my-keyword-2026 | 버전 20261202-1 **출시 준비됨**(APPROVED) | 위와 같음 |
| 고민 타로 한 장 | gomin-tarot-one | 버전 20261202-1 **검토 필요**(초안, 한 번도 검토 요청 안 함, 테스트는 완료) | '검토 요청하기'(서약 체크 포함) 필요 |
반려 사유는 4개 모두 없음. '출시' 버튼은 금지 항목이라 누르지 않았다.

### 4) 사장님이 할 일 (휴대폰·PC 콘솔)
1. 6개 초안마다: 앱 출시 화면 → 버전 '테스트' 또는 1단계 '토스앱 테스트' → 휴대폰 토스로 QR 찍어 열어 보기 → 2단계 서약 5개 체크 → **검토 요청하기**. 순서: 해맞이 → 빙고 → 분리수거 → 독서 → 요리 계량 → 메트로놈.
2. 출시 준비됨 3개(기분 한 줄 일기, 날씨 옷차림 도우미, 2026 나의 키워드): '출시하기'.
3. 고민 타로 한 장: '검토 요청하기'(서약 체크).

### 5) 다음 (내일 이후, 하루 6개 한도)
APPROVED인데 아직 콘솔에 없는 12개: 생활체육 점수판, 화면 자, 한글 따라쓰기, 자리 배치표, 손 전광판, 단가 비교 계산기, 주차 위치 메모, 우리집 집안일 당번표, 우리집 교체 달력, 아기 하루 기록, 사다리 팀 나누기, 스노우볼 카드.
appName 바꾸고 재빌드가 필요한 3개: 월급 실수령액 계산기, 자소서 글자수, 식물 물주기 달력.
등록 안 함(CARNIVAL) 3개: 주유 연비 기록, 이사 체크리스트, 연말정산 12월 체크.

---

## 12-23 밤 (21:12~, 노트북 크롬)
- 출시 완료: 기분 한 줄 일기(21:14), 날씨 옷차림 도우미(21:15), 2026 나의 키워드(21:15) — 콘솔 '현재 출시됨' 확인
- 고민 타로 한 장: '검토 중'(21:3x 확인)
- 초안 6개(해맞이·빙고·분리수거·독서·요리 계량·메트로놈): 토스앱 테스트 푸시를 사장님 휴대폰(김경진)으로 발송(21:17~21:19), 2단계 서약 화면까지 열어 둠. 서약 체크 5개는 사장님 차례
- 21:46 재확인: 초안 6개 모두 '검토 필요'(사장님 서약 체크 대기, 10분 기다림). 탭 6개는 2단계 화면에 열어 둠
- 크몽: 사주(976668) 가격 5,000/9,000/15,000, 한 분 더 +7,000, 급행 +3,000으로 고쳐 제출(승인 대기), 홈페이지(975998) 제출(승인 대기)
- 22:09~22:24: 빙고·분리수거·독서·요리 계량 검토 요청(사장님 서약). 부제 수정: 분리수거(20자 초과), 메트로놈(20자 초과), 요리 계량(쉼표 불가, `:` `·` `?`만 허용)
- 출시: 해맞이 알리미 22:22, 분리수거 알리미 22:24
- **독서 기록장 반려**: "내비게이션 바의 뒤로가기 버튼과 미니앱 자체 헤더 및 뒤로가기 버튼이 함께 노출돼요. 중복된 버튼을 제거해 주세요." → app/src/App.tsx의 `header.bar` 뒤로 버튼(623·659·693행) 제거 후 재빌드·새 버전 등록 필요. 같은 패턴(aria-label="뒤로")이 새해 목표 빙고에도 있음(해맞이는 통과)
- 23:15 독서 기록장 수정: 자체 뒤로 버튼 3곳 제거(0.1.1), 콘솔 '수정하기'에서 새 번들 업로드·출시 노트 변경, 카테고리 반려 추천대로 변경 예정. 상세 `reading-log/docs/LAUNCH.md`
- 같은 자체 뒤로 버튼(aria-label="뒤로")이 코드에 있는 앱(고치지 않음): baby-log, chore-rotation, daily-fortune, daily-idiom, dream-note, fuel-log, home-replace, jogakbo-puzzle, ladder-team, moving-checklist, name-match, newyear-bingo-2027(검토 중), parking-memo, psy-tests, sunrise-alarm(통과·출시됨), unit-price, yearend-check
