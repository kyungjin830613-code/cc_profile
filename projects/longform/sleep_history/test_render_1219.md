# 새김밤 1분 화풍 시험 렌더: 중단 보고 (2026-12-19)

## 결과: fal 잔액이 없어 멈춤
- 그림 3장(눈 덮인 고갯길, 주막 방, 장터 엽전 쥔 손)을 `openai/gpt-image-2`(3072×1728, high)로 요청했습니다. 3장 모두 **HTTP 403**이 났습니다.
  - 오류 원문: `User is locked. Reason: Exhausted balance.`
- 지시대로 결제하지 않았습니다. 그림이 없어 영상 렌더와 목소리 샘플까지 모두 멈췄습니다.
- 렌더 파일: 없음. 그림 품질 평가: 못 함.

## 준비해 둔 것 (잔액 충전 후 그대로 이어서 하면 됨)
- 작업 폴더: `D:\riya\새김밤\시험렌더\` (img, voice, work)
- `work\gen_images.py`: 3-2 프롬프트와 공통 꼬리로 3장을 만듭니다.
  - 덧붙인 조건: 글자·서명 금지, 고갯길은 뒷모습, 주막 인물은 얼굴을 그림자 처리, 손은 손가락 5개 명시
  - 실행: `python gen_images.py high`
- `work\voices.py`: ElevenLabs 목소리 목록 조회(키는 출력하지 않음)
- 판화 프리셋 확인 결과(파일은 수정하지 않음)
  - `engraving-reading`, `canvases.dark` 바탕 (10,9,8), grain 0.5, vignette 0.3
  - 카메라 `cam_drift` 0.07, `pace` 1.3, 디졸브 1.1초
  - 선 다듬기는 `c22_kit.engrave`(screen 0.6~0.9)를 작업 폴더에 복사해 적용할 예정. 스크래치보드는 잉크와 종이 색을 반대로 넣어야 함

## 목소리 후보 3개 (계정 라이브러리에 있음, 아직 합성 안 함)
| 후보 | voice_id | 등록 정보 |
|---|---|---|
| Daniel - Calm, Mature male, Deep | owbiGBW4rEJjmY5Xvwwx | 남, 중년, 깊은 목소리, 낭독용 |
| Hyub - Calm Korean Storyteller | agNiqsnsegqkP6x9xBt5 | 남, 중년, 차분한 이야기꾼 |
| Jessi - Calm, Low & Steady | pwjMkbtUbj1hBa0RkN5N | 여, 중년, 낮고 고른 목소리 |
- 리야 추천(가설): 수면 낭독에는 **Daniel**. 실제로 들어 본 뒤에 확정합니다.

## 2시간 편 예상치 (추정, 그림 생성은 아직 실측하지 못함)
- 그림: 약 60~70장(장당 2분 안팎). 다시 뽑는 그림 20%를 넣으면 약 80번 생성합니다.
- 그림 비용: gpt-image-2 high, 3072px 기준 장당 약 $0.2~0.4로 잡으면 **$16~32**. 첫 3장을 만들 때 실제 단가를 확인합니다.
- 목소리: 대본 약 3만 4천 자. ElevenLabs 크레딧으로 약 3만 4천~6만 8천 크레딧이 듭니다(모델에 따라 다름).
- 렌더: 2시간, 1080p, 느린 줌 + 디졸브. 노트북 ffmpeg·파이썬 기준 **약 2~4시간**으로 추정합니다.

## 사장님이 할 일
- fal 잔액 충전(fal.ai 대시보드 → Billing). 충전하면 그림 3장, 1분 렌더, 목소리 3개 비교까지 이어서 진행합니다.
