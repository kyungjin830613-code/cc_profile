# 한국 쇼츠 터진 채널 조사 (12-28)

사장님 원문(리야 전달): "그리고 지금 카테고리를 정확하게 나눠. 뭐 해외 쇼츠, 그 다음에 연예인 다루는 쇼츠, 그 다음에 영화 드라마 짜집기, 그리고 동물, 뭐 동물은 이제 있으니까 다른 걸로 정치, 그 다음에 뭐 인물, 해외 감동, 지금 잘 터지는 조회수 막 100만씩 나오고 이런 채널들을 최대한 수집해. 그렇게 해서 우리 채널에 적용한다. 프리셋, 템플릿. 일단은 3개만 먼저 쇼핑 쇼츠 스킬로 만들어 봐."

## 요약
- 조사한 채널: 검색으로 찾은 후보 **416곳**(쇼츠 목록 확인) → 최근 2주 안에 쇼츠를 올린 **189곳**의 최근 쇼츠 20편 조회수를 하나씩 받음 → 아래 표에 **75곳**(6칸) + 칸 밖 참고 5곳.
- 방법: yt-dlp로 유튜브 검색(칸마다 13~15개 검색어, 검색어마다 80~100편) → 채널의 /shorts 최근 20편 조회수·날짜·구독을 한 편씩 받음. 크롬은 쓰지 않음.
- 기준일 2026-12-28. '최근30일 쇼츠'는 최근 20편 중 30일 안에 올린 수(20+는 20편 넘음). '중앙값'은 최근 20편 조회 중앙값.
- **픽셀링 분석 결과: 못 찾음.** `D:\Pixeling_Work`, `D:\Pixeling-work`, `D:\Pixeling_결과`에 12-26 뒤로 새 결과 파일이 없고, 앱 데이터 폴더(`AppData\Local\PixelingDesktop`)에는 업데이트 파일뿐. 픽셀링 앱 화면은 열지 않았다(크롬·앱 조작 금지). 사장님이 픽셀링 채팅에 받은 답이 있으면 그 채팅에서 확인 필요.
- 한계: 유튜브 검색은 관련도 순이라 방송사·연예기획사 공식 채널이 많이 섞여 사람이 칸을 다시 나눴다. 방송사 공식 채널은 '참고용'으로 표시.

## 3채널 후보 (점수)

점수는 칸마다 1~5점, 합계 20점.
- 조회: 개인 재편집 채널의 중앙값 수준
- 경쟁(높을수록 덜 붐빔)
- 도구: 바코드랩 해외 쇼츠 스킬 4템플릿(대사·해외 반응·해설·해설과 대사), 쇼핑쇼츠 템플릿 119개와 맞는 정도
- 원본: 매일 원본을 구할 수 있는지

| 칸 | 조회 | 경쟁 | 도구 | 원본 | 합계 | 이미 하는 채널과 겹침 | 맞는 쇼핑쇼츠 템플릿 · 바코드랩 |
|---|---|---|---|---|---|---|---|
| **해외 쇼츠** | 4 (eyeplace 12만, SOONIGROUP 7만, 밈아카이브 4.6만) | 4 (보통) | 5 | 5 (틱톡·인스타·레딧 매일) | **18** | 동물 소재는 왜이러쥬와 겹침 → 동물 빼고 | 052 해외 이슈 · 053 중국 신기한 현장 · 092 신기한 TOP5 · 090 웃긴 영상 TOP5 · 014 관중 반응 / 바코드랩 '대사'·'해외 반응' |
| **해외 감동** | 4 (슈니코리아 14.6만, 한국뷰티패치 7만, K-Anthropology 6.6만) | 3 (작은 채널이 많지만 1천~2만 구독으로도 터짐) | 5 | 4 (해외 방송·연설·SNS) | **16** | 기존 해외반응 3채널과 결이 가까움 → '해외 인물의 한국 발언 + 감동' 전용으로 차별 | 086 감동 실화 · 088 착한 사람 미담 · 054 일본 화제 / 바코드랩 '해외 반응'·'해설과 대사' |
| **정치** | 5 (상위 15곳 중앙값 3만~16만, 100만 영상 많음) | 1 (과열, 편 가르기) | 4 | 5 (국회방송 매일) | **15** | 없음 | 048 국감 발언 · 050 청문회 명장면 · 049 정치 말말말 |
| 연예인 | 3 (재편집 채널 1~3.5만) | 2 (과열, 방송사 공식이 같은 클립 올림) | 4 | 4 | 13 | **진심한컷(연예 비하인드)과 겹침** | 041 연예인 근황 · 047 아이돌 비하인드 · 094 근황 뉴스 자막형 · 084 예능 명장면 |
| 인물 | 2 (악인전 25만 빼면 0.5~2.7만) | 4 (낮음) | 4 | 3 | 13 | 없음 | 072 실제 사건 다큐 · 073 역사 실화 · 032 회장님 근황 · 013 스포츠 기록 경신 |
| 영화·드라마 짜깁기 | 4 (AWAKE 34만, 삐맨 13만, Alien farmer 1,450만) | 3 | 3 | 2 (방송·영화사 저작권 신고 위험 큼) | 12 | 진심한컷과 일부 겹침 | 080 드라마 비하인드 · 081 드라마 명장면 · 082 영화 비하인드 · 083 영화 캐스팅 썰 |

