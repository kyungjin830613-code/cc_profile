# 노트북 잠금 점검 (2026-12-30)

사장님 원문(12-18): "다시는 안꺼지게 점검 복구 잘해줘" / (12-30): "너 자꾸 왜이러니"

## 원인
- 충전 중(AC) **화면 끄기가 1분**(0x3c=60초)이었다. 이 노트북은 최신 대기(Modern Standby) 방식이라 화면이 꺼지면 바로 대기 모드로 들어간다.
- **절전 해제 시 암호(CONSOLELOCK)가 AC·DC 모두 1(예)**이다. 대기에서 깨면 잠금 화면이 뜬다.
- 이벤트 로그(System, Kernel-Power, 현지 시각): 12-30 00:11:06 "최신 대기 시작, 이유: Idle Timeout" → 10:11까지 아무 입력 없음 → 10:29 화면만 잠깐 켜짐(User Display Burst). 마지막 입력 약 10시간 전이라는 리야 관찰과 맞는다.
- 화면보호기·그룹 정책 InactivityTimeoutSecs·동적 잠금은 원인이 아니다(아래 표).
- 보안 로그 4800(잠금)은 관리자 권한이 없어 읽지 못했다.

## 점검 표 (전 → 후)
| 항목 | 전 | 후 | 비고 |
|---|---|---|---|
| 전원 구성표 | 균형 조정 381b4222… | 같음 | |
| 절전 해제 시 암호 AC (CONSOLELOCK) | 1 (예) | **1 (그대로)** | 바꾸려면 관리자 권한 필요 → 사장님 할 일 |
| 절전 해제 시 암호 DC | 1 | 1 | 손대지 않음 |
| 화면 끄기 AC (VIDEOIDLE) | 60초 | **0 (안 함)** | 1차 30분 → 리야 추가 지시로 '안 함'(관리자 권한 없이 잠금 막는 방법) |
| 화면 끄기 DC | 0(안 함) | 0 | 손대지 않음 |
| 절전 AC (STANDBYIDLE) | 0(안 함) | 0 | 이미 안 함 |
| 최대 절전 AC/DC | 0 / 0 | 0 / 0 | |
| 화면보호기 ScreenSaveActive | 0 | 0 | 꺼져 있음 |
| 화면보호기 암호 ScreenSaverIsSecure | 0 | 0 | 꺼져 있음 |
| ScreenSaveTimeOut | 없음 | 없음 | |
| 화면보호기 정책 키(HKCU Policies) | 없음 | 없음 | |
| InactivityTimeoutSecs(HKLM 정책) | 없음 | 없음 | |
| 동적 잠금 EnableGoodbye | 없음 | 없음 | 꺼짐 |
| DelayLockInterval(자리 비움 후 로그인) | 0(매번) | 0 | AC/DC 구분이 없어 손대지 않음 |

## 남은 문제
충전 중 화면 끄기를 '안 함'으로 바꿨으므로 충전 중에는 화면이 꺼지지 않고, 대기(Idle Timeout)로 들어가지 않아 잠금도 걸리지 않는다. 다만 전원 버튼·덮개 닫기·배터리로 전환되면 대기로 들어가고, 깨울 때 암호(CONSOLELOCK=1)가 여전히 걸린다. 그 경우까지 막으려면 아래 사장님 할 일(선택)이 필요하다.
기준값: VIDEOIDLE AC=0, STANDBYIDLE AC=0, CONSOLELOCK AC=1(관리자 필요라 그대로).

## 사장님 할 일 (선택, 관리자 권한, 1분)
시작 버튼 우클릭 → "터미널(관리자)" → 아래 두 줄 붙여 넣기 (충전 중만 바뀜, 배터리는 그대로):
```
powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 0
powercfg /SETACTIVE SCHEME_CURRENT
```
같은 창에서 전원 구성표 백업도 가능: `powercfg /export D:\riya\연결점검\전원구성표_백업_20261230.pow 381b4222-f694-41f0-9685-ff5bb260df2e`
(일반 권한으로는 export가 0x522 권한 오류로 실패해 0바이트 파일만 남음. 텍스트 백업은 `D:\riya\연결점검\잠금설정_백업_20261230.txt`)

## 되돌리는 법
- 화면 끄기 AC 30분으로: `powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_VIDEO VIDEOIDLE 1800` 후 `powercfg /SETACTIVE SCHEME_CURRENT` (Git Bash에서는 /옵션이 경로로 바뀌므로 cmd나 py subprocess로 실행)
- 화면 끄기 AC 원래 1분으로: `powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_VIDEO VIDEOIDLE 60` 후 `powercfg /SETACTIVE SCHEME_CURRENT`
- (사장님이 바꿨다면) 암호 AC 다시 켜기: 관리자 터미널에서 `powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 1` 후 `powercfg /SETACTIVE SCHEME_CURRENT`

## 사용한 스크립트
`D:\riya\연결점검\lock_read_1230.py`(읽기·백업), `D:\riya\연결점검\lock_fix_1230.py`(변경·확인)

(12-31 밤) 사장님 지시로 충전 중 화면 꺼짐 30분(1800초), 절전은 안 함 유지. 화면 꺼진 뒤 잠금 화면이 떠서 픽셀링·크롬 작업이 멈추면 아침 06:00 알림으로 PIN 요청
