# 수상한 지식창고 4·5편 소재 조사표 (01-01 측정, 반짝이)

사장님 원문(01-01): "그러면 우리도 신비한 지식도서관 같이 주 2편에서 3편으로 늘리자. … 잘 되는 채널에 조금 더 신경 쓰고 더 빨리 수익화할 수 있도록"
지침(12-26·12-27): 소재는 조사표로만 정한다. 1순위는 해외(영어권) 궁금증·미스터리·지식 채널에서 최근 터졌는데 한국어로는 아직 없거나 적은 소재. 남의 문장·영상은 복사하지 않고 소재·질문 틀만 가져온다.

- 공개 일정(01-01 변경 반영): **4편 01-06(화) 19:00, 5편 01-09(금) 19:00**
  - ⚠ 3편 난파선 `EP03_PLAN_1231.md`도 01-06(화) 19:00으로 잡혀 있다. 같은 날 두 편이 겹치지 않게 리야가 3편 날짜를 확인해야 한다.
- 뺀 것: 이미 한 소재(고라니·흑해·에베레스트 데스존·난파선). 나라·정치·전쟁·경제·사회 소재는 자매 채널 「왜냐하면」 몫이라 뺐다(로마 방패벽·덩케르크·존 루즈 등).

## 0. 맨 위 요약 (5줄)

1. 영어 검색어 32개를 '이번 달'·조회수순으로 찾아 750건을 모았다. 지식·장소·동물형만 골라 영상 45편의 상세(구독·공개일)를 다시 받았다. 12-01~12-31 사이 지식형 영상 가운데 평소 대비 100배 이상은 20편 남짓이다.
2. 12월에 가장 크게 반복된 틀은 **"Why We (Truly) Can't Explore Deep ○○"**였다. 한 달 안에 해외 채널 **12곳 이상**이 같은 틀을 썼다. 시베리아 352만, 몽골 191만, 알래스카 134만(구독 274명, 4,887배) 등이다.
3. 그 가운데 가장 큰 **시베리아**는 해외 2채널(OctoLab 352만, 動く地図で読む世界 223만)이 터졌다. 한국어로 같은 질문을 다룬 10만+ 영상은 **0개**다(작은 채널 2곳이 3만대에서 멈춤). → **4편**
4. 두 번째 반복 소재는 **"수족관·동물원에서 절대 못 키우는 동물"**이었다. Wild Kingdom 158만(평소의 1,458배), BeyondTheGreen 172만. 한국어로 같은 질문을 다룬 목록형 10만+는 0개다. 보다 BODA의 '백상아리' 한 종 편(179만)만 있다. → **5편**(백상아리는 다섯 마리 가운데 하나로만 다룸)
5. 뺀 후보: 소 9마리 섬(한국어로 이미 14만·27만이 나와 깔리기 시작), 고래 아가미(과학드림 126만·보다 203만, 깔림), 섀클턴 22명(한국어 112만 등, 깔림), 잡아먹히는 동물의 평온(과한리뷰 119만). 라울섬 벨 가족(⭐)은 출처가 적어 보류했다.

## 1. 방법과 한계

- 도구: yt-dlp만 썼다(크롬 안 씀). 영상·썸네일은 받지 않았다.
- 검색어(영어 32개): "why we truly can't explore", "why nobody lives", "nobody is allowed to", "left on an island", "why can't zoos keep", "why is the ocean", "what's hidden under", "why don't we see" 등. YouTube 검색 필터는 '이번 달 + 조회수순'(sp=CAMSBAgEEAE=)이다.
- 구독자·공개일은 영상 상세에서 받았다. 봇 확인(로그인 요구) 때문에 약 30%가 실패해서 4~5번 다시 시도했다. 그래도 실패한 것은 12-29 조사표(`EP03_TOPIC_RESEARCH_1229.md`)의 구독 값을 썼다.
- **배율 두 가지**
  - ① 구독 대비 = 조회 ÷ 구독. 지난 조사표와 같은 방식이다.
  - ② 평소 대비 = 조회 ÷ 그 채널 최근 15편 조회 중앙값. 채널 목록을 받을 수 있었던 곳만 쟀다.
  - OctoLab은 시베리아 편 상세에서 구독이 973으로 읽혔다. 그런데 같은 이름 채널의 고래 편은 9.73만으로 읽혔다. 이 값은 믿기 어려워서 ②(평소 대비 26배)를 쓴다.
