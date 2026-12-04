# 토스 미니앱(앱인토스) 시장 조사와 개발 계획

작성: 리야(클라우드 작업본부), 2026-11-23. PC 채팅에서도 이 파일을 기준으로 작업한다.

## 1. 시장 현황 (2026년 11월 기준, 대부분 토스 발표 인용 기사)

- 미니앱 1만 5천 개 이상, 월간 이용자 약 400만 명. 파트너의 67%가 1인 개발자.
- 토스 담당자: "실제로 쓰는 좋은 앱은 1%도 안 된다." 좋은 앱의 기준은 **유저가 계속 다시 쓰는가**.
- 공식 인기 순위는 공개되지 않음. 토스 앱 '전체' 탭에서 개인화 추천.

| 카테고리 | 대표 앱 | 성과 |
|---|---|---|
| 게임(방치형 키우기) | 용사단 키우기, 거지키우기, 돌돌디, 억만장자 키우기 | 용사단 키우기 1.5개월 80만 명, 돌돌디 월 매출 2.1억 |
| 운세·종교 | 산사(온라인 사찰), 점신, 자몽다 | 산사 인기 1위·월 108만 명, 자몽다 6개월 35만 명 |
| 혜택·절약 | 피카(카드 혜택), 디스팟(할인쿠폰) | 디스팟 첫 달 매출 1,000만 원 |
| 실생활 서비스 | 코심(eSIM), 안전집사(부동산) | 코심 첫 주 매출 260만 원 |

## 2. 꼭 지킬 토스 정책

- 같은 워크스페이스에서는 **목적이 완전히 다른 앱만** 새로 등록 가능. 구조가 비슷하면 반려.
- 같은 이름·로고·색으로 비슷한 앱을 여러 개 내는 것 금지. 반복 위반 시 워크스페이스 전체 제한.
- 실제 사례: AI 사주·AI 궁합·AI 점성술을 따로 냈다가 통합 요구받음. → **운세 앱은 지금 2개(지갑궁합·신년운세)에서 멈춘다.**
- 노출: 10/22부터 출시 → 추천 → 부스팅 3단계. 기준은 **재방문율·전환율**.
- 게임은 출시 전 **게임 등급분류** 필수(게임물관리위원회 또는 스토어 자체등급). 국내 서비스는 개인사업자도 **게임제작업 등록**이 일반적으로 필요.

## 3. 전략: "비슷하게 100개" 대신 "다르게 20~30개"

1. 앱마다 목적이 다르게(운세, 게임, 절약, 습관, 계산기 등 서로 다른 칸에 하나씩).
2. 매일 다시 오는 구조(키우기, 출석, 기록, 연속 일수).
3. 서버 없이 기기 안에서만 동작(개인정보 서버 전송 없음).
4. 출시 후 2주 지표를 보고 잘 되는 앱에 집중.
5. 수익화: 사업자 없이 인앱 광고부터(누적 예상수익 5천 원까지 유예) → 보상형 광고 1지면 → 이후 유료 기능.

## 4. 1차 후보 10개와 진행 상태

