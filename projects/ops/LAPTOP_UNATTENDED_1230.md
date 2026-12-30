# 2026-12-30 노트북 무인 운영 설정 (리야 전달, 사장님 원문 지시)

## 화면이 안 꺼진 원인
- **충전 중 화면 끄기(VIDEOIDLE AC)가 0 = '안 함'으로 되어 있었음.** 프로그램 문제가 아니라 설정 자체가 '끄지 않음'이었다.
- `powercfg /requests`(화면을 붙잡는 프로그램 목록)는 관리자 권한이 필요해 확인하지 못함 → `admin_fix_1230.bat` 실행 시 `requests_1230.txt`에 기록됨. 30분 뒤에도 안 꺼지면 이 파일에서 DISPLAY 항목을 보고 `powercfg /requestsoverride`(관리자 필요)로 막는다.
- 화면 보호기: 꺼져 있음(ScreenSaveActive=0), 잠금도 0.

## 바꾼 설정 (전 → 후)
| 항목 | 전 | 후 | 결과 |
|---|---|---|---|
| 충전 중 화면 끄기 | 0(안 함) | 1800초(30분) | 성공 |
| 배터리 화면 끄기 | 0 | 0 | 그대로 |
| 충전 중 절전 | 0(안 함) | 0 | 그대로(이미 OK) |
| 충전 중 최대 절전 | 0 | 0 | 그대로 |
| 덮개 닫기(충전 중) | 0(아무것도 안 함) | 0 | 그대로. 배터리일 땐 1(절전) |
| 깨울 때 암호(CONSOLELOCK) AC/DC | 1/1(예) | 1/1 | **실패 - 관리자 필요.** 12-25에 0으로 했던 값이 1로 되돌아가 있었음 |
| 자리 비우면 다시 로그인(DelayLockInterval) | 0(매번) | 0xffffffff(안 함) | 성공 (12-25 값이 되돌아가 있었음) |
| 화면 보호기 잠금 ScreenSaverIsSecure | 0 | 0 | 그대로 |
| 동적 잠금 EnableGoodbye | 값 없음(꺼짐) | 0 | 성공 |
| 비활동 자동 잠금 InactivityTimeoutSecs | 없음 | - | 정책 없음 |

## 자동 로그인(확인만, 변경 안 함)
- AutoAdminLogon: 값 없음 → 재부팅하면 로그인 창 뜸.
- DevicePasswordLessBuildVersion: 0 → 'Windows Hello 로그인만 허용'은 이미 꺼짐.

## Claude 허용 창
- 백업: `claude_settings_backup_1230.json`
- settings.json allow에 git·py·python·yt-dlp·ffmpeg·ffprobe·node·npx·npm·curl·powercfg·reg query·dir·ls·cat·mkdir·cp·mv·copy·move·where·tasklist·playwriter 추가, deny에 rm -rf·del /s·format·git push --force 추가. JSON 검사 통과.
- 참고: 기존 allow에 이미 Bash·PowerShell 전체가 있었다. 그래도 창이 뜨는 건 ask 목록(rm, git push 등)과, 원격 세션의 권한 모드·폴더 밖 경로 때문이다. ask의 git push는 지우지 않았다.

## 실패·관리자 필요
1. CONSOLELOCK(깨울 때 암호) 0으로 바꾸기
2. `powercfg /requests` (화면 붙잡는 프로그램 확인)
3. `powercfg /export` 전원 백업 (0x522 권한 오류) — 대신 위 표에 전 값 기록
→ 셋 다 `D:\riya\연결점검\admin_fix_1230.bat` 한 번(우클릭 > 관리자 권한으로 실행)으로 처리됨.

## 사장님 직접 할 일 (순서대로)
1. `D:\riya\연결점검\admin_fix_1230.bat` 우클릭 → 관리자 권한으로 실행 → UAC '예'.
2. 설정 > 계정 > 로그인 옵션 > '추가 설정'의 'Windows Hello 로그인만 허용' 꺼짐 확인(현재 꺼짐).
3. Win+R → `netplwiz` → '사용자 이름과 암호를 입력해야 이 컴퓨터를 사용할 수 있음' 체크 해제 → 확인 → 비밀번호 2번 입력(사장님 직접). 체크 칸이 안 보이면 2번 설정을 다시 확인.
4. 같은 화면 '로그인 옵션 > 자리를 비운 경우 다시 로그인' = '안 함' 확인.