- 한국어 신선도: 소재마다 한국어 검색어를 2~4개 만들어 관련도순·조회수순으로 찾았다. 그중 **같은 대상과 같은 질문을 다룬 한국 채널**의 10만+ 영상만 손으로 셌다.
  - 해외 채널의 자동번역 제목은 세지 않았다(BRIGHT SIDE, BE AMAZED, 밝은 면 Bright Side Korea, Film en Resumen, Wild & Miserable, HowTheyLasted로 보이는 것). 어린이 만화·뉴스 단신도 세지 않았다.
  - 0채널 ⭐, 1~2채널 신선, 3~4채널 보통, 5+채널 깔림.
- 원자료(저장소 밖, 작업 공간 임시 폴더): `search1.txt`, `det2.txt`, `det3.txt`, `med.txt`, `ko1.txt`, `ko2.txt`. 필요하면 같은 명령으로 다시 받을 수 있다.

## 2. 해외 채널 최근 30일 터진 영상 (25편, 12-01~12-31 공개, 01-01 측정)

| # | 채널 | 제목(원문) | 조회 | 구독 | ① 구독 대비 | ② 평소 대비 | 공개 | 칸 |
|---|---|---|---|---|---|---|---|---|
| 1 | OctoLab | Why We Truly Can't Explore Deep Siberia https://youtu.be/SV0fQnVdmKA | 352.2만 | (973? 읽힘 의심) | — | **26배**(중앙값 13.6만) | 12-24 | 장소 '왜 못 가나' |
| 2 | 動く地図で読む世界 | なぜ人類はシベリアの奥地を本当には探検できないのか https://youtu.be/dwyhEbTxlSM | 223.1만 | 8,370 | **267배** | — | 12-06 | 장소 |
| 3 | The Strangest Case | Why We Truly Can't Explore Deep Alaska https://youtu.be/ZaL8qQUgIKI | 133.9만 | 274 | **4,887배** | — | 12-28 | 장소 |
| 4 | The Strangest Case | Why We Truly Can't Explore Deep Northern Canada https://youtu.be/sr0UhqOa_nE | 31.9만 | 274 | 1,163배 | — | 12-31 | 장소 |
| 5 | Barren Earth | Why We Can't Truly Explore Deep Mongolia https://youtu.be/rLHiJxOQwMo | 191.2만 | 1.62만 | 118배 | 2.7배 | 12-04 | 장소 |
| 6 | Wildisme | Why We Can't Truly Explore Snake Island https://youtu.be/sw_Zsu8U9vg | 35.8만 | 66 | 5,427배 | — | 12-20 | 장소 |
| 7 | Defiant Earth | Why We Can't Truly Explore Asia's Deadliest Swamp https://youtu.be/S4DSHf3ubOE | 34.2만 | 158 | 2,163배 | — | 12-18 | 장소 |
| 8 | Ferae | Why We Can't Truly Explore Deep Japan? https://youtu.be/3wY16CPo64I | 21.8만 | 524 | 416배 | — | 12-14 | 장소 |
| 9 | OctoLab | Why No One's Allowed To Explore The Antarctic https://youtu.be/dUf6lkVeHT4 | 15.9만 | (973?) | — | 1.2배 | 12-10 | 장소 |
| 10 | Wild Kingdom | 5 Animals That Can't Be Kept in Captivity https://youtu.be/HTcJHmBuFTo | 158.1만 | 2,180 | **725배** | **1,458배**(중앙값 1,084) | 12-17 | 동물 '왜 못 키우나' |
| 11 | BeyondTheGreen | The Only Animals That Are Impossible To Keep in Captivity https://youtu.be/jw9StdOGmqs | 172.2만 | 9.82만 | 17.5배 | — | 12-04 | 동물 |
| 12 | BlackWater | If the Ocean Is Still Hiding a Giant Predator, It's Here https://youtu.be/h1iWsZIdZwg | 217.4만 | 6.74만 | 32배 | 2.7배 | 12-08 | 바다 |
| 13 | ApexMorph | Why The Ocean Could Still Be Hiding Giant Predators https://youtu.be/-VynSslGVTE | 211.6만 | 1.68만 | 126배 | 14배 | 12-19 | 바다 |
| 14 | NanDoc | A Family Was Left on an Empty Island for 3 Months. 35 Years Later… https://youtu.be/kGCyOfc2B-8 | 105.5만 | 1,060 | 995배 | 215배 | 12-28 | 외딴섬 생존 |
| 15 | World Mystery Wonders | They Took 9 Cows to an Island in 1896… https://youtu.be/jKTyOcvHO5g | 66.2만 | 6.01만 | 11배 | 170배 | 12-24 | 외딴섬 동물 |
| 16 | Hostile Coordinates | They Left 9 Cows on an Island in 1974 https://youtu.be/7iXE6kUaKtg | 75.9만 | 1,290(12-29) | 588배 | — | 12-15 | 외딴섬 동물 |
| 17 | Under The Steel | How Did Shackleton's 22 Men Survive 128 Days Under Two Upturned Boats? https://youtu.be/tC7tHgU7h1c | 25.6만 | 782 | 328배 | — | 12-23 | 극한 생존 |
| 18 | Fauna Sticks | Why Do Some Animals Look Calm While Being Eaten Alive? https://youtu.be/CaB1wY8wXj0 | 57.7만 | 4,570 | 126배 | — | 12-01 | 동물 행동 |
| 19 | OctoLab | Why Didn't Whales Evolve Gills? https://youtu.be/gVOWm7ZrbJI | 76.3만 | 9.73만 | 7.8배 | 5.6배 | 12-07 | 진화 |
| 20 | Blue Hunger | The Ocean Predator We Can Hear but Can't Identify https://youtu.be/1Klamki7Tgg | 20.0만 | 796 | 251배 | — | 12-26 | 바다 소리 |
| 21 | Under the Water | NOAA Sent a Robot Into the Mariana Trench… https://youtu.be/BiVy7p8u9ug | 83.1만 | 1.38만 | 60배 | 346배 | 12-30 | 심해(과장 제목) |
| 22 | Capital Offense | Why Nobody Is Allowed On These Islands 27 Miles From San Francisco https://youtu.be/7kyiBSBIr_4 | 27.3만 | 4,530 | 60배 | — | 12-24 | 금지된 섬 |
| 23 | Unknown Prism | Chimpanzees Were Caught Killing Gorillas for the First Time https://youtu.be/LILtJ0_5e4U | 43.1만 | 3,380 | 127배 | 392배 | 12-04 | 동물 행동 |
| 24 | The Catch | If Millions of Canada Geese Are Everywhere, Why Don't We Eat Them? https://youtu.be/b03vM_iHntE | 37.8만 | 1,480 | 255배 | 687배 | 12-05 | 먹지 않는 동물(1편 고라니와 겹침) |
| 25 | Tp Dossier | Avocados Were Built for Giant Sloths… https://youtu.be/4QpXh8gaG3I | 29.2만 | 355 | 822배 | — | 12-14 | 진화(한국 과학드림 222만 깔림) |