| 순위 | 앱 | 카테고리 | 다시 오는 이유 / 시기 | 상태 |
|---|---|---|---|---|
| 1 | 찰떡 떡집 키우기 (방치형 게임) | 게임 | 매일 수확, 출석 | ✅ 기획서·코드·로고 완성 `projects/chaltteok-ricecake` · 출시 전 등급분류·게임제작업 등록 필요 |
| 2 | 13월의 월급 (연말정산 미리보기) | 금융·세금 | 12~2월 성수기 | ✅ 코드·로고 완성 `projects/bonus13` (appName `bonus13`) · 토스 콘솔 등록 진행 중 |
| 3 | 경조사비 장부 (세뱃돈 계산기 대신) | 생활·기록 | 1년 내내 결혼식·장례식·돌잔치, 기록이 쌓여 재방문 | ✅ 기획서·코드·로고 완성 `projects/gyeongjo-book` (appName `gyeongjo-memo`) |
| 4 | 무지출 챌린지 + 52주 저축 챌린지(한 앱) | 절약 습관 | 매일 도장, 매주 저축 체크 | ✅ 기획서·코드·로고 완성 `projects/no-spend` (appName `mujichul-dojangpan`) |
| 5 | N빵 정산기 (더치페이) | 생활 도구 | 모임마다, 정산 문구 공유로 확산 | ✅ 기획서·코드·로고 완성 `projects/nbbang` (appName `nbbang-jeongsan-gi`) |
| 6 | 물 한 잔 습관 (물 마시기 + 건강 체크) | 건강 습관 | 하루 여러 번, 연속 일수 | ✅ 기획서·코드·로고 완성 `projects/water-habit` (appName `water-cup-habit`) |
| 7 | 오늘 점심 룰렛 | 재미·생활 | 매일 점심시간, 최근 먹은 메뉴 기록 | ✅ 기획서·코드·로고 완성 `projects/lunch-roulette` (appName `lunch-roulette-today`) |
| 8 | 월급 실수령액 계산기 | 금융 계산 | 토스 사용자와 맞는 주제 | ✅ 코드·로고·PRD 완성(TDS) `projects/salary-net` (appName `wolgeup-silsuryeong`, 12-04) · 월 실수령만(연말정산·환급 없음) · **정책 사전 검사 먼저(CARNIVAL 위험)** |
| 9 | 하루 영단어 (단어·상식 퀴즈 칸) | 학습 습관 | 매일 새 단어 5개 + 간격 복습 | ✅ 기획서·코드·로고 완성(TDS) `projects/daily-words` (appName `haru-eng-word`) · 점수 경쟁 없는 학습 도구로 만들어 게임 분류 피함 |
| 10 | 우리집 공과금 계산 (전기·가스요금) | 절약 | 겨울 난방철·여름 냉방철 | ✅ 기획서·코드·로고 완성 `projects/utility-bill` (appName `urizip-gonggwagum`) |

### 정책 사전 검사 결과 (2026-11-23, 앱 만들기 창 첫 판정)

- 13월의 월급: **CARNIVAL**(토스가 연말정산·절세 서비스를 직접 준비 중 → 반려 가능성 높음) → **보류**. 월급 실수령액 계산기(8번)도 같은 이유로 제외.
- 아래 8개는 모두 **APPROVED**: 연말 돈 습관 테스트, 경조사비 장부, 무지출·52주 저축 챌린지, 더치페이 정산기, 건강 습관 도장, 점심 메뉴 룰렛, 상식·단어 퀴즈, 전기·가스요금 계산기.
- 앞으로 새 앱은 **개발 전에 정책 사전 검사**(설명만 넣고 만들기는 누르지 않음)부터 한다.

## 5. 이미 등록·출시 관련 현황

> **2026-11-29 기준: 18개 전부 출시(LIVE) 확인.** 찰떡 지갑궁합·신년운세 + 경조사비·돈 습관·물 한 잔·점심 룰렛·무지출·N빵·공과금·소원 등불·디데이·평수·집중 타이머·하루 영단어·냉장고·12월 선물 달력·기프티콘 지킴이·몸무게 기록장. 토스 홍보 소재는 맥미니 `~/work/토스홍보/<appName>/`. 매일 홍보는 `TOSS_PROMO_DAILY.md`, 큐는 `toss_promo_queue.md`. 아래 표는 11-24 기록(참고용).

