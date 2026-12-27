# 2편 에베레스트: 장면 목록 SHOT_LIST (12-27, 반짝이 PC)

리야 전달 사장님 원문(12-27): "그래, 그러면 지금 뼈대를 픽셀링으로 하되 구글 플로우하고 섞어서 초반에 뭐 움직이는 영상, 그 다음에 스톡 화면, 알지? 스톡 영상, 뭐 에베레스트의 실제 사진이라든지 뭐 이런 것까지도 좀 섞어가지고 네가 지금 에베레스트를 소재로 먼저 만들었던 채널의 영상은 어떻게 만들었는지를 분석해서 2편은 한번 제대로 만들어줘."

- 도구 확정(리야): **픽셀링 Astra 뼈대 + Google Flow 움직이는 영상 + 스톡 영상 + 에베레스트 실제 사진.**
- 장면 번호·문장은 `SCRIPT_FULL.md`와 같다. 예상 초는 내레이션 글자 ÷ 310자/분 + 0.5초(소리가 그림을 이끈다 — 실제 길이는 TTS를 만든 뒤 그 문장 길이에 맞춘다).
- Flow 클립은 8초 이하로 만든다. 장면이 8초보다 길면 ① 같은 클립을 느리게 늘이지 말고 ② 클립 끝 프레임을 정지 그림으로 이어 천천히 확대하거나 ③ 픽셀링 그림 한 장을 뒤에 붙인다.
- 실제 사진은 노트북 `D:\riya\세계의왜\에베레스트\재료\`(라이선스 `재료\LICENSES.md`)에 받아 두었다. 저장소에는 넣지 않는다.
- 금지(모든 재료 공통): 화면 속 생성 글자·로고, 실존 인물 얼굴, 시신·쓰러진 몸 묘사, 피, 저작권 보도 사진. 글자·숫자는 편집 자막으로만 얹는다.

## 1. 재료 비율 (예상 초 기준)

| 재료 | 예상 초 | 비율 | 목표(HIT_SCRIPT_ANALYSIS 4장) |
|---|---|---|---|
| 픽셀링 | 275 | 29% | 45% |
| Flow | 282 | 30% | 20% |
| 도해 | 307 | 32% | 15% |
| 사진 | 76 | 8% | 10% |
| 스톡 | 14 | 1% | 10% |
| 합계 | 954초 (약 15.9분) | | |

- 사진·스톡이 목표보다 적은 만큼, 아래 '대안' 칸의 사진·스톡을 픽셀링 장면 사이에 1~2초씩 끼워 채운다(특히 01장·02장·05장). 도해 장면 중 013·025·050은 실제 사진을 배경으로 깐다.

## 2. 장면별 목록

| 장면 | 재료 | 화면 | 내레이션 글자 | 예상 초 | 재료 세부 / 대안 |
|---|---|---|---|---|---|
| 001 | Flow | 한국 겨울 아침 출근길, 횡단보도 앞 사람들의 하얀 입김, 전광판 온도계 -10℃(숫자는 편집에서 얹음). 2초 뒤 휙 바뀜 | 31 | 6.5 | Flow F01 (2~3초) — 프롬프트 3장 |
| 002 | Flow | 밤 눈보라 치는 에베레스트 능선, 화면 오른쪽 온도 숫자 -10 → -30℃로 떨어짐(편집 자막) | 27 | 5.7 | Flow F02 (4초) — 프롬프트 3장 |
| 003 | Flow | 능선 위로 눈가루가 옆으로 날리는 강풍, 온도 숫자 -30 → -60℃(편집 자막 "체감") | 44 | 9.0 | Flow F03 (5초) — 프롬프트 3장 / 장면 9.0초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 004 | Flow | 산소 마스크 쓴 등반가 뒷모습, 거칠게 내쉬는 입김이 바로 얼어붙음. 숫자 카드 "산소 1/3" | 26 | 5.5 | Flow F04 (5초) — 프롬프트 3장 |
| 005 | Flow | 헤드램프 불빛 행렬이 줄지어 정상 쪽으로 오르고, 카메라가 위로 올라가며 정상 쪽 어둠을 비춤(썸네일 장면) | 15 | 3.4 | Flow F05 (6초) — 프롬프트 3장 |
| 006 | 픽셀링 | 새벽 푸른빛, 정상 아래 등반로의 고정 로프가 눈 속으로 이어짐. 길 옆 눈 둔덕(사람 형체 없이, 바람에 날리는 기도 깃발 한 조각) | 55 | 11.1 |  |
| 007 | 도해 | 큰 노랑 숫자 카드 "약 340명" → 아래 작은 줄 "200명 넘게 아직 산에(추정)" | 62 | 12.5 |  |
| 008 | Flow | 능선 위 하늘, 빨간 헬기 한 대가 다가오다 흔들리며 고도를 더 못 올리고 멈칫함 | 50 | 10.2 | Flow F06 (6초) — 프롬프트 3장 / 장면 10.2초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 009 | Flow | 맑은 아침, 정상 꼭대기 눈 위에 헬기가 조심스럽게 내려앉는 장면(문 없는 기체, 사람 얼굴 없음). 자막 "2005년" | 58 | 11.7 | Flow F07 (5초) — 프롬프트 3장 / 장면 11.7초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 010 | 도해 | 정상의 헬기 그림이 멈추며 숫자 "8,849m"와 "산소 1/3"이 겹쳐 뜸 | 0 | 2.0 |  |
| 011 | 도해 | 장 번호 카드 01·02·03이 차례로 뜸(지나친 사람 / 헬기 / 길잡이 아이콘) | 88 | 17.5 |  |
| 012 | 도해 | 검은 화면 가운데 큰 노랑 "1/3" | 40 | 8.2 |  |
| 013 | 사진 | 실제 에베레스트 북벽 사진(P01_1) 위에 장 번호 카드 01 + 높이 막대(한라산 실루엣이 네 개 반 쌓임, 편집 도해) | 35 | 7.3 | 사진 P01_1.jpg (북벽, CC BY-SA 2.5, Luca Galuzzi) 위에 높이 막대 |
| 014 | 사진 | 우주에서 본 히말라야 실제 사진(P07_1, NASA) 천천히 확대 — 스톡 '여객기 창밖 히말라야'가 있으면 그것으로 | 17 | 3.8 | 사진 P07_1.jpg (퍼블릭 도메인, NASA) / 스톡 Pexels 검색어 "airplane window himalaya" (여객기 창밖) — 있으면 픽셀링 대신 스톡 |
| 015 | 도해 | 단면 그림 — 해수면 공기 기둥(빽빽한 점)과 정상 공기 기둥(듬성듬성한 점), 두 칸 모두 "산소 21%" 꼬리표 | 86 | 17.1 |  |
| 015-1 | 픽셀링 | 생활 비교 — 산 정상에서 마개를 꽉 닫은 빈 생수병이, 산 아래 마을에서는 찌그러져 있는 두 컷 | 49 | 10.0 |  |
| 016 | 픽셀링 | 텐트 안 헤드램프 불빛, 가쁜 숨을 몰아쉬는 등반가의 어깨(얼굴은 마스크·고글로 가림) | 32 | 6.7 |  |
| 017 | 도해 | '흔히 하는 말 → 실제로는' 비교 카드 — "산소통이 있으니 괜찮다" → "산소통은 모자란 산소를 조금 보탤 뿐" | 53 | 10.8 |  |
| 018 | 픽셀링 | 머리 단면 도해풍 그림, 뇌 주변이 붉게 부풀어 오르는 표현(의학 삽화 톤, 피 표현 없이) | 73 | 14.6 |  |
| 019 | Flow | 정상 능선의 강풍, 장갑 낀 손이 고정 로프를 붙잡은 채 덜덜 떨림, 고글에 하얗게 성에가 낌 | 14 | 3.2 | Flow F08 (4초) — 프롬프트 3장 |
| 020 | 도해 | 온도 막대 세 개 — "가정용 냉동실 -18℃" / "한국 역대 최저 -32.6℃(1981 양평)" / "에베레스트 체감 -50~-60℃" | 102 | 20.2 |  |
| 021 | 픽셀링 | 바위 위에 놓인 물병이 하얗게 얼어 있고, 산소 마스크 밸브에 고드름 | 29 | 6.1 |  |
| 022 | Flow | 눈보라 속에서 한 걸음 내딛고 한참 멈춰 숨을 고르는 등반가 실루엣(슬로모션) | 57 | 11.5 | Flow F09 (6초) — 프롬프트 3장 / 장면 11.5초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 023 | 도해 | 큰 노랑 문장 카드 "높이가 아니라 시간" | 34 | 7.1 |  |
| 024 | 픽셀링 | 정상 바로 아래, 등반가 한 명이 손목시계를 들여다보는 손(시곗바늘만, 글자 없이) | 52 | 10.6 |  |
| 025 | 사진 | ISS에서 본 에베레스트 실제 사진(P07_2, NASA) 위에 장 번호 카드 02 + 남동릉 등반로 선(쿰부 아이스폴 → 사우스콜 → 발코니 → 남봉 → 힐러리 스텝 → 정상, 종이 라벨). 아이스폴 문장에서 P03_2 사진 2초 삽입 | 147 | 29.0 | 사진 P07_2.jpg (ISS 사진, 퍼블릭 도메인, NASA) 위에 경로 라벨 |
| 026 | Flow | 한밤중 사우스콜의 텐트들, 헤드램프를 켠 사람들이 하나둘 텐트를 나와 줄을 섬 | 73 | 14.6 | Flow F10 (6초) — 프롬프트 3장 / 장면 14.6초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 / 대안: P08_1.JPG (티베트 베이스캠프 텐트촌, CC BY-SA 3.0) — 밤 장면 앞 1초 실사 삽입 가능 |
| 027 | 도해 | 커다란 시계 두 개 — 왼쪽 "9시" 초록 테두리 / 오른쪽 "1시" 붉은 테두리 (출처: 영국 의학 학술지 2008) | 91 | 18.1 |  |
| 028 | 픽셀링 | 정상에서 깃발을 꽂고 두 팔을 드는 등반가 뒷모습, 하늘이 오후 빛으로 기울어 감 | 76 | 15.2 |  |
| 029 | 도해 | 원그래프 — "데스존 사망 중 56%: 정상에서 내려오던 길" (출처 표기) | 57 | 11.5 |  |
| 030 | Flow | 정상에서 돌아서 내려오는 등반가의 비틀거리는 발걸음, 아이젠이 미끄러지는 발치(얼굴 없음) | 46 | 9.4 | Flow F11 (5초) — 프롬프트 3장 / 장면 9.4초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 031 | 도해 | 큰 노랑 문장 카드 "정상 = 반환점" | 27 | 5.7 |  |
| 032 | 픽셀링 | 좁은 능선의 긴 줄을 재구성한 그림(실제 보도 사진은 저작권 때문에 쓰지 않음, 화면 구석 '재구성' 표기) | 59 | 11.9 |  |
| 033 | Flow | 칼날 능선 위 한 줄로 멈춰 선 수십 개의 헤드램프·형광 옷, 강풍에 몸을 웅크림 | 117 | 23.1 | Flow F12 (6초) — 프롬프트 3장 / 장면 23.1초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 034 | 픽셀링 | 능선 옆 눈 위에 웅크려 앉은 형체를, 지나가는 사람들의 발과 헤드램프 불빛이 스쳐 감(형체는 어둡게, 얼굴·몸 묘사 없이) | 30 | 6.3 |  |
| 035 | 도해 | 장 번호 카드 03, 북릉 지도 위 8,500미터 지점에 작은 바위굴 표시(종이 라벨) | 62 | 12.5 | 대안: P01_1.jpg 북벽(북릉 쪽 위치 설명용) |
| 036 | 픽셀링 | 새벽 바위굴 앞 능선, 헤드램프 행렬이 굴 앞을 지나 위로 이어짐(굴 안은 어둡게, 사람 묘사 없음) | 82 | 16.4 |  |
| 037 | 도해 | 비교 카드 — "흔히 하는 말: 그냥 옆 사람이 도우면 되지 않나?" → "실제로는?" | 29 | 6.1 |  |
| 038 | 픽셀링 | 쓰러진 사람을 부축하려 몸을 숙인 등반가의 실루엣, 그 등 뒤의 산소통 게이지가 클로즈업(바늘이 붉은 칸 쪽) | 61 | 12.3 |  |
| 039 | Flow | 강풍 속 능선에서 멈춰 선 등반가의 장갑과 소매에 서리가 빠르게 쌓이는 클로즈업 | 39 | 8.0 | Flow F13 (4초) — 프롬프트 3장 |
| 040 | 도해 | 사람 아이콘 1개 → 2개로 늘어나며 둘 다 붉게 변함 | 33 | 6.9 |  |
| 041 | 픽셀링 | 구조대원들이 들것과 로프를 끌고 가파른 눈비탈을 오르는 모습, 한 명이 멈춰 숨을 고름 | 48 | 9.8 | 대안: P03_2.jpg (쿰부 아이스폴, CC BY-SA 3.0) |
| 042 | Flow | 새벽 발코니 근처, 두 셰르파가 매트에 싼 사람을 로프로 끌며 가파른 눈비탈을 내려감(구조된 사람 얼굴 없음) | 135 | 26.6 | Flow F14 (6초) — 프롬프트 3장 / 장면 26.6초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 043 | 도해 | 고도 단면 위 화살표 "발코니 약 8,300m → 사우스콜" + 숫자 "600m · 6시간" | 68 | 13.7 |  |
| 044 | Flow | 사우스콜 아래 캠프로 내려와 대기 중이던 헬기가 사람을 싣는 장면(멀리서) | 87 | 17.3 | Flow F15 (5초) — 프롬프트 3장 / 장면 17.3초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 / 스톡 Pexels/Pixabay "helicopter himalaya", "lukla helicopter" — 있으면 F15 대신 |
| 045 | 도해 | 장 번호 카드 04, 헬기 옆모습 단면 — 날개가 공기를 아래로 밀어내는 화살표들 | 50 | 10.2 |  |
| 046 | 픽셀링 | 생활 비교 — 물속에서 손바닥으로 물을 밀어 몸이 앞으로 나가는 수영하는 사람 / 물이 얕아 허우적대는 모습 | 41 | 8.4 |  |
| 047 | 도해 | 같은 헬기 그림, 아래 공기 점이 3분의 1로 줄고 화살표가 짧아짐. 큰 노랑 "1/3" | 42 | 8.6 |  |
| 048 | Flow | 고산 계곡 위, 헬기 로터가 최대로 도는데도 기체가 위로 거의 못 오르고 제자리에서 흔들림 | 59 | 11.9 | Flow F16 (5초) — 프롬프트 3장 / 장면 11.9초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 049 | 픽셀링 | 격납고에서 정비사들이 헬기 문과 좌석을 떼어 내 바닥에 내려놓은 모습 | 48 | 9.8 |  |
| 050 | 사진 | 북벽 파노라마 실제 사진(P01_2) 위에 고도 단면 도해 — 베이스캠프 5,364m / 캠프2 약 6,400m에 초록 '착륙' 표시 / 캠프3 약 7,100m 노랑 '줄 매달기' / 사우스콜 약 7,900m부터 붉은 '사람 발로만' | 47 | 9.6 | 사진 P11 없음 → P01_2.jpg (북벽 파노라마, CC BY-SA 3.0, Ggia) 위에 고도 단면 |
| 051 | Flow | 헬기 아래 긴 줄에 매달린 구조대원이 눈비탈 위 사람을 낚아채듯 끌어올림(멀리서, 얼굴 없음) | 75 | 15.0 | Flow F17 (6초) — 프롬프트 3장 / 장면 15.0초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 052 | Flow | 먹구름이 몰려오는 능선, 헬기가 기수를 돌려 계곡 아래로 내려감 | 32 | 6.7 | Flow F18 (5초) — 프롬프트 3장 |
| 053 | 도해 | 고도 단면의 붉은 구간(약 7,900m 위)에 "데스존" 글자, 그 안에 사우스콜·발코니·힐러리 스텝 점 | 43 | 8.8 |  |
| 054 | Flow | 2005년 맑은 정상, 헬기가 눈 위에 착지해 로터를 돌린 채 머무는 모습(문 없는 기체, 사람 얼굴 없음). 자막 "2005년 5월 14일" | 57 | 11.5 | Flow F19 (6초) — 프롬프트 3장 / 장면 11.5초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 055 | 픽셀링 | 의자·문이 없는 텅 빈 헬기 실내, 조종석 하나만 남아 있음 | 62 | 12.5 |  |
| 056 | 도해 | 저울 그림 — 왼쪽 '빈 헬기' 겨우 균형 / 오른쪽 '+ 사람 1명' 기울어짐 | 78 | 15.6 |  |
| 057 | Flow | 다시 첫 장면의 헤드램프 행렬, 그 아래 먼 하늘에 작은 헬기 불빛(닿지 못하는 거리) | 88 | 17.5 | Flow F20 (6초) — 프롬프트 3장 / 장면 17.5초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 058 | 픽셀링 | 눈에 반쯤 덮인 능선, 바람에 흩날리는 기도 깃발 | 34 | 7.1 |  |
| 059 | 사진 | 흰 테두리 자료 카드 — 실제 에베레스트 남동릉 사진(위키미디어 공용, 촬영자·라이선스 표기) | 23 | 5.0 | 사진 P09_2.jpg (힐러리 스텝 근처 능선, CC BY-SA 4.0, Debasish biswas kolkata) — 아래쪽 작은 사람 형체 있음, 얼굴 안 보임 확인 |
| 060 | 사진 | 쿰부 아이스폴 실제 사진(P03_2) — 겹겹이 쌓인 얼음 결을 천천히 이동(사람 형체 없음) | 57 | 11.5 | 사진 P03_2.jpg (쿰부 아이스폴, CC BY-SA 3.0) |
| 061 | 도해 | 아이콘 카드 — 셰르파 여러 명 + 산소통 여러 개 + 달력 며칠 + 큰 노랑 "수천만 원~억 원 넘게" | 61 | 12.3 |  |
| 062 | 픽셀링 | 1980년대 원정대 텐트, 눈 속 로프와 낡은 장비들(인물은 멀리 실루엣) | 69 | 13.9 |  |
| 063 | 도해 | 큰 노랑 문장 카드 "1명을 위해 2명이" | 28 | 5.9 |  |
| 064 | 픽셀링 | 베이스캠프 텐트 앞, 먼 정상을 바라보는 가족의 뒷모습(얼굴 없음), 손에 든 하얀 카타 스카프 | 92 | 18.3 | 대안: P08_2.jpg (남쪽 베이스캠프, CC BY-SA 3.0, 뒷모습 1명) |
| 064-1 | 픽셀링 | 등반로에서 조금 떨어진 바위 그늘, 깃발 천이 덮인 눈 둔덕(형체 없음) | 60 | 12.1 |  |
| 065 | Flow | 군복 차림 대원들과 셰르파들이 쓰레기 자루와 빈 산소통을 끌고 사우스콜을 내려오는 모습(멀리서) | 56 | 11.3 | Flow F21 (5초) — 프롬프트 3장 / 장면 11.3초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 / 스톡 Pixabay "everest base camp" 스톡 — F21과 섞어 쓰기 |
| 066 | 픽셀링 | 얼음 비탈에서 곡괭이로 조심스럽게 얼음을 깨는 손들(사람 몸 묘사 없이, 얼음 조각만) | 53 | 10.8 |  |
| 067 | 도해 | 큰 숫자 대비 — "남은 분 200명 넘게(추정)" vs "한 해 몇 분" | 48 | 9.8 |  |
| 068 | 도해 | 장 번호 카드 06, 북동릉 지도 위 8,500미터 바위굴에 초록 점과 종이 라벨 "그린 부츠" | 55 | 11.1 |  |
| 069 | 픽셀링 | 바위굴 입구, 눈 위에 놓인 형광 초록 등산화 한 켤레만 클로즈업(사람 없음) | 68 | 13.7 |  |
| 070 | Flow | 헤드램프 행렬이 바위굴 앞을 지나며 한 사람이 잠시 고개를 숙이는 듯 멈췄다 다시 걸음 | 47 | 9.6 | Flow F22 (6초) — 프롬프트 3장 / 장면 9.6초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 071 | 도해 | 지도 위 별명 라벨 몇 개가 떴다가, 하나씩 흐려지며 사람 실루엣 아이콘으로 바뀜 | 24 | 5.1 |  |
| 072 | 픽셀링 | 연구실 책상, DNA 검사 결과지를 넘기는 손(글자 없이)과 오래된 원정대 단체 사진(얼굴은 흐림 처리) | 59 | 11.9 |  |
| 073 | Flow | 햇빛에 빙하 표면이 녹아 물줄기가 흐르고, 얼음 속에서 낡은 가죽 등산화 한 짝이 드러남(사람 몸 없음) | 61 | 12.3 | Flow F23 (6초) — 프롬프트 3장 / 장면 12.3초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 074 | 픽셀링 | 1920년대 원정대 흑백풍 그림 — 텐트 앞 두 등반가의 뒷모습(얼굴 없음) | 49 | 10.0 |  |
| 075 | Flow | 하늘에서 내려다본 빙하, 검게 드러난 얼음과 녹은 물웅덩이들, 천천히 멀어지는 화면 | 55 | 11.1 | Flow F24 (6초) — 프롬프트 3장 / 장면 11.1초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 075-1 | 사진 | 흰 테두리 자료 카드 — 쿰부 빙하 실제 사진(위키미디어 공용 또는 NASA, 출처 표기) | 49 | 10.0 | 사진 P03_1.jpg (에베레스트·눕체·쿰부 빙하, CC BY 4.0, Vyacheslav Argenberg) |
| 076 | 도해 | 장 번호 카드 01·02·03(지나친 사람 / 헬기 / 길잡이)이 다시 차례로 뜸 | 144 | 28.4 |  |
| 077 | Flow | 해 뜨는 에베레스트 정상, 눈보라가 걷히고 능선에 금빛 햇살 | 46 | 9.4 | Flow F25 (6초) — 프롬프트 3장 / 장면 9.4초 > 8초 → 끝 프레임 정지+확대 또는 픽셀링 1장 이어 붙임 |
| 078 | 스톡 | 한국 겨울 아침, 입김을 내쉬며 걸어가는 사람들(첫 장면과 같은 결) | 67 | 13.5 | Pexels/Pixabay 검색어 "winter morning breath city", "korea winter street" — 무료 라이선스(출처 표기 권장). **이번 세션에서 못 받음**(두 곳 모두 API 키 또는 브라우저 필요) → 제작 때 받기. 못 구하면 F01 재사용 금지, 픽셀링 그림으로 |
| 079 | 픽셀링 | 따뜻한 조명의 창고형 서재, 선반 위 등산화 모형과 지구본 | 50 | 10.2 |  |
| 080 | 도해 | 3지선다 카드 1·2·3 | 107 | 21.2 |  |
| 081 | 픽셀링 | 따뜻한 조명의 창고형 서재, 마지막으로 천천히 멀어지는 화면 | 27 | 5.7 |  |

## 3. Google Flow 프롬프트 (영어, 실사풍 시네마틱, 8초 이하)

**12-27 STYLE_GAP 반영 — 만드는 법 변경**: Flow는 글로만 만들지 말고 **픽셀링이 만든 같은 장면 그림을 첫 프레임으로 넣는 그림→영상(Frames to Video)**으로 만든다. 그래야 웹툰·그래픽노블 본편 그림과 화풍이 섞이지 않는다(`../STYLE_GAP_1227.md` 도구 판정). 아래 프롬프트는 '움직임·카메라' 설명으로 쓰고, 본문의 'photorealistic' 낱말은 빼고 공통 꼬리말을 붙인다.

공통 꼬리말: `Keep the exact art style of the first frame: semi-realistic Korean webtoon / graphic novel illustration, clean black ink outlines, cel shading, detailed gear textures. Gentle natural motion only, 16:9, 24fps. No on-screen text, no letters, no logos, no watermarks, no recognizable real faces, no dead bodies, no blood.`

- 첫 프레임 그림이 아직 없으면(픽셀링 전) 글로만 만들되 위 화풍 문구를 앞에 넣는다. 실사풍 클립은 실제 사진 카드 옆에 붙이지 않는다.

| 클립 | 장면 | 길이 | 프롬프트 |
|---|---|---|---|
| F01 | 001 | 2~3초 | Cinematic photorealistic winter morning in Seoul, people waiting at a crosswalk exhaling white breath in freezing air, cold blue morning light, steam from a street vent, shallow depth of field, slow push-in. Faces not identifiable (backs, scarves, hats). No text, no signs with letters, no logos. |
| F02 | 002 | 4초 | Cinematic photorealistic night blizzard on the summit ridge of Mount Everest, snow blasting sideways, moonlit clouds racing past the peak, camera slowly rising along the ridge. No people, no text. |
| F03 | 003 | 5초 | Extreme jet-stream wind tearing a long plume of snow off the summit of Mount Everest at dusk, snow spindrift streaming horizontally across the frame, deep blue cold tones, telephoto, slow pan. No people, no text. |
| F04 | 004 | 5초 | Close-up from behind of a high-altitude climber wearing a down suit, goggles and oxygen mask, breath vapor freezing instantly into frost on the mask edge, headlamp glow, blizzard bokeh. Face fully covered, no skin visible, no text. |
| F05 | 005 | 6초 | Wide cinematic night shot: a thin line of climbers' headlamps ascending a knife-edge snow ridge toward the dark summit of Everest, seen from below and behind, camera tilts up into the darkness above the peak. Tiny silhouettes, no faces, no text. |
| F06 | 008 | 6초 | A red rescue helicopter approaches a high Himalayan ridge in thin air, rotor wash swirling snow, the aircraft wobbles and fails to climb higher, hovering hesitantly below the ridge line, then drifts back. Photorealistic, golden hour. No text, no visible people. |
| F07 | 009 | 5초 | Clear bright morning on a sharp snowy summit at extreme altitude, a small single-engine helicopter with its doors removed carefully touches down on the snow, rotors still spinning, spindrift blowing. Pilot not visible. Photorealistic, no text, no logos. |
| F08 | 019 | 4초 | Close-up of a gloved hand gripping a frozen fixed rope on an icy ridge, the hand trembling in fierce wind, frost forming on goggles in the background, photorealistic. No face, no text. |
| F09 | 022 | 6초 | Slow motion: a lone climber silhouette in a blizzard takes one heavy step uphill, then stops, bending over to breathe, snow swirling around, dim headlamp. No face, no text. |
| F10 | 026 | 6초 | Midnight at a high mountain camp on a windswept saddle, a cluster of glowing tents, climbers with headlamps emerge one by one and line up, stars and dark peak above. Tiny figures, no faces, no text. |
| F11 | 030 | 5초 | Close-up of crampon boots slipping and stumbling on hard icy snow while descending a steep ridge, exhausted unsteady steps, afternoon light, photorealistic. No face, no text. |
| F12 | 033 | 6초 | Long queue of dozens of climbers in bright down suits standing still in single file on a narrow knife-edge ridge near the summit, strong wind, people hunched over, drone view slowly moving along the line. Tiny figures, no faces, no text. |
| F13 | 039 | 4초 | Extreme close-up of a climber's glove and sleeve as frost and ice crystals rapidly accumulate in howling wind, time-lapse feel, photorealistic. No face, no text. |
| F14 | 042 | 6초 | Dawn on a steep snow slope at extreme altitude, two mountain guides drag a person wrapped in a sleeping mat with ropes downhill, taking turns, seen from a distance and behind. The rescued person's face is not visible. Respectful, photorealistic, no text. |
| F15 | 044 | 5초 | Distant shot: at a high camp on a snow slope far below the summit, a rescue helicopter hovers low while people load a stretcher, mountains towering behind. Tiny figures, no faces, no text. |
| F16 | 048 | 5초 | A helicopter at full rotor speed above a high Himalayan valley strains to climb, barely gaining altitude and shaking in place, thin hazy air, photorealistic, camera static. No text, no visible people. |
| F17 | 051 | 6초 | A rescue helicopter hovers above a steep snow face with a long line hanging below; a rescuer clipped to the line lifts a person off the slope and they rise away together, shot from far away. No faces, no text. |
| F18 | 052 | 5초 | Dark storm clouds roll over a Himalayan ridge, a helicopter turns away and descends into the valley below, snow beginning to fall, photorealistic. No text. |
| F19 | 054 | 6초 | Spring morning 2005 feel: a stripped-down light helicopter sits on the very top of a snowy summit with rotors spinning, deep blue sky, curvature-like horizon of endless peaks below, slow orbit shot. Pilot not visible. No text. |
| F20 | 057 | 6초 | Night: the line of climbers' headlamps on the summit ridge seen from above, and far below in the valley a tiny blinking helicopter light that cannot reach them, slow pull-back. No faces, no text. |
| F21 | 065 | 5초 | Soldiers and mountain workers carrying large bags of trash and empty oxygen cylinders down a windswept high camp, seen from a distance, overcast. No faces visible, no text, no flags with letters. |
| F22 | 070 | 6초 | Headlamp line passing a small limestone rock overhang on a high ridge at dawn; one climber pauses briefly with head bowed, then continues. The overhang interior is dark and empty. No bodies, no faces, no text. |
| F23 | 073 | 6초 | Sunlight melting the surface of a glacier, meltwater trickling over dark ice, and an old weathered leather mountaineering boot slowly revealed from the ice. Only the boot, no human remains, no text. |
| F24 | 075 | 6초 | Aerial drone view slowly pulling up over a vast Himalayan glacier with dark exposed ice and turquoise meltwater ponds, Everest massif in the distance. No people, no text. |
| F25 | 077 | 6초 | Sunrise over the summit of Mount Everest as the blizzard clears, golden light spreading along the ridge, calm and hopeful, slow push-in. No people, no text. |

- Flow 생성은 이번 세션에서 하지 않았다(크롬이 필요, 오늘 밤 제작 작업이 함). 한 클립당 2~4개 뽑아 ① 글자·로고가 생겼는지 ② 사람 얼굴이 또렷한지 ③ 쓰러진 사람처럼 보이는 형체가 있는지 보고, 하나라도 있으면 버린다.
- 같은 클립을 두 번 쓰지 않는다(첫 장면과 마지막 장면 대구는 각도를 바꾼 다른 클립 F05↔F20, F01↔스톡 078).

## 4. 실제 사진 재료 (받아 둔 것)

`D:\riya\세계의왜\에베레스트\재료\LICENSES.md` 표를 그대로 쓴다. 모두 Wikimedia Commons, CC BY / CC BY-SA / 퍼블릭 도메인. 사람 얼굴·시신 없음을 썸네일 모음판(`재료\_board.jpg`)으로 확인했다(P08_2는 뒷모습 1명, P09_2는 아주 작은 형체).

| 파일 | 내용 | 라이선스 | 쓸 장면 |
|---|---|---|---|
| P01_1.jpg | 티베트 쪽에서 본 북벽 | CC BY-SA 2.5, Luca Galuzzi | 013 배경, 035 대안 |
| P01_2.jpg | 북벽 파노라마 | CC BY-SA 3.0, Ggia | 050 배경 |
| P03_1.jpg | 에베레스트·눕체·쿰부 빙하 | CC BY 4.0, Vyacheslav Argenberg | 075-1 |
| P03_2.jpg | 쿰부 아이스폴 | CC BY-SA 3.0 | 025 앞(아이스폴 문장), 041 대안 |
| P07_1.jpg | 우주에서 본 히말라야 | 퍼블릭 도메인, NASA | 014 대안 |
| P07_2.jpg | ISS에서 본 에베레스트·로체·눕체·웨스턴 쿰 | 퍼블릭 도메인, NASA | 025 배경 |
| P08_1.JPG | 티베트 베이스캠프 텐트촌 | CC BY-SA 3.0, Gail Morrison | 026 대안 |
| P08_2.jpg | 남쪽 베이스캠프 | CC BY-SA 3.0, Alpalfour | 064 대안 |
| P09_1.jpg / P09_2.jpg | 힐러리 스텝 근처 정상 능선 | CC BY-SA 4.0, Debasish biswas kolkata | 059, 033 앞 1초 |
| P02_1.jpg / P02_2.jpg | P09_2와 같은 사진 / 베이스캠프 | CC BY-SA 4.0 / CC BY-SA 2.5 | 중복 — 쓰지 않거나 대안 |

- 표기: 사진 카드 아래 한 줄 "사진: 촬영자 / 라이선스 / Wikimedia Commons". 고정 댓글 `PINNED_COMMENT.txt` 끝에 같은 목록.
- 못 받은 것: Pexels·Pixabay 스톡 영상(API 키 또는 브라우저 필요), Commons 영상(검색은 했으나 조건 맞는 파일 0). 제작 쪽에서 받을 검색어는 장면 표 '스톡' 칸.