- 반복 틀 1: **"Why We (Truly) Can't Explore [오지]"**. 12월 한 달 동안 위 8곳에 더해 BeyondTheGreen(히말라야 12.0만), SupremeSeas(빅토리아호 8.5만), Farthest Places(데스밸리 6.2만), Deeeeep(바이칼 1.6만) 등 **12채널 이상**이 썼다. 시베리아는 영어·일본어 2채널이 따로 터졌다.
- 반복 틀 2: **"Animals That Can't Be Kept in Captivity"**. 12월에 2채널이 터졌고, 한 곳(Wild Kingdom)은 평소의 1,458배가 나왔다.
- 반복 틀 3: **"They Left 9 Cows on an Island"**(스워나섬). 12월에 영어 3채널 이상이 썼다. 다만 한국어로도 이미 따라 나왔다(아래 3장).

## 3. 후보 6개 — 한국어 경쟁도

| 후보 | 해외 근거(조회·배율) | 한국어 같은 질문 10만+ (채널·조회) | 한국어 3만~10만 | 경쟁도 | 판정 |
|---|---|---|---|---|---|
| **A. 시베리아 안쪽은 왜 아무도 못 갈까** | OctoLab 352.2만(평소 26배) + 動く地図 223.1만(267배) + 같은 틀 10채널 이상 | **0** | 지구 끝 지도 「왜 인류는 아직도 시베리아 안쪽에 들어가지 못할까」 3.4만 · 인류의 벽 「푸토라나에 아직도 못 갈까」 3.2만 | **낮음 ⭐** (작은 채널 2곳만 시도) | **4편 선정** |
| **B. 어느 수족관도 못 키우는 동물들** | Wild Kingdom 158.1만(1,458배) + BeyondTheGreen 172.2만(17.5배) | 목록형 0 · 한 종만 다룬 것 1(보다 BODA 「아쿠아리움에 백상아리는 절대 없는 이유」 179.3만) | 없음(BRIGHT SIDE 387만·BE AMAZED 160만은 해외 번역이라 안 셈) | **낮음~보통** (신선 1) | **5편 선정**(백상아리는 한 꼭지로만) |
| C. 섬에 남겨진 소 9마리, 50년 뒤 | Hostile Coordinates 75.9만(588배), World Mystery Wonders 66.2만, Film en Resumen 416만 | 2 (비밀 탐험 '소 5마리 120년' 27.4만, 아이타비 14.1만) | 어쩌다도감 9.0만 | 보통(깔리기 시작) | 뺌 |
| D. 바다에 아직 숨은 거대 포식자 | BlackWater 217.4만(32배), ApexMorph 211.6만(126배) | 비슷한 질문 2 (과학드림 '심해 생물은 왜 거대' 526만, 기묘한 밤 112.8만) | 밝은 면(해외) 13.3만 | 보통 | 뺌(과장 위험도 큼) |
| E. 고래는 왜 아가미가 없을까 | OctoLab 76.3만(7.8배) | 3 (보다 203.3만, 과학드림 125.8만, 과학을보다 16.1만) | — | 깔림 | 뺌 |
| F. 섀클턴 22명, 뒤집힌 보트 밑 128일 | Under The Steel 25.6만(328배) | 2 (찐생극장 112.1만, 막대역사 29.8만) + HowTheyLasted 144.8만(해외 번역으로 보임) | — | 깔림 | 뺌 |
| (참고) 라울섬에 버려진 벨 가족 | NanDoc 105.5만(995배) | 0 | 0 | ⭐ | 보류: 1878년 일이라 공개 출처가 책 1권·지역 기록 위주 |
| (참고) 알래스카 안쪽 | The Strangest Case 133.9만(4,887배) | 1 (지도로 보는 이유 「알래스카는 왜 텅 비었을까」 35.2만, 질문 비슷) | 지리는 세계사 2.0만 | 신선 | 같은 틀 후속 후보(6편 이후) |