| 앱 | 폴더 | appName | 상태 |
|---|---|---|---|
| 찰떡 지갑궁합 | `projects/chaltteok-wallet` | chaltteok-wallet | 토스 검수 승인 → 출시하기 대기 |
| 찰떡 신년운세 | `projects/chaltteok-newyear-2027` | chaltteok-newyear | 토스 검수 승인 → 출시하기 대기 |
| 13월의 월급 | `projects/bonus13` | bonus13 | **보류**(토스 정책 CARNIVAL) |
| 경조사비 장부 | `projects/gyeongjo-book` | gyeongjo-memo | 검토 요청 직전 |
| 나의 돈 습관 결산 | `projects/money-habit` | money-habit-test | 검토 요청 직전(서약·휴대폰 테스트 대기) |
| 무지출 도장판 | `projects/no-spend` | mujichul-dojangpan | 콘솔 등록 진행 중(앱 이름 '무지출 챌린지'는 토스 서비스명이라 불가) |
| N빵 정산기 | `projects/nbbang` | nbbang-jeongsan-gi | 출시됨(0.1.0). **0.2.0 업그레이드 완성(12-04)**: 1~5차·빠진 사람·항목 고치기·최소 송금·끝전 규칙·정산표 카드·지난 모임 5개·첫 안내·다크모드. vitest 38·자체 QA 문제 0. 번들 `release/nbbang-jeongsan-gi-0.2.0.ait`, 올리는 법 `docs/UPDATE.md`. 토스 '모임정산'과 계산이 겹쳐 계산기로만 유지(PRD 정책 메모), 휴대폰 샌드박스 확인 뒤 업데이트 |
| 물 한 잔 습관 | `projects/water-habit` | water-cup-habit | 검토 요청 직전 |
| 오늘 점심 룰렛 | `projects/lunch-roulette` | lunch-roulette-today | 검토 요청 직전 |
| 우리집 공과금 계산 | `projects/utility-bill` | urizip-gonggwagum | 검토 요청 직전 |
| 새해 소원 등불 | `projects/wish-lantern` | saehae-wish-lantern | 콘솔 등록 진행 중 |
| 디데이 모아보기 | `projects/dday` | dday-countdown-kr | 콘솔 등록 진행 중 |
| 평수 계산기 | `projects/pyeong` | pyeongsu-calc-kr | 콘솔 등록 진행 중 |
| 집중 타이머 | `projects/focus-timer` | jipjung-timer-kr | 코드·로고·PRD 완성, 콘솔 등록 대기 |
| 하루 영단어 | `projects/daily-words` | haru-eng-word | 0.1.0 출시. **0.2.0 업그레이드 완성(12-04, 승인 뒤 앱 업데이트로 올림)**: 경쟁 3앱 비교·차별점 3개(PRD), 첫 사용 안내·빈 화면, 연속 공부(KST)·7일 점·3일 연속 축하(포인트 API 없음), 단어 화분, 단어 카드 공유, 햅틱·다크모드, 점수 표시 제거. vitest 30·자체 QA 문제 0. 번들 `release/haru-eng-word-0.2.0.ait`, 콘솔 글 `docs/UPDATE.md` |
| 냉장고 유통기한 | `projects/fridge-expiry` | naengjanggo-yutong-gihan | 코드·로고·PRD 완성(TDS), 정책 사전 검사 중 |
| 찰떡 떡집 키우기 | `projects/chaltteok-ricecake` | chaltteok-ricecake | 사업자 업종 추가(홈택스) → 게임제작업 등록 → 등급분류 후 등록 |
| 2027 새해 목표 빙고 | `projects/newyear-bingo-2027` | saehae-bingo-2027 | 코드·로고·PRD 완성(TDS, vitest 60·자체 QA 110화면 통과, 12-03), 정책 사전 검사 대기 |
| 조각보 퍼즐 (게임) | `projects/jogakbo-puzzle` | jogakbo-puzzle | 예시 게임 완성(vitest 85·자체 QA 흐름 56/56·30화면 통과, 12-03), 게임제작업 등록·등급분류 전 · 리더보드·보상형 광고는 연결 자리만 |
| 이사 체크리스트 D-day | `projects/moving-checklist` | isa-checklist-dday | 코드·로고·PRD 완성, 콘솔 등록 대기 (TDS, vitest 40·자체 QA 문제 0, 12-04. 2~3월 이사철용. 법·행정 사실 6개는 출처 2곳 확인 후 PRD에 인용. 디데이 모아보기와 겹쳐 보이지 않게 표시 이름은 '이사 체크리스트' 권장, 정책 사전 검사 먼저) |
| 별빛 원정대 (게임·머지 방치 예시) | `projects/byeolbit-expedition` | byeolbit-wonjeongdae | 예시 게임 코드·로고·PRD·등급 자료 완성(vitest 99·자체 QA 47/47·55화면, 12-03). 오리지널(장르 규칙만 빌림). 출시는 떡집 → 조각보 다음 3순위 후보, 사용자 플레이 후 결정. 분석 `projects/game-research/TOP_GAMES_ANALYSIS.md` |
| 월급 실수령액 계산기 | `projects/salary-net` | wolgeup-silsuryeong | 코드·로고·PRD 완성, 콘솔 등록 대기(TDS, vitest 36·자체 QA 화면 문제 0, 12-04). 2026 요율·간이세액표(2026.2.27) 출처 2곳씩은 PRD sources. **11-23 13월의 월급 CARNIVAL 판정 때 이 앱도 '같은 이유로 제외'였으므로 정책 사전 검사(설명만) 후 APPROVED일 때만 등록** |
| 분리수거 알리미 | `projects/recycle-helper` | bunri-alimi | 콘솔 등록 준비 완료(12-04): 번들·스크린샷 5장·`docs/LAUNCH.md`. TDS, vitest 40·자체 QA 문제 0·독립 QA 4건 고침. 정책 위험 낮음, **정책 사전 검사 먼저** |