### 추천 1~3위
1. **해외 쇼츠** — 벤치마킹 **아이플레이스 eyeplace**(@eyeplace, 구독 4.3만, 중앙값 11.9만, 한 편 419만). 해외 원본 + 순위형. 바코드랩 '대사'·'해외 반응'과 쇼핑쇼츠 092·052로 바로 만든다.
2. **해외 감동** — 벤치마킹 **슈니코리아**(@슈니코리아, 구독 10만, 중앙값 14.6만). 해외 유명인·대학생이 한국을 말하는 원본 + 한글 자막.
3. **정치** — 벤치마킹 **후니 정치송**(@얼씨구정치판, 구독 1.8만인데 중앙값 11.5만, 최근 83만). 국회 원본 소리 그대로 + 짧은 해설. 과열 칸이라 **한쪽 편을 들지 않는 '국회 명장면'**(048·050, 양쪽 발언 균형)으로 차별한다. 대신 편 가르기 채널보다 조회가 낮을 수 있다.

### 칸마다 벤치마킹 1곳
| 칸 | 벤치마킹 | 이유 |
|---|---|---|
| 해외 쇼츠 | 아이플레이스 eyeplace | 작은 채널(4.3만)이 매일 올리며 중앙값 12만 |
| 해외 감동 | 슈니코리아 | 중앙값 14.6만, 해외 원본 + 자막 구조가 단순 |
| 정치 | 후니 정치송 | 1.8만 구독으로 중앙값 11.5만, 국회 원본 위주 |
| 연예인 | Issue for today(@털어드림) | 방송·SNS 화면 + 나레이션, 월 20편 이상, 중앙값 3.5만 |
| 인물 | 악인전 - 인물소개 | 뉴스 화면 + 나레이션, 중앙값 25만 |
| 영화·드라마 짜깁기 | 짧은명언:AWAKE | 장면 + 명대사 자막, 중앙값 34만 |

## 칸별 채널 표

