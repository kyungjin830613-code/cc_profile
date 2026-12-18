# 노트북 연결 끊김 점검 (2026-12-18, 반짝이)

사장님 원문: "노트북이 왜 연결이 끊겼는지, 이게 노트북이 너무 과부하가 돼서 그런 건지 뭐 문제점을 찾아서 좀 점검을 좀 해줘."

노트북: HP OMEN (HyperX OMEN), Windows 11 Home 26300, RTX 5070 Laptop GPU (드라이버 610.91), RAM 23.1GB.
읽기만 했고 바꾼 설정은 없습니다. 원본 기록은 이 폴더의 `events_all.tsv`, `week_events.txt`, `power.txt`, `resources.txt`, `battery.html`에 있습니다.

## 결론
과부하보다는 **그래픽 드라이버(NVIDIA)가 멈추면서 화면·창 시스템이 통째로 굳은 것**이 원인입니다. 컴퓨터는 꺼지지 않았지만 화면 쪽이 멈춰 브리지가 끊겼고, 15:18에 전원 버튼으로 강제 종료한 뒤 다시 켜졌습니다.

## 시간순 근거 (KST)
| 시각 | 기록 | 뜻 |
|---|---|---|
| 10:14~11:31 | Kernel-Power 507/506 반복 (Reason=12, 덮개 열림, 외부 모니터 연결, AC 100%) | 1분쯤 지나 화면이 꺼질 때마다 '연결된 대기(Modern Standby)'로 들어갔다 깨기를 6번 반복 |
| 11:42:43 | Kernel-Power 507, HP Comm Recovery "Resume from Connected Standby" | 대기에서 깨어남 (이후 다시 대기로 들어가지 못함) |
| **11:43:44** | **nvlddmkm 153 "UCodeReset TDR occurred on GPUID:400"** | **NVIDIA 그래픽 드라이버가 응답하지 않아 강제 리셋.** 깨어난 지 정확히 1분 뒤, 화면이 꺼지려던 시점 |
| 11:44:34 | LiveKernelEvent 0x193 `dxgkrnl!ProcessDeadlockThread` | 그래픽 커널(dxgkrnl) 교착 상태 |
| 11:47:14 | LiveKernelEvent 0x1CC `win32kbase` 자원 시간 초과 | 창·화면 시스템이 멈춤 |
| 11:47 | myHP, DTS Sound 앱 응답 없음(HamTerminateHang) | 앱들이 연쇄로 굳음 |
| 11:55 | `D:\쇼핑쇼츠` 브리지 파일(bridge-pointer.json) 마지막 갱신 | 쇼핑쇼츠 브리지 끊김(11:54 보고와 일치) |
| 14:24 | 배터리 보고서 'Suspended' | 굳은 상태로 멈춤 |
| 14:55:36 | 이벤트 6008 "예기치 않은 종료" 기준 시각 | 마지막 정상 기록 |
| **15:18:45** | **Kernel-Power 41, PowerButtonTimestamp** | **전원 버튼으로 강제 종료** (정상 종료 아님, 블루스크린 아님 BugcheckCode=0) |
| 15:19:29 | 부팅 | 다시 켜짐, 15:59 ai-drama 브리지 재시작 |

참고: 어제 **12-17 18:52**에도 같은 GPU 오류(nvlddmkm 153)가 한 번 있었습니다(그때는 연결된 대기 중). 12-16에는 GPU 오류·강제 종료 기록이 없어, 그날 브리지가 작업을 받지 않은 건 다른 원인(대기 중 네트워크·앱 쪽)일 가능성이 큽니다.

## 원인 후보
1. **NVIDIA 드라이버 멈춤(TDR) → 화면 시스템 교착** (가장 유력). 근거: 11:43:44 TDR → 11:44 dxgkrnl 교착 → 11:47 win32k 시간 초과 → 15:18 전원 버튼 강제 종료.
2. **화면 끄기 1분 설정 때문에 '연결된 대기'로 자주 들락날락**하면서 GPU 전원 전환이 계속 일어남. 근거: AC 연결 상태 '디스플레이 끄기' = 60초(0x3c). 오전에만 대기 진입·복귀 6회, 사고는 복귀 1분 뒤(화면 꺼지는 시점). 픽셀링 렌더처럼 GPU를 쓰는 작업 중 이 전환이 겹치면 드라이버가 멈추기 쉬움.
3. **과부하는 주원인 아님.** 메모리 부족·디스크 오류·CPU 과열·윈도우 업데이트 재시작 기록이 없음. 지금 메모리 74%(남은 5.9GB), 크롬 3.3GB·claude 1.8GB·ChatGPT 1.1GB 순. 넉넉하진 않지만 끊김 기록과 직접 관련 없음.

## 전원 설정 (현재 값)
- 지원 대기 방식: S0 저전원 유휴(연결된 대기, 네트워크 연결됨), 최대 절전. S3 없음.
- 절전(standby) AC 0 / DC 0, 최대 절전(hibernate) AC 0 / DC 0 → **이미 '안 함'이라 바꾸지 않음**.
- 디스플레이 끄기: AC **60초**, DC 0.
- 절전 해제 타이머: AC 사용.
- `powercfg /requests`는 관리자 권한이 필요해 건너뜀.