## 5-1. 품질 기준 (2026-11-29 사용자 지시)

사용자 원문: "앞으로 만들 앱은 좀 철저하게 다른 앱들도 좀 분석을 하고, 지금 잘 만든 앱은 1%도 안 된대잖아. 토스 측에서. 아, 이러면 안 되지. 하나를 만들어도 좀 제대로 만들어야지."
결정: 이미 만든 16개는 검토 요청을 계속 진행하고, 업그레이드는 따로(승인 후 업데이트로) 진행.

**새 앱은 이 순서를 지킨다 (빠뜨리면 만들지 않는다)**
1. **경쟁 분석 먼저**: 같은 기능의 토스 미니앱 상위 3개(사용자 휴대폰 캡처) + 앱스토어 인기 3개를 화면별로 비교표(첫 화면, 핵심 동작 횟수, 재미 요소, 다시 오게 하는 장치, 공유 장치, 그림·움직임).
2. **차별점 3개**를 정하고 기획서에 적는다(“그 앱들에 없는 것”).
3. **완성도 기준**: 일러스트/캐릭터 또는 확실한 비주얼 콘셉트, 첫 사용 안내, 빈 화면 안내, 움직임·햅틱, 연속 기록·보상, 공유 결과 카드, TDS 일관성, 다크모드 확인.
4. **사용자 확인**: 휴대폰 화면 캡처를 사용자에게 보여 주고 "이 정도면 낸다" 확인 후 등록.
5. 개수보다 품질: 한 번에 하나씩, 잘된 앱(재방문율) 위주로 키운다.

**기존 앱 업그레이드 후보(승인 후 업데이트)**: 선물 달력, 하루 영단어, 경조사비 장부, N빵 정산기 — 경쟁 미니앱 캡처 비교 후 재미 요소·공유 카드·첫 화면 개선.
- 하루 영단어 0.2.0 완성(12-04): 앱스토어 인기 3앱 공개 자료 비교로 진행, 토스 미니앱 캡처 비교는 사장님 휴대폰 캡처 후 보강.

## 6. 공통 규칙

- 공통 앱 구조: Vite + React + TypeScript, `@apps-in-toss/web-framework`, `src/lib/toss.ts`(토스 밖에서는 웹 대체 동작), 핵심 계산은 `src/lib/*.ts`로 분리해 vitest 테스트.
- 빌드: `npm test` → `npm run build:toss`(.ait 생성).
- 로그인·인증·공개·검수 제출·결제는 사용자가 직접.
- 사실(세법 등)은 출처 2곳 이상 확인. 확정 안 된 개편안은 넣지 않는다.

## 출처

