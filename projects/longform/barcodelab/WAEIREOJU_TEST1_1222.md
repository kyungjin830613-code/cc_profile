# 왜이러쥬 × 바코드랩 해외쇼츠 시험 1편 (2026-12-22, 반짝이)

## 1. bos.py 점검 요약 — 안전, 설치함
- 830줄 끝까지 읽음. 외부 통신은 ① yt-dlp로 유튜브 받기 ② edge-tts(해설 문장만 Microsoft 음성 서버로) ③ 처음 한 번 PyPI 설치뿐. 개인 파일·쿠키·키 전송 없음.
- 삭제는 자기 작업 폴더 안 임시물(build_*, 그림판 임시, _cmp)만. 비밀번호·토큰 읽기, 시스템 설정 변경 없음.
- 설치: `~/.barcode-shorts/venv` 전용 환경에 edge-tts·yt-dlp·pillow (시스템 파이썬 그대로).
- 상세: `D:\riya\바코드랩분석\bos_점검.md`
- 스킬 설치 위치: `C:\Users\kyung\.claude\skills\barcode-overseas-shorts\` (내용 수정 없음)
- 추가 설치: `pip --user requests` (faster-whisper 모델 받기용). ffmpeg·yt-dlp·faster-whisper는 이미 있었음.

## 2. 원본
- https://www.youtube.com/watch?v=RJ3Q2_6q3Xw — "Bison Close Call in Yellowstone Park"
- 채널 Jay Andersen (@jayandersen2343), 구독자 169 / 조회 527,687 (3,122배), 2025-05-21
- 라이선스 필드: `Creative Commons Attribution license (reuse allowed)` 확인
- 고른 이유: 소리 없이도 보이는 장면(곰 구경하던 관광객 옆으로 들소가 지나가고, 빨간 옷 관광객 코앞을 통과), 본인 촬영, 모음·뉴스 아님. 다른 후보(산양 절벽, 뚱보곰 행진, 동물 파쿠르 모음⚠)보다 놀라움이 큼.

## 3. 결과물 (D:\riya\바코드랩분석\왜이러쥬_시험1\)
- 완성 영상 `final_ko.mp4` — **39.7초**, 1080×1920, 30fps
- 꾸밈: 스킬이 고른 `haeseol`(해설 템플릿) — 원본에 말소리가 없어서(faster-whisper 0줄)
- 미리보기 `review_ko_01~04.jpg`, `p_02.jpg`, `p_34.jpg` · 점검표·대본표 `점검표_대본표.md` · 올릴 글 `올릴글_ko.md` · plan `plan.json`
- 업로드 안 함

## 4. 점검표 7줄
1. 자막 얼굴 가림: 통과 (13.5~15.5초 해설이 들소 몸통에 걸침, 경미)
2. 원본 박힌 글자: 통과 (없음)
3. 해설-원어 대사 겹침: 통과 (원어 대사 없음, 해설 겹침 1곳 → 고쳐 0)
4. 첫 장면 흔들림: 통과
5. 로딩 아이콘: 해당 없음
6. 글자 크기 본보기 대조: 보류 (본보기 영상 없음, compare 못 함)
7. 소리: 통과 (−14.3 LUFS, 진짜 피크 −1.5 dBTP, 무음·검은 화면 0)

## 5. 고칠 점
- 36~37초 앞쪽에 흐린 주황 기둥이 화면을 가림 → 끝 구간을 68초 이후부터 쓰거나 crop_x 조정.
- 해설 템플릿 화면 아래 약 1/4이 검정 빈칸 — 템플릿 원래 모양이지만, 왜이러쥬 기존 디자인과 맞출지 사장님 판단 필요.
- 원본 4K 가로라 정사각형으로 자르면 일부 장면(30초 무렵)에서 들소가 오른쪽 끝에 걸림.
- 본보기(바코드랩 해설 템플릿 예시 영상)를 받아 compare로 글자 크기 대조 필요.
- 왜이러쥬 채널 지침(말투·캐릭터)과 이 스킬의 합니다체 남성 해설이 다를 수 있음 → 채널 지침과 맞출 버전은 다음 시험에서.
- 환경 문제: 이 PC의 yt-dlp는 JS 런타임 없이 유튜브 403. 이번엔 `XDG_CONFIG_HOME=D:/riya/ytcfg`(설정 `--js-runtimes node`)로 이 명령에만 적용해 해결. bos.py 출력은 `PYTHONIOENCODING=utf-8` 필요(cp949 오류). 시스템 faster-whisper는 av 버전 불일치라 ffmpeg로 소리를 풀어 넣어 씀.