## 바꾼 것
없음. (허용된 변경은 AC 절전·최대 절전을 0으로 하는 것이었는데 이미 0이었습니다.)

## 제안 (사장님 확인 후)
1. **AC 연결 시 화면 끄기를 60초 → 30분 이상 또는 '안 함'으로.** 이 노트북은 화면이 꺼지면 바로 연결된 대기로 들어가므로, 렌더·브리지 작업 중 GPU 전환을 줄일 수 있음. 명령: `powercfg /change monitor-timeout-ac 30`
2. **NVIDIA 드라이버 점검·갱신**(현재 610.91). HP OMEN Gaming Hub 또는 NVIDIA 앱에서 최신 Studio 드라이버로. 이틀 연속 TDR이 났으므로 우선순위 높음.
3. 픽셀링 렌더 같은 긴 GPU 작업은 화면을 켜 둔 채 돌리기. 외부 모니터 연결 상태에서 덮개를 열어 둔 지금 구성은 유지.
4. 같은 증상이 다시 나면 전원 버튼 대신 먼저 `Win+Ctrl+Shift+B`(그래픽 드라이버 재시작)를 눌러 보기. 화면만 굳은 경우 재부팅 없이 풀릴 수 있음.

## 여유 공간
C 213GB, D 360GB (충분).

## 적용 (12-18 16:2x, 사장님 원문 "그래 둘 다 진행해")
| 항목 | 전 | 후 | 상태 |
|---|---|---|---|
| AC 화면 끄기 (VIDEOIDLE) | 0x3c = 60초 | 0x708 = 30분 | ✅ 적용·확인 |
| NVIDIA 드라이버 | 610.91 | 621.47 Game Ready (2026-12-01, nvidia.com 공식, notebook DCH WHQL) | ⏳ 설치 시작, **UAC 창 대기 중** |

- 드라이버: NVIDIA 공식 조회(psid 133 / pfid 1077, RTX 5070 Laptop)에서 노트북용 Studio 드라이버는 나오지 않아 Game Ready 최신 621.47 사용. 파일 `D:\riya\연결점검\nvidia\621.47-notebook-win10-win11-64bit-international-dch-whql.exe` (1.04GB, SHA256 8b85d8d1…8d7cd5). 실행 옵션 `-s -noreboot`(빠른 설치·기존 설정 유지, 클린 설치 아님, 자동 재부팅 안 함).
- 설치 전 확인: GPU 사용 0%, 픽셀링·ffmpeg 렌더 프로세스 없음.
- UAC(consent.exe) 창이 떠 있음 → 사장님 쪽에서 '예'를 눌러야 설치 진행. 설치 뒤 `nvidia-smi`로 버전 확인 필요.

## 브리지 자동 실행·재발 방지 (사장님 원문 "다시는 안꺼지게 점검 복구 잘해줘")
| 항목 | 전 | 후 | 상태 |
|---|---|---|---|
| 쇼핑쇼츠 브리지 (`D:\쇼핑쇼츠`) | 15:18 강제 종료 뒤 꺼짐 | 16:30 새 창(cmd, 제목 riya-shopping)으로 켜짐, bridge-pointer.json 16:30 갱신, 하위 세션 동작 확인 | ✅ |
| 자동 재시작 배치 | 없음 | `D:\riya\연결점검\riya-bridge-aidrama.bat`, `riya-bridge-shopping.bat` (claude remote-control 종료 시 15초 뒤 다시 실행하는 반복) | ✅ |
| 시작 프로그램 | `Claude 원격제어(ai-drama).lnk` 1개 (PowerShell → claude remote-control, ai-drama만) | `riya-bridge-aidrama.lnk`, `riya-bridge-shopping.lnk` 2개. 기존 lnk는 `D:\riya\연결점검\백업_시작프로그램\`으로 옮김(복사본 포함) | ✅ 다음 로그인부터 적용. 지금 ai-drama 브리지는 그대로 |
| 작업 스케줄러 | claude 관련 항목 없음 | 변경 없음 | — |
| 윈도우 업데이트 사용 시간 | 09:00~03:00 (18시간, HKLM ActiveHoursStart 9 / End 3) | 변경 안 함. 이미 최대 18시간이고 새벽 3시~9시만 재시작 가능. 08:00~02:00으로 옮기려면 설정 > Windows 업데이트 > 고급 옵션 > 사용 시간에서 직접(관리자 레지스트리라 건드리지 않음) | ➖ |
| AC 덮개 닫기 (LIDACTION) | 1 = 절전 | 0 = 아무 것도 안 함 (DC는 1 그대로) | ✅ 적용·확인 |

남은 일: ① UAC '예' 누르기 → 드라이버 설치 완료 확인 ② 다음 재부팅 때 브리지 2개가 각각 한 번씩만 뜨는지 확인.
