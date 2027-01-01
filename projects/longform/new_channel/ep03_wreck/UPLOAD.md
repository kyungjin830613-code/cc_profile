# 3편 난파선: 업로드 기록 (초안 01-01, 업로드 전)

| 항목 | 값 |
|---|---|
| 영상 주소 | (업로드 뒤 적기) |
| 채널 | 수상한 지식창고 (엣지 authuser=1) |
| 공개 상태 | 목표 **2027-01-06(화) 19:00 KST 예약** (01-05 밤까지) |
| 제목 | 폭탄 1,400톤 실은 배는 왜 80년째 아무도 못 치울까? |
| 파일 | `D:\riya\세계의왜\난파선\난파선_3편_전체.mp4` (818,926,108바이트, 14:37.9, 1920x1080 30fps, 픽셀링 01-01 14:44 완성) |
| 목소리 | 사장님 목소리 무료판(Qwen3-TTS 클론), 877.9초, -16.8 LUFS |
| 썸네일 | A `D:\riya\세계의왜\난파선\thumb\thumb_A.jpg` 적용 / '테스트 및 비교' A·B·C = `thumb_A.jpg`·`thumb_B.jpg`·`thumb_C.jpg` |
| 아동용 / AI 변경 콘텐츠 / 카테고리 | 아니요 / 예 / 교육 |
| 고정 댓글 | 공개 뒤 `PINNED_COMMENT.txt` |

## 설명란 (붙여 넣을 글)

```
바다 한가운데, 80년째 폭탄을 싣고 누워 있는 배가 있습니다. 건지면 터질 수 있고, 두면 독이 샙니다. 영국의 폭탄 화물선, 노르웨이의 수은 잠수함, 북극의 원자로 잠수함까지 — 세계는 왜 이 배들을 바다에 그대로 두고 있을까요?

00:00 도입 — 해변에서 보이는 폭탄 배
01:01 모래톱에 얹힌 배
03:21 건지면 터진다
06:31 두면 샌다
09:18 원자로를 품은 잠수함
11:56 그래서 세계가 고른 방법
13:38 정리

여러분이 그 바닷가 마을에 산다면 어떻게 하시겠어요? 댓글로 남겨 주세요.

※ 바닷속 장면은 이해를 돕기 위한 3D 재현(AI 생성) 그림입니다. 목소리는 채널 운영자 목소리를 AI로 만든 것입니다.

[출처]
리처드 몽고메리호
- 영국 해양경비청(MCA) 배경 자료: https://www.gov.uk/government/publications/the-ss-richard-montgomery-information-and-survey-reports/ss-richard-montgomery-background-information
- 영국 정부 돛대 제거 발표(2026.7): https://www.gov.uk/government/news/safe-removal-of-masts-from-historic-wwii-shipwreck-carrying-wartime-explosives-begins
U-864
- 노르웨이 정부 U-864 자료: https://www.regjeringen.no/no/tema/transport-og-kommunikasjon/kystkultur/u864/id525212/
- Euronews(2026.9): https://www.euronews.com/2026/09/19/a-ticking-mercury-bomb-ancient-nazi-u-boat-lies-off-norway
K-27 · K-159
- 벨로나 재단: https://bellona.org/news/nuclear-issues/2020-02-russia-eyes-raising-thousands-of-radioactive-relics-from-arctic-nuclear-graves
- Bulletin of the Atomic Scientists(2022.11): https://thebulletin.org/2022/11/war-puts-cleanup-of-russias-radioactive-wrecks-on-ice/
(사진 출처·라이선스는 픽셀링 완성본에 쓴 것으로 채움)

#난파선 #리처드몽고메리 #U864 #지식 #미스터리
```

- 챕터 시각은 `D:\riya\무료TTS\ep03\out2\narration.srt` 기준(픽셀링이 목소리를 그대로 쓰면 같음). 완성본 받은 뒤 다시 확인.
- 출처 2곳씩: 몽고메리(MCA 배경·정부 발표), U-864(노르웨이 정부·Euronews), K-27·K-159(벨로나·Bulletin).

## 검사 결과 (01-01 15:00, 노트북)
| 검사 | 결과 |
|---|---|
| 완성본 짜임(픽셀링 보고) | 177컷, Flow 16개 모두, 실제 사진 19장(10.9%), AI 3D 재현 6장면, 자막 원본 373줄 유지, 배경음악 1편 음원 |
| 목소리 그대로인지 | 원본 narration.wav와 맞대 봄: 어긋남 0초, +3dB만 올림(전체 -13.7 LUFS, 최고 -0.5dBTP). 목소리 속도·내용 그대로 |
| 배경음악 크기 | 내레이션보다 21.7dB 작음(1분마다 19.5~24.6dB) |
| 소리 기술 검사 | 0.7초 넘는 무음 0, 오디오 패킷 최대 0.0213초, 소리 길이 = 영상 길이(877.9초) |
| 화면 기술 검사 | 검은 화면 0, 4초 넘게 멈춘 화면 0 |
| 썸네일 문구 시각 | 28.53초 시작(30초 안 ✅) |
| 자막 싱크 0.15초 | 자막 시작점을 실제 파형 소리 시작점과 비교: 본 7곳 모두 0.01~0.04초 차(✅). Whisper large 단어 시각과 비교하면 261/369줄이 0.15초 안, 나머지는 Whisper가 쉼 뒤 첫 단어를 일찍 찍는 버릇 때문(파형으로 확인) |
| 발음 | 큰 모델(large-v3-turbo) 글자 오차 평균 0.8%, 나쁜 덩어리 0. '바렌츠해'가 '바렌체해'처럼 들리는 1곳(10:50쯤) |
| 360px·화면 표본 | 6초마다 146장 캡처해 봄: 생성 글자·실존 인물 얼굴·피 없음, F14 십자 표시 안 보임, 숫자 블록 왼쪽 노란 막대(67톤·1,400톤·800kg·950만 파운드), 지도 지명 대본대로, 로고 오른쪽 위 |
| 10곳 재생 | 사람 귀로 듣지는 못함. 대신 소리 파형 전체를 원본과 맞대고, 6초마다 캡처 146장으로 화면·자막 확인(2:15·7:06 등 숫자 장면은 원본 크기로 따로 봄) |
| 처음 2분 시험본 | https://drive.google.com/file/d/1iPoLGd6mFg6KOtf_yOIvXcTHaeAA3Uan/view (드라이브 '리야 시험본', 공유 제한됨 그대로) |
| KALCOPY 15칸(신비한 지식도서관 기준) | 길이 ✅ 15분 안팎 / 구성 ✅ 질문→장별→정리 / 첫 문장 ✅ 장면 떠올리기 질문 / 첫 30초 ⚠ 기관 이름 없음, 숫자는 '80년'과 썸네일 문구(천사백 톤, 28.5초)만 / 말투 ✅ 존댓말 다큐 / 목소리 ❌ 벤치는 성우풍, 우리는 사장님 목소리(지시대로) / 원본 비율 ✅ 그림+클립+사진 / 배경음악 ✅ 작게 / 자막 ✅ 한 줄·그림자 / 썸네일 ✅ 물 위·아래 단면 틀 / 제목 틀 ✅ '~은 왜 ~까?' / 끝맺음 ✅ 기억 질문+구독 한 줄 / 설명란 ✅ 챕터+출처 / 소재 ✅ 미스터리 지식 / 공개 ⏳ 01-06 19:00 예정 |
| 저작권 검사 | 업로드 뒤 |