### 해외 쇼츠 (11곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [아이플레이스 eyeplace](https://www.youtube.com/channel/UCUWroO9uFDyFadJgKtfDlvA) @eyeplace | 4.3만 | 20+ | 11.9만 | [419.4만](https://www.youtube.com/shorts/_0SdGJmKkLg) | 해외 원본 재편집(세계 장소 TOP5, 랭킹) | 보통: 구독 4만인데 중앙값 12만, 한 편 419만. 비슷한 '세계 장소' 랭킹 채널은 적음 |
| [SOONIGROUP [수니그룹]](https://www.youtube.com/channel/UCO_HUi1SA_FoWMa-Zo3RHKg) @SOONIGROUP | 62만 | 20+ | 7.4만 | [639.3만](https://www.youtube.com/shorts/Qy4fWxFPIXg) | 해외 원본 재편집(해외 오디션·연주) | 보통: 한 달 20편 이상, 최근 30일 639만 회 영상 |
| [밈아카이브](https://www.youtube.com/channel/UC10vnzENriWAkSf3tOZo1tQ) @MEME_ArchiveTV | 3.9만 | 20+ | 4.6만 | [20.2만](https://www.youtube.com/shorts/m4gePLFLHBw) | 해외 원본 재편집(해외 밈 + 댓글 번역) | 보통: 구독 3.9만, 매일 올리고 중앙값 4.6만. 같은 형식(Xavier 댓글) 반복 시리즈 |
| [바다건너뷰](https://www.youtube.com/channel/UCbnVqQBYQX3c77V80o_6anA) @바다건너뷰 | 1,760 | 20+ | 3.5만 | [33만](https://www.youtube.com/shorts/4NqOcrHSsnc) | 해외 원본 재편집(미국 진돗개 영상 + 해외반응) | 낮음: 구독 1,760인데 중앙값 3.5만, 최근 33만. 새 채널이 바로 터짐. 동물이라 왜이러쥬와 결이 겹침 |
| [KLDH](https://www.youtube.com/channel/UC2qVOOz13xLXHaw9yW-aMXQ) @kldh10 | 35.8만 | 20+ | 2.9만 | [53.8만](https://www.youtube.com/shorts/E_03x2TxmJA) | 해외 원본 재편집(해외 축구 명장면) | 보통: 중앙값 2.9만, 최근 54만. 축구 클립은 중계권 신고 위험 |
| [DALDAL UNIVERSE](https://www.youtube.com/channel/UC8gfmaS0FWQlyEErd80sTQA) @DALDAL_universe | 3.1만 | 6 | 27.7만 | [30.2만](https://www.youtube.com/shorts/pfvc-1XM-Jg) | 직접 촬영·편집(외국 vs 한국 비교) | 낮음: 구독 3.1만, 중앙값 27.7만(월 6편) |
| [Youtube legend](https://www.youtube.com/channel/UCHXwyC13H2KN0tiqNYvtjKw) @유튜브레전드 | 7.1만 | 20+ | 6,167 | [10.4만](https://www.youtube.com/shorts/xxRRwL5d1b0) | 해외 원본 재편집(사고·레전드 모음) | 보통: 중앙값 6천으로 낮지만 최근 10만 회. 사고 모음 채널은 흔함 |
| [중국어로 [路]](https://www.youtube.com/channel/UCxV6HwAqpzkAN1J2s9LolgQ) @china_news | 48.3만 | 20+ | 4,805 | [12.1만](https://www.youtube.com/shorts/cHZ1-yXvIoU) | 해외 원본 재편집(중국 현지 영상 + 해설) | 낮음: 중앙값 4.8천, 최근 12만. 중국 현지 소재는 경쟁 적음 |
| [히스토리](https://www.youtube.com/channel/UCRLM0MWS7m8vXzQ_5z2e7fA) @historykorea | 96.8만 | 20+ | 4,554 | [9.6만](https://www.youtube.com/shorts/iMW1Thb8FVE) | 해외 원본 재편집(해외 미스터리·역사) | 보통: 구독 97만, 중앙값 4.6천 |
| [1frame](https://www.youtube.com/channel/UCm9mc1pB9jtEvGiWJYowJyQ) @일프레임 | 25.2만 | 2 | 2만 | [2만](https://www.youtube.com/shorts/bKtgM5OdqLY) | 직접 촬영(외국인과 한국 체험) | 보통: 중앙값 2만, 월 2편 |
| [iGoBart](https://www.youtube.com/channel/UCwuLoOntr78Ab37BuntMWEg) @iGoBart | 28만 | 10 | 1.3만 | [5.2만](https://www.youtube.com/shorts/yQM4Tv9wrIQ) | 직접 촬영(해외 탐험, 영어) | 낮음: 중앙값 1.3만 |

### 연예인 (12곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [아이돌월드](https://www.youtube.com/channel/UCG-Q2GNiSzEps0kDzCFq_JQ) @아이돌_월드 | 2.4만 | 12 | 75.2만 | [248.1만](https://www.youtube.com/shorts/K_Sgzk4VNTY) | 원본 종류 미확인(아이돌 소재 상황 쇼츠) | 보통: 구독 2.4만인데 중앙값 75만, 최근 248만 |
| [개과천선 서인영](https://www.youtube.com/channel/UCAMGWbOnDd9dpAK7BO0Wftw) @newcinderella_elly | 100만 | 10 | 30.4만 | [103.9만](https://www.youtube.com/shorts/RXJ_xy6wEi4) | 본인 출연·직접 촬영 | 과열: 본인 채널이라 따라 할 수 없음. 중앙값 30만 |
| [Issue for today](https://www.youtube.com/channel/UCfrO3ZMC-rOThB-NSxfGjTQ) @털어드림 | 17.2만 | 20+ | 3.5만 | [50.4만](https://www.youtube.com/shorts/StkT9Ucb_kQ) | 방송·SNS 화면 재편집 + 나레이션(연예 이슈) | 과열: 구독 17만, 월 20편 이상, 중앙값 3.5만, 최근 50만. 진심한컷과 칸이 겹침 |
| [리스팩트 이진호](https://www.youtube.com/channel/UCbp1HhKUDmeI6enMXUxtgrg) @Behind_Master | 64.8만 | 2 | 13.9만 | [11.7만](https://www.youtube.com/shorts/9EpSRTLk7hU) | 본인 출연(연예 이슈 해설) | 과열: 중앙값 14만, 쇼츠는 월 2편 |
| [901K](https://www.youtube.com/channel/UCtxgoIuaAaOowq0w-2MCaJg) @GuGongIlK | 33.7만 | 18 | 2.2만 | [78.3만](https://www.youtube.com/shorts/ZGOC27-mfoQ) | 방송 무대 재편집(레전드 무대) | 과열: 중앙값 2.2만, 최근 78만 |
| [웃긴 테레비](https://www.youtube.com/channel/UCWc1upxyUQFWByte08HTGLA) @웃긴테레비 | 56.4만 | 20+ | 1.5만 | [23.4만](https://www.youtube.com/shorts/jj3CoJsqGW4) | 예능 클립 재편집 | 과열: 중앙값 1.5만, 최근 23만. 방송사 공식 클립과 경쟁 |
| [왜그랭](https://www.youtube.com/channel/UCdJEFiuruutP-w893z_lx_Q) @why_gr | 7만 | 20+ | 1.1만 | [7.5만](https://www.youtube.com/shorts/kSz6V1ItIcY) | 방송 클립 재편집(아이돌 정보) | 과열: 중앙값 1.1만 |
| [나마비루 NAMABEER](https://www.youtube.com/channel/UCwCf1ZUVfJ7OBn6RuWn8bhA) @namabeer_ | 9.7만 | 6 | 1.4만 | [1.1만](https://www.youtube.com/shorts/2mL03SYtFxM) | 일본 연예 뉴스 재편집 | 낮음: 중앙값 1.4만. 일본 연예 칸은 비어 있음 |
| [THE(그)시절](https://www.youtube.com/channel/UCzO95oyHE3QNk3eWnOjcY8Q) @trotjoha | 6.7만 | 14 | 2.9만 | [32.5만](https://www.youtube.com/shorts/HkN_1I9ME7Y) | 방송 클립 재편집(가요 레전드 랭킹) | 보통: 중앙값 2.9만, 최근 33만 |
| [엠픽쓰리 MPICK3](https://www.youtube.com/channel/UCN-F1myCRkQ1kygS_QmlsPw) @mpickthree | 13.9만 | 20+ | 1.4만 | [212.2만](https://www.youtube.com/shorts/dPnp1kyEVMU) | 방송 클립 재편집(복면가왕 등) | 과열: 중앙값 1.4만, 한 편 212만 |
| [픽잇 :Pick it](https://www.youtube.com/channel/UC-oZBYC-XXCMde-13YjyD2g) @_pickit | 34.2만 | 2 | 7.5만 | [1.2만](https://www.youtube.com/shorts/t_RFLu7CQ-g) | 방송사 공식 클립 | 과열: 참고용(방송사) |
| [SBS Running Man](https://www.youtube.com/channel/UCaKod3X1Tn4c7Ci0iUKcvzQ) @SBSRunningMan | 336만 | 12 | 27.4만 | [176.8만](https://www.youtube.com/shorts/7uvsGIWOGV8) | 방송사 공식 | 과열: 참고용(방송사). 중앙값 27만 |

### 영화·드라마 짜깁기 (13곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [Alien farmer](https://www.youtube.com/channel/UCZsEnOEGCtVtiXvGvRAW_xQ) @Alien_farmer | 110만 | 2 | 1450.2만 | [467.6만](https://www.youtube.com/shorts/Z4175FzEM0o) | 애니 원본 짜깁기(1분 요약) | 보통: 중앙값 1,450만(최근 월 2편), 최근 467만. 애니 저작권 신고 위험 큼 |
| [짧은명언:AWAKE](https://www.youtube.com/channel/UCAAm3QOeNcHmSa2C1V-Tu1w) @짧은명언AWAKE | 22.9만 | 16 | 34.4만 | [204.9만](https://www.youtube.com/shorts/Ny0Q7TVkne4) | 영화·드라마·스포츠 장면 + 명대사 자막 | 보통: 구독 23만, 중앙값 34만, 최근 205만 |
| [B Man 삐맨](https://www.youtube.com/channel/UCxlv4aOnrRTXMRSL8bVJqEw)  | 120만 | 20+ | 13만 | [203.5만](https://www.youtube.com/shorts/_upYWPHf1F4) | 예고편·영화 장면 재편집(신작 소식) | 보통: 구독 120만, 중앙값 13만, 최근 203만 |
| [미슐랭드라마가이드](https://www.youtube.com/channel/UCwh1EMeXAer2LNKIV3_nRkA) @drama-michelin | 9.2만 | 20+ | 7.4만 | [37.3만](https://www.youtube.com/shorts/ppdm78ntf04) | 애니·드라마 장면 짜깁기 | 보통: 구독 9.2만, 중앙값 7.4만 |
| [지무비 : G Movie](https://www.youtube.com/channel/UCaHGOzOyeYzLQeKsVkfLEGA) @지무비 | 420만 | 20+ | 4.3만 | [179만](https://www.youtube.com/shorts/Yn7wa1_J4Ww) | 영화 장면 + 본인 나레이션 | 과열: 구독 420만, 중앙값 4.3만 |
| [OTT : K-drama Review](https://www.youtube.com/channel/UCA7TUSbnsi0CiWSmfuGShww) @오티티 | 37.8만 | 13 | 3.5만 | [62.9만](https://www.youtube.com/shorts/hCNaSEV1bTM) | 드라마 장면 짜깁기 + 자막 | 과열: 중앙값 3.5만, 최근 63만 |
| [카랑Karang](https://www.youtube.com/channel/UCcfz-8gGDYJfaRHYD7kkQpw) @karang | 104만 | 20+ | 2.9만 | [33.3만](https://www.youtube.com/shorts/LRYfFKO0hnQ) | 드라마 장면 짜깁기 | 과열: 구독 104만, 중앙값 2.9만 |
| [쭈머 : Zoom](https://www.youtube.com/channel/UC81yvAZbv7O5YBJkHLcEN1g)  | 8.8만 | 3 | 5.4만 | [3.4만](https://www.youtube.com/shorts/g5JLzDIRnhM) | 영화(해리포터) 장면 짜깁기 | 보통: 중앙값 5.4만 |
| [조은영화](https://www.youtube.com/channel/UCavEQSjoOdchXlhSd27hjeQ) @good_movie1116 | 20.6만 | 2 | 1.1만 | [94.2만](https://www.youtube.com/shorts/34wDTqq0Z90) | 영화·드라마 장면 짜깁기 | 보통: 중앙값 1만, 최근 94만 |
| [리뷰 봐야지](https://www.youtube.com/channel/UC0Urb8B5andfbxzHOtQy6rA) @REVIEWVoyage | 28.6만 | 20+ | 1만 | [18.2만](https://www.youtube.com/shorts/Ic6AP4dhsf4) | 드라마 장면 짜깁기 | 과열: 중앙값 1만 |
| [무비콕 (Movie cok)](https://www.youtube.com/channel/UC4ibvKUxGFpuCkwRu8B_ong) @moviecok | 16.9만 | 20+ | 8,420 | [26.5만](https://www.youtube.com/shorts/vA48lEf9OBo) | 드라마 장면 짜깁기 | 과열: 중앙값 8천, 최근 26만 |
| [About time](https://www.youtube.com/channel/UCxn_EHVOJnrEJBZY2p3E6Sg) @About_time | 127만 | 18 | 8,683 | [7.7만](https://www.youtube.com/shorts/D4SYgDvvwTU) | 영화 장면 짜깁기 | 과열: 구독 127만, 중앙값 8.7천 |
| [에이아이드라마](https://www.youtube.com/channel/UCsLNgBA1QPWgjhaQZ0PKkfw) @AIDRAMA-0912 | 3만 | 20+ | 9,924 | [2.1만](https://www.youtube.com/shorts/4LskYPYvs0c) | AI 제작 숏드라마 | 낮음: 중앙값 1만 |

### 정치 (16곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [잼프꼭연임](https://www.youtube.com/channel/UC0u7H59NADBKTRQYcAhSijg) @잼프꼭연임 | 10.3만 | 20+ | 15.7만 | [95.4만](https://www.youtube.com/shorts/mToTzrKpRtU) | 국회·뉴스 원본 재편집(친여) | 과열: 중앙값 15.7만, 최근 95만 |
| [오늘의 1분 정치](https://www.youtube.com/channel/UC2sevFwZhNrJrpD2FmJZYug) @오늘의1분정치 | 20.9만 | 20+ | 12.1만 | [103만](https://www.youtube.com/shorts/1E-256q-tTA) | 국회·방송 원본 재편집 | 과열: 중앙값 12만, 최근 103만 |
| [후니 정치송](https://www.youtube.com/channel/UCDOLhH4Da186o0Uk1KMa9vw) @얼씨구정치판 | 1.8만 | 8 | 11.5만 | [82.9만](https://www.youtube.com/shorts/RydH2EQSOqw) | 국회 원본 재편집 | 과열: 구독 1.8만인데 중앙값 11.5만, 최근 83만 |
| [대한의목소리](https://www.youtube.com/channel/UCXcpmcQ9KD0UAEFNiz6hVhw) @대한의목소리 | 15만 | 20+ | 10.9만 | [115만](https://www.youtube.com/shorts/LBh06MC8lX8) | 집회·연설 원본 재편집(친야) | 과열: 중앙값 10.9만, 최근 115만 |
| [잼프사이다](https://www.youtube.com/channel/UCQ4b7QkDjbh8ul6pNwkO9yg) @잼프사이다 | 7.1만 | 20+ | 10.3만 | [96.6만](https://www.youtube.com/shorts/MDQvIfVwWxU) | 국회·뉴스 원본 재편집(친여) | 과열: 구독 7만, 중앙값 10.3만, 최근 97만 |
| [정치한줄](https://www.youtube.com/channel/UCmIkCA5iIRptujpc4J_vhaQ) @정치한줄s | 29.4만 | 20+ | 10.3만 | [79.2만](https://www.youtube.com/shorts/12DCmmuK2W0) | 뉴스 원본 재편집 | 과열: 중앙값 10.3만, 최근 79만 |
| [Briefing Korea](https://www.youtube.com/channel/UCou5GEHyk2z7oQ8xLUzU-bg) @브리핑코리아 | 16.2만 | 20+ | 9만 | [56.4만](https://www.youtube.com/shorts/id5RJGFpuCM) | 뉴스·연설 원본 재편집 | 과열: 중앙값 9만 |
| [마이크켜졌다](https://www.youtube.com/channel/UCky8z9XuF7vYJN-0RpFMw8Q) @마이크켜졌다 | 1.3만 | 20+ | 8.1만 | [22.5만](https://www.youtube.com/shorts/7wkpmQl3Je4) | 국회 원본 재편집 | 과열: 구독 1.3만, 중앙값 8.1만 |
| [표현의자유](https://www.youtube.com/channel/UC2W_rkgLeh1ZNoMQQse_0Lg) @표현의자유TV | 19.9만 | 20+ | 6.2만 | [30.8만](https://www.youtube.com/shorts/VUt8Ey9-NOg) | 집회·연설 원본 재편집 | 과열: 중앙값 6.2만 |
| [1분컷 K-이슈](https://www.youtube.com/channel/UC79_XHG4OI6h7bpDsjdBhlw) @1분컷K-이슈 | 19.4만 | 16 | 5.6만 | [230.1만](https://www.youtube.com/shorts/WvTiP1BIn0U) | 국회·집회 원본 재편집 | 과열: 중앙값 5.6만, 최근 230만 |
| [더불어까봄](https://www.youtube.com/channel/UCQhgBbvLNSSNeIH6ya1qCCw) @더불어까봄 | 2.8만 | 20+ | 5.2만 | [168.5만](https://www.youtube.com/shorts/32Se76kqsHg) | 국회 원본 재편집(풍자) | 과열: 구독 2.8만, 중앙값 5.2만, 최근 168만 |
| [나라꼴 연구소](https://www.youtube.com/channel/UCLs2XXB9HNgpKigr-_OnLgg) @나라꼴연구소 | 2만 | 20+ | 5.6만 | [20.4만](https://www.youtube.com/shorts/TUI6u3zni_U) | 뉴스 원본 + 나레이션 | 과열: 중앙값 5.6만 |
| [88정치](https://www.youtube.com/channel/UCQBNXFX3bCsNn6KyFQ-4gTw) @88정치 | 5.3만 | 20+ | 4.9만 | [62.6만](https://www.youtube.com/shorts/agq7wO8C3og) | 방송 원본 재편집 | 과열: 중앙값 4.9만, 최근 63만 |
| [요이땅](https://www.youtube.com/channel/UCT2YGoG7x96rgQQXUvs852Q) @요2땅 | 1.3만 | 15 | 4.5만 | [48만](https://www.youtube.com/shorts/lKA6tc06P0k) | 국회 원본 재편집 | 과열: 구독 1.3만, 중앙값 4.5만 |
| [오늘 왜](https://www.youtube.com/channel/UCMycB1bTknEqLDAaqpZfdYg) @오늘-왜 | 8.3만 | 20+ | 3.2만 | [43.5만](https://www.youtube.com/shorts/9zXXAQoZqk8) | 국회 원본 재편집 | 과열: 중앙값 3.2만 |
| [엠키타카 MKTK](https://www.youtube.com/channel/UCGbkN-3JpOct4KuEv59NF0Q) @MBCGN_TV | 110만 | 20+ | 2.6만 | [173.7만](https://www.youtube.com/shorts/Ffeh4N0NOM0) | 방송사(MBC경남) 공식 | 과열: 참고용. 최근 174만 |

### 인물 (10곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [악인전 - 인물소개](https://www.youtube.com/channel/UC9Mtqqw9-UGWxB5mh6Ar_2A) @dkrdlswjs | 34.7만 | 9 | 24.9만 | [44.5만](https://www.youtube.com/shorts/OSgrCwGPa7s) | 뉴스·방송 화면 + 나레이션(사건 인물) | 보통: 구독 35만, 중앙값 25만, 최근 44만 |
| [Life Secret](https://www.youtube.com/channel/UC7BzM0dLCc9jGrg0Qew1_SQ) @라이프시크릿 | 33.7만 | 18 | 2.5만 | [101.8만](https://www.youtube.com/shorts/EAxpWqN3GpY) | 경기 영상 + 나레이션(스포츠 인물) | 낮음: 중앙값 2.5만, 최근 102만 |
| [그것이 알고싶다](https://www.youtube.com/channel/UC_U34UlsS9Mp5ZgvsEA7irw) @sbstruth | 195만 | 11 | 4만 | [9.9만](https://www.youtube.com/shorts/WMsa0IzXFAQ) | 방송사 공식 | 보통: 참고용. 중앙값 4만 |
| [교양만두](https://www.youtube.com/channel/UC1-lwASmWqqU1V_WLNIRALw) @smartmandoo | 114만 | 5 | 2.7만 | [1.2만](https://www.youtube.com/shorts/AxCZ0u4oRmM) | 자체 애니메이션(인물·지식) | 낮음: 중앙값 2.7만 |
| [DOCTORFRIENDS](https://www.youtube.com/channel/UCVfLNEch9YxD4tX1L-crkMQ) @닥터프렌즈 | 143만 | 7 | 1.8만 | [6.3만](https://www.youtube.com/shorts/y1uft5W9bFI) | 본인 출연 | 낮음: 중앙값 1.8만 |
| [케바케: 억지로 독서 클럽](https://www.youtube.com/channel/UCBOs39Wu6lwfnT0IeJGyYWA) @억독클 | 42.7만 | 20+ | 5,023 | [14.6만](https://www.youtube.com/shorts/bgs9VsEr17M) | 자체 제작(인물·책) | 낮음: 중앙값 5천, 최근 15만 |
| [사건반장](https://www.youtube.com/channel/UCFg8jw3ZIK50CW0G2P_13cA) @sabanfam | 44.1만 | 20+ | 5,336 | [2.4만](https://www.youtube.com/shorts/DfZm1_SIDXA) | 방송사 공식(사건 인물) | 보통: 참고용 |
| [한스푼사연](https://www.youtube.com/channel/UCVKVFNCupLzZUmqEppAx9WQ) @한스푼사연 | 5,040 | 20+ | 3,067 | [27.8만](https://www.youtube.com/shorts/a9pBUjRPous) | AI 그림·사진 + 나레이션(실화 인물 사연) | 낮음: 구독 5천, 최근 28만 |
| [Success Storie](https://www.youtube.com/channel/UCuV7tHJntXmXjIhbuYgFgsQ) @success.storie | 13만 | 20+ | 2,947 | [14.6만](https://www.youtube.com/shorts/ihI17FDMMCQ) | 인터뷰 원본 재편집(성공 인물) | 낮음: 최근 15만 |
| [잇츠_에이아이 (IT's AI)](https://www.youtube.com/channel/UCz_aONNST4oE4wkQB2bmm1A) @itsA_I | 8,330 | 20+ | 4,128 | [1.6만](https://www.youtube.com/shorts/Eik5Fe2kLW0) | AI(유명인 목소리 커버) | 낮음: 중앙값 4천 |

### 해외 감동 (13곳)

| 채널 | 구독 | 최근30일 쇼츠 | 최근20편 중앙값 | 최근30일 최고(주소·조회) | 원본 출처 | 경쟁도·근거 |
|---|---|---|---|---|---|---|
| [슈니코리아](https://www.youtube.com/channel/UCF4CpeDs5HG-76gVKY8RGqg) @슈니코리아 | 10.3만 | 20+ | 14.6만 | [58.3만](https://www.youtube.com/shorts/2KIUvC2rCFA) | 해외 원본 재편집(외국인 한국 발언 + 자막) | 보통: 구독 10만, 중앙값 14.6만, 최근 58만 |
| [한국뷰티패치](https://www.youtube.com/channel/UC5HL79X5noCwI9NMu87O7PA) @한국뷰티패치 | 3,810 | 20+ | 7만 | [54.9만](https://www.youtube.com/shorts/knzMBTbHDUY) | 해외 원본 재편집(외국인 K뷰티 반응) | 보통: 구독 3,810인데 중앙값 7만, 최근 55만 |
| [K-Anthropology](https://www.youtube.com/channel/UCN-26qvtZdUHc5dEzUVTUfg) @K인류학 | 2.1만 | 20+ | 6.6만 | [43.3만](https://www.youtube.com/shorts/CR06N3OlPVs) | 해외 원본 재편집 + 나레이션(해외에서 화제) | 보통: 구독 2.1만, 중앙값 6.6만, 최근 43만 |
| [행복하자](https://www.youtube.com/channel/UCQhKgP8Xg5aEPkKEPB6tYig) @행복하자-c9n | 1.3만 | 20+ | 4.1만 | [23.2만](https://www.youtube.com/shorts/2Qft783X9C0) | 해외 원본 재편집(해외 정상·유명인의 한국 발언) | 보통: 구독 1.3만, 중앙값 4.1만, 최근 23만 |
| [국뽕일보](https://www.youtube.com/channel/UC3C4u8VnnrggbeSBzmxe0sw) @국뽕일보1 | 2.6만 | 20+ | 2.9만 | [38.2만](https://www.youtube.com/shorts/Ct7G5EiTWkI) | 해외 원본 재편집 | 보통: 중앙값 2.9만, 최근 38만 |
| [American-Made Joseph](https://www.youtube.com/channel/UCyWqsP4h4mVfhcEdqPIvduw) @mijaejoseph | 6.8만 | 17 | 1.8만 | [9.8만](https://www.youtube.com/shorts/GpCx360XUKw) | 본인 출연(미국인) | 낮음: 중앙값 1.8만 |
| [반응직구](https://www.youtube.com/channel/UC_MiZ_C6hBfhhJALdazRO3w) @반응직구 | 2,100 | 20+ | 9,717 | [25.4만](https://www.youtube.com/shorts/yh8gBz8ca4c) | 해외 원본 재편집(해외반응) | 보통: 구독 2,100, 중앙값 1만, 최근 25만 |
| [요즘한줍](https://www.youtube.com/channel/UCqjbHxuoRwjyFnW8MGncwhg) @요즘한줍 | 972 | 20+ | 8,213 | [10.9만](https://www.youtube.com/shorts/XjjdhfEbLnA) | 해외 원본 재편집(해외반응) | 보통: 구독 972, 중앙값 8천, 최근 11만 |
| [코리아줌](https://www.youtube.com/channel/UCxetuyDAPJiunIV8lKiL9zg) @코리아줌 | 6,900 | 20+ | 7,751 | [13.5만](https://www.youtube.com/shorts/1Zc9lugasXo) | 해외 원본 재편집 | 보통: 중앙값 7.8천, 최근 13만 |
| [한국에 꽂히다](https://www.youtube.com/channel/UCWqKV1ojGaPCCSs5YI-1YNg) @HookedOnKoreaTV | 1,600 | 20+ | 5,782 | [30.4만](https://www.youtube.com/shorts/NoTu7ygO2Ks) | 해외 원본 재편집 | 보통: 구독 1,600, 최근 30만 |
| [우파특파원](https://www.youtube.com/channel/UCyZqKMgG5vMNze0dg4dIgkg)  | 8,730 | 20+ | 7,660 | [17.1만](https://www.youtube.com/shorts/kFoDg6kMYAc) | 해외 원본 재편집(해외반응·정치 섞임) | 보통: 구독 8,730, 중앙값 7.7천, 최근 17만 |
| [라이징 코리아](https://www.youtube.com/channel/UC57ky1WjIW0nDgcsHiXWYrA) @라이징코리아-b1e | 907 | 20+ | 1,745 | [5.2만](https://www.youtube.com/shorts/oy5haffhc1g) | 해외 원본 재편집 | 보통: 구독 907, 최근 5만 |
| [감동괜찮아](https://www.youtube.com/channel/UCMVJWd3wmbQkTsZniUKaKAA) @감동괜찮아 | 8,780 | 11 | 65 | [1,259](https://www.youtube.com/shorts/Zkv80RkN4KA) | AI 그림 + 나레이션(해외 감동 사연) | 낮음: 중앙값 65로 실패 사례 |

### 칸 밖 참고 (6칸에 안 맞지만 크게 터지는 형식)

| 채널 | 구독 | 최근30일 쇼츠 | 중앙값 | 최근30일 최고 | 형식 | 메모 |
|---|---|---|---|---|---|---|
| [낭만박상환](https://www.youtube.com/channel/UC6yEsiYQjnLve24g34lVa1w) | 125만 | 20+ | 95.6만 | [314.7만](https://www.youtube.com/shorts/T2YR0C3p4c8) | AI 상상 영상('~하면 어떻게 될까') | 중앙값 96만, 최근 315만 |
| [철멍뭉](https://www.youtube.com/channel/UCh9Hs6LCnksZbSs2SqSdfqg) | 71만 | 3 | 21.7만 | [48.2만](https://www.youtube.com/shorts/K5PpFqeSBC4) | AI 상상 영상(이상한 마을) | 중앙값 22만 |
| [재훍 영상툰](https://www.youtube.com/channel/UC3zQwS0Ioduks5DqvMWFd5Q) | 115만 | 4 | 177.6만 | [483.5만](https://www.youtube.com/shorts/c_cvkRjJJQU) | 라디오 썰 애니메이션 | 중앙값 178만 |
| [사내뷰공업 beautyfool](https://www.youtube.com/channel/UCeS6R89S32mSOxTNoEqrN7g) | 127만 | 16 | 71.5만 | [367.9만](https://www.youtube.com/shorts/k8Y8xktm00Y) | 공감 애니메이션 | 중앙값 71만, 최근 368만 |
| [JJALTOON](https://www.youtube.com/channel/UCszFjh7CEfwDb7UUGb4RzCQ) | 325만 | 14 | 46.1만 | [172.3만](https://www.youtube.com/shorts/tMTJfiLyHg0) | 공감 애니메이션 | 중앙값 46만 |

## 시험 쇼츠 3편
쇼핑쇼츠 스킬(`shorts.py make/qc`) 템플릿 그대로. 업로드 안 함. 결과 폴더 `D:\riya\쇼츠3채널\시험_1228\`, 원본 `D:\riya\쇼츠원본\1228\`(저장소에 안 올림). 설명란 출처는 `D:\riya\쇼츠3채널\시험_1228\출처_설명란.md`.

| # | 칸 | 템플릿 | 파일 | 길이 | qc | 첫 3초 |
|---|---|---|---|---|---|---|
| 1 | 해외 쇼츠 (벤치마킹 eyeplace) | 092 신기한 TOP5 | `1_해외쇼츠_092/out/해외쇼츠_092_중국풍경TOP5.mp4` | 29.9초 | 통과(남은 주의: 황산 원본 화질 낮음) | 장예 단샤 무지개 산 |
| 2 | 해외 감동 (벤치마킹 슈니코리아) | 086 감동 실화 | `2_해외감동_086/out/해외감동_086_군인아빠.mp4` | 32.5초 | 통과(주의 없음) | 아빠와 딸 포옹 "아빠 보고 싶었어" |
| 3 | 정치 (벤치마킹 후니 정치송) | 050 청문회 명장면 | `3_정치_050/out/정치_050_청문회.mp4` | 49.1초 | 통과(남은 주의: BBC 원본 608x1080 화질 낮음) | "과장이라고 자꾸 포장하지 마세요 / 거짓이라고요" |

- 출처: 1) 드론 영상 5개(Nicholas Tan·VistaLapse·Lunvo·Go China Freely·Huangshan_Travel), 2) NBC DFW 2026-12-18, 3) BBC News 코리아 2026-12-10.
- 2번은 슈니코리아식 '외국인의 한국 발언'이 아니라 해외 감동 뉴스형으로 만들었다. 슈니코리아 형식은 바코드랩 '해외 반응'·'해설과 대사' 템플릿이 더 맞다.
- 3번은 질의(진종오 의원)와 답변(한준호 후보자)을 원본 순서대로 함께 넣었다.