## 4. 선정과 이유

### 4편(01-06 화 19:00): 「시베리아 안쪽은 왜 아무도 못 들어갈까」 → 폴더 `ep04_siberia/`
- 숫자 근거: 12월 해외에서 가장 많은 채널이 따라 붙은 틀(12곳 이상)이다. 그 틀 안에서 조회가 가장 큰 대상이 시베리아다(352만·223만, 두 언어에서 따로 터짐).
- 한국어 같은 질문 10만+가 0개다. 한국 첫 진입이다. 작은 채널 2곳이 3만대에서 멈췄는데, 리야 판단으로는 영상 질보다 채널이 작은 탓으로 본다.
- 벤치마킹 연결: 신비한 지식도서관이 같은 틀의 '아마존판'으로 53.5만을 냈다(12-27 조사표). 형식이 벤치마킹의 성공 편과 같다.
- 채널 칸: 자연·장소·극한 환경. 시베리아 '땅·추위·길' 이야기만 하고, 러시아 정치·역사(유배지 등)는 빼서 「왜냐하면」과 겹치지 않게 한다.
- 한국 연결: 남한의 약 130배인 땅, 서울 역대 최저 영하 23.1도 vs 영하 67.8도, 퉁구스카 피해 숲 = 서울의 3.5배.