- 미니앱 1만 개·MAU 400만: https://www.thepowernews.co.kr/view.php?ud=202608140939081205de3f0aa1be_7 , https://www.ajunews.com/view/20260814135958226
- 앱인토스 PO 인터뷰(1%·재방문): https://maily.so/josh/posts/2qzpel5jo4x
- 산사·인기 앱: https://supple.kr/news/cmw4hk7a69mu4al9pt1hopbik , https://www.insight.co.kr/news/568211
- 게임 흥행: https://toss.im/apps-in-toss/blog/manababa , https://www.sidae.com/article/2026050614424215602
- 디스팟: https://toss.im/apps-in-toss/blog/discountspot
- 유사 앱 정책: https://developers-apps-in-toss.toss.im/landing-page/landing-page-en/intro/guide , https://techchat-apps-in-toss.toss.im/t/topic/2834
- 노출 정책: https://toss.im/apps-in-toss/blog/update-26-09-23 , https://toss.im/apps-in-toss/blog/mini-app-exposure-faq
- 광고 사업자 유예: https://toss.im/apps-in-toss/blog/update-26-08-27
- 게임 등급분류·제작업: https://toss.im/apps-in-toss/blog/game_rating_classification , https://toss.im/apps-in-toss/blog/game-developer-registration-guide

## 7. 출시 10개 목표 (2026-11-24~)

1~2 지갑궁합·신년운세(승인, 약관 동의 후 출시) / 3~9 경조사비 장부·돈 습관 결산·물 한 잔 습관·오늘 점심 룰렛·무지출 도장판·N빵 정산기·우리집 공과금 계산(검토 요청 직전) / 10 새해 소원 등불(개발 완료). 다음 후보: 디데이 계산기(정책 APPROVED).
- TDS 전환(11-24): 비게임 웹뷰 미니앱은 TDS(@toss/tds-mobile) 사용이 검수 기준이라, 위 3~10번과 디데이·평수·집중 타이머 11개를 React 18 + TDS 2.5.1로 다시 만들었다. 콘솔에 이미 올린 번들은 `npm install` → `npm test` → `npm run build:toss`로 새로 만들어 다시 올려야 한다. 지갑궁합·신년운세는 다음 업데이트 때 전환.
- 사업자: 앤비드(일반과세자), 업종에 응용 소프트웨어·모바일 게임 소프트웨어 개발 및 공급업 추가 완료(11-24). 토스 콘솔 사업자 정보 등록 신청함(검토 영업일 1~2일).

## 5-2. 2차 조사 요약 (2026-12-01, 리야)

사용자 원문: "더 만들고, 계속해서 다른 지금 미니 앱들을 탐색하고 … 퀄리티를 높게 … 하나를 만들더라도, 제대로."

- 새 성공 사례(비게임): 그늘로(폭염 그늘 지도, 공공데이터, 스레드 입소문), 산사(랜선 절, 약 150만 방문), 두쫀쿠맵(유행 당일 출시, MAU 108만). 실패: 한강물 온도(민감 은어 → 노출 중단).
- 검수 강화: 민감 주제 조롱·점수화·처벌 결합 금지, 기존 앱에도 소급 재검수.
- 잘 된 앱 디테일: 결과 화면 배너 1개(스크롤 없이), 전면광고는 화면 전환 때만, 보상형은 선택형. 포인트는 참여·연속 출석에만(점수 비례 금지). 스마트 발송 광고성 최대 4개, 재방문 발송은 MAU 100명 이상부터. 공유는 바이럴 SDK(10/23 공유 리워드 종료).
- 기존 앱 개선 후보: ①일상 기록형(물·몸무게·감사일기·영단어·사자성어)에 연속 출석 + "3일 연속" 포인트 미션 ②광고 배치 정리 ③MAU 100+ 앱부터 재방문 스마트 발송, 궁합류에 바이럴 SDK.
- 새 앱: 1순위 분리수거 알리미(`projects/recycle-helper`, appName `bunri-alimi`) → **12-04 콘솔 등록 준비 완료**: 번들 `release/bunri-alimi-0.1.0.ait`, 스토어 스크린샷 5장, `docs/LAUNCH.md`, vitest 40·자체 QA 문제 0(독립 QA에서 4건 고침). 정책 위험 낮음, 사전 검사 먼저. 연말정산 체크는 세무 분야라 제외. 약 챙김은 의료 문구 위험으로 보류.
- 새 앱 제작 순서에 '독립 QA(작은 화면·큰 글씨·다크모드·연타·저장 복원·검수 금지어)'를 추가한다.
