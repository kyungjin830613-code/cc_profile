# 부부 몸 성적표 1편 — 부부 목소리 후보 샘플 (2026-12-10)

사장님 의견: 부부가 주고받는 목소리가 65세 부부 나이와 안 어울린다. 해설(Haemi)은 유지하고 부부 목소리만 바꾼다.

- 모델: ElevenLabs `eleven_v4`, 한국어, speed 0.90, stability 0.45 (기존 0번은 1편 설정 그대로 0.93)
- 파일마다 대사 두 줄, 사이 0.6초. 줄마다 앞 0.12초·끝 0.18초 여유, 페이드, -16 LUFS, 128kbps mp3
- 남편 대사: "봐, 오늘도 만 보 넘었어. 동네에서 내가 제일 많이 걸을걸?" / "내가 진 거 같아. 근데 당신도 이긴 건 아니야."
- 아내 대사: "두고 봐요." / "그래요, 이번 판은 당신이 이겼어요. 근데 1년은 길어요."

| 번호 | 파일 | 목소리 | voice_id | 성별 | 리야 한 줄 평 |
|---|---|---|---|---|---|
| 남0 | 남0_기존.mp3 | Jin Geon Song (1편) | BbsagRO6ohd8MKPS2Ob0 | 남 | 비교용. 차분하지만 40~50대로 들릴 수 있음 |
| 남1 | 남1_Namchun.mp3 | Namchun | 5ON5Fnz24cnOozEQfGAm | 남 | "다정한 할아버지" 목소리로 등록. 부드럽고 친근한 동네 어르신 |
| 남2 | 남2_JangHo.mp3 | Jang Ho | UmYoqGlufKxhJ6NCx5Mv | 남 | 허스키하고 낮은 노년 남성. 무뚝뚝한 남편 느낌 |
| 남3 | 남3_BaekSan.mp3 | Baek San | UUeYkdN1qaI7Ihjcb3zW | 남 | 깊고 갈라진 노인 음색. 나이는 가장 들리나 다소 극 연기 톤일 수 있음 |
| 여0 | 여0_기존.mp3 | MJay (1편) | SrkN8J8D7m8bAtmS0uiq | 여 | 비교용. 따뜻하지만 낭독 톤이라 젊게 들림 |
| 여1 | 여1_Joy.mp3 | Joy - Old, Clear, Calm Friend | l8LvKdZAWSv8LAgdmF9j | 여 | 60대 여성으로 등록. 밝고 또렷한 생활 말투 |
| 여2 | 여2_Sooni.mp3 | Sooni - Calm | YasXAJ86oMCnOWZRSa3h | 여 | 후보 중 음높이가 가장 낮고 차분한 대화체 |
| 여3 | 여3_Xunzi.mp3 | Xunzi | aIyfYczcAioGTbdEA7R1 | 여 | 50대 경상도 억양. 생활감은 가장 강하나 사투리가 섞임 |

## 대화 묶음 (남편 첫 대사 → 아내 "두고 봐요." → 아내 둘째 대사 → 남편 둘째 대사)

| 파일 | 조합 |
|---|---|
| 대화_A.mp3 | 남1 Namchun + 여1 Joy |
| 대화_B.mp3 | 남2 Jang Ho + 여2 Sooni |
| 대화_C.mp3 | 남3 Baek San + 여3 Xunzi |

점검: 줄마다 앞뒤 무음·끝 100ms 레벨·첫/끝 3ms 진폭 통과, 줄 안 0.8초 이상 끊김 없음. 실제 나이감은 사장님 청취 확인 필요.