### 5편(01-09 금 19:00): 「세계 어느 수족관도 못 키운 동물들, 왜 그럴까?」 → 폴더 `ep05_captivity/`
- 숫자 근거: 작은 채널(구독 2,180)이 평소의 1,458배를 냈다. 같은 달 큰 채널(9.8만)도 172만이 나왔다. 해외 2채널이 같은 질문으로 터졌다.
- 한국어: 목록형 10만+는 0개다. 보다의 백상아리 단독 편(179만)이 있으므로 백상아리는 다섯 꼭지 가운데 하나로만 다루고 제목·썸네일 주인공으로 쓰지 않는다.
- 벤치마킹 연결: 신비한 지식도서관에서 가장 잘 된 칸이 '바다·동물·왜'다(아마존 괴물 물고기 26.3만).
- 4편(장소)과 칸이 달라 연속으로 올려도 겹치지 않는다.
- 한국 연결: 울산 귀신고래 회유해면(천연기념물), 도쿄 수족관 참다랑어, 가족 수족관 나들이.

## 5. 리야 판정 (기획총괄 의견)

- **4편 시베리아: 추천.** 약점은 '러시아'라는 이름 때문에 정치 소재로 보일 수 있다는 점이다. 그래서 제목·썸네일에 '러시아'를 넣지 않고 '남한 130배 땅'과 '영하 67도'로 간다.
- **5편 수족관 동물: 조건부 추천.** 조건은 두 가지다.
  - ① 백상아리를 주인공으로 쓰지 않는다. 한국에서 이미 179만이 나온 질문이라서다.
  - ② 동물 학대 논쟁 쪽으로 기울지 않게, '왜 못 키우나'라는 과학 질문으로 끝까지 간다.
  - 별로인 부분: 사올라는 사진이 거의 없다. 그래서 그림(AI 재현) 비중이 커진다. 대안으로 1~2장에서 자유 라이선스 실제 사진(백상아리·참다랑어·귀신고래)을 많이 쓴다.
- 일정: 3편이 01-06에 잡혀 있으면 4편과 겹친다(위 0장 ⚠). 리야가 정리해야 한다.

## 6. 다음 주 사냥 목록에 더할 채널

The Strangest Case(구독 274, 4,887배), Wildisme(66, 5,427배), Defiant Earth(158, 2,163배), Ferae(524), Wild Kingdom(2,180), BeyondTheGreen(9.82만, 같은 틀 4편 연속), NanDoc(1,060), Under The Steel(782), Blue Hunger(796), Factory Riddles(605, '쇠 속에서 휘는 구멍' 31.4만·519배·12-30), Tp Dossier(355).
