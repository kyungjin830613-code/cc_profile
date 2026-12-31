# 3편 난파선: 장면 목록 (12-31 밤, 반짝이 노트북)

- 대본 `SCRIPT_FULL.md`의 `> 장면` 줄이 원본. 이 파일은 **Flow 핵심 클립 20개 프롬프트**와 픽셀링 맡길 몫·실제 사진 후보만 적는다.
- 방식(2편과 같음, STYLE_GAP 6-3 C안): 첫 프레임 그림(Flow 이미지, 크레딧 0) → 그림에서 영상(8초, 4~6초만 씀, 소리 끔). 크레딧이 모자라면 F 번호가 큰 것부터 픽셀링 정지 그림+움직임으로 돌리고 보고.
- 공통 꼬리(모든 프롬프트 끝): `semi-realistic Korean webtoon / graphic novel illustration, clean black ink outlines, cel shading with painterly texture, highly detailed props, vivid saturated colors, 16:9 full-bleed, no text, no letters, no logos, no recognizable real faces`
- 빛 배분: 낮 40%·실내 25%·밤 15%·노을/새벽 20% 이하. 물속 장면은 '탁한 청록 + 위에서 내려오는 빛 줄기'로 통일.
- 재현 장면 표시: 편집 단계에서 왼쪽 아래 작게 "3D 재현"(오른쪽 아래 재생 시간 자리 피함).

## Flow 클립 20개

| F | 장면 | 영어 프롬프트(앞부분) | 움직임 |
|---|---|---|---|
| F01 | 001 한여름 해변 | Bright summer beach in Korea-like setting, umbrellas, people with swim rings far away (no faces), calm sea, midday | 카메라가 바다 쪽으로 천천히 전진 |
| F02 | 002 수면 아래로 | Camera dips from the sea surface into murky teal water, a huge dark ship silhouette appears in the distance | 수면 통과 → 물속 |
| F03 | 003 폭탄 화물칸(썸네일) | Underwater, cracked forward cargo hold of a rusted WWII Liberty cargo ship, stacks of old aerial bombs glowing ominous red inside, barnacles, light rays | 천천히 밀고 들어감, 붉은 빛 맥동 |
| F04 | 005 돛대 세 개 | Grey estuary, three rusty masts sticking out of the water, a large container ship passing slowly behind, overcast day | 배가 왼→오 지나감 |
| F05 | 008 뱃머리 접근 | Underwater bow of the wreck lying tilted on a sandbank, sunbeams shimmering | 뱃머리로 다가감 |
| F06 | 013 1944 밤 닻 끌림 | 1944 night, Liberty ship at anchor in strong ebb tide, anchor chain straining, dark blacked-out coast | 배가 미끄러지듯 밀림 |
| F07 | 018 썰물·밀물 돛대 | Same three masts at low tide then high tide, warning sign on mast (no readable text) | 물높이 변화 타임랩스 |
| F08 | 020 금지 부표 | Yellow exclusion buoys bobbing, a big container ship in the channel far away | 부표 흔들림 |
| F09 | 025 잠수부 화물칸 | Diver from behind with torch inside a twisted cargo hold, bombs half-buried in mud and bent steel | 손전등 빛이 훑음 |
| F10 | 027 1967 폭발(멀리서) | Distant tall white water column erupting at sea, small work boat far in foreground, 1960s, no people harmed | 물기둥 솟구침 |
| F11 | 031 돛대 절단 | Work barge with crane carefully lifting a cut rusty mast out of the water, 2026, workers tiny and faceless | 크레인이 들어 올림 |
| F12 | 034 북쪽으로 | Camera moves north across the sea, water color turns cold blue, Norwegian fjord coastline | 공중 이동 |
| F13 | 037 1945 잠항·어뢰 | Dark cold underwater, WWII German U-boat cruising submerged, a torpedo trail approaching from distance | 어뢰 접근(명중 순간은 안 보여 줌) |
| F14 | 041 두 동강 선체 | 150 m deep darkness, ROV lights revealing a U-boat hull broken in two pieces | 조명 훑기 |
| F15 | 042 통 집어 올림 | ROV robotic arm lifts a corroded steel flask from the mud, silver droplets and silt cloud billowing | 흙탕물 피어오름 |
| F16 | 046 북극 바다 | Grey Arctic sea with floating ice chunks, overcast sky | 카메라 북쪽 이동 |
| F17 | 052 얕은 만 잠수함 | Shallow Arctic bay, rusted Soviet submarine covered with algae on the seabed, small fish, rippling light | 빛 일렁임, 물고기 지나감 |
| F18 | 053 2003 폭풍 침몰 | Stormy night sea, old submarine with pontoons on tow line tilting and sinking, far view, no people visible | 기울며 가라앉음 |
| F19 | 061 음파 측량 | Survey vessel moving slowly, fan-shaped sonar waves revealing wreck outline below | 음파 퍼짐 |
| F20 | 066 다시 해변(노을) | Same beach as F01 at sunset, camera looking at the sea then slowly pulling back | 천천히 멀어짐 |

## 픽셀링(GPT-6.3 Astra) 몫
- `> 장면` 줄 중 [픽셀링]·[도해] 전부. 1~2줄마다 그림 1장(4~6초), 총 180장 안팎. 요청문은 2편 `REQUEST_PIXELING.md` 틀 + STYLE_GAP 5장 10문장을 그대로 붙임(노트북 `D:\riya\세계의왜\난파선\px\요청_난파선.txt`, 제작 단계에서 작성).
- 한국 생활 장면: 017 지하철, 024 가스통, 039 수은 체온계, 055 마트 수산 코너, 065 서해, 068 해수욕장.
- 숫자 블록(왼쪽 노란 막대): 012 약 7,000톤 / 015 약 1,400톤·덤프트럭 56대 / 016 약 2.4km / 029 저울 / 050 33m·11층 / 054 약 800kg·200m — 1분에 1번 이하 지키도록 012는 숫자 블록 대신 단면 그림만 둘 수 있음.
- 지도: 016 템스강 어귀, 036 노르웨이 서해안, 048 북극해(위성 사진풍 입체 지도, 노란 점 + 흰 지명).

## 실제 사진 후보(20~25% 목표, 출처 확인 후 사용)
- 리버티선 건조·항해 사진(미국 정부 저작물, 퍼블릭 도메인) — 장면 011 대체 후보
- 1944~1990년대 SS Richard Montgomery 돛대 사진(위키미디어 공용 라이선스 확인)
- 셰어니스 해안·사우스엔드 부두 사진(위키미디어 CC BY-SA, 표기)
- 노르웨이 페제섬 풍경(위키미디어)
- 노바야젬랴 위성 사진(NASA, 퍼블릭 도메인)
- 1960년대 포크스턴 해안 옛 사진(장면 026, 라이선스 확인 안 되면 픽셀링 그림으로)
- 남의 영상·썸네일 캡처는 쓰지 않는다.
