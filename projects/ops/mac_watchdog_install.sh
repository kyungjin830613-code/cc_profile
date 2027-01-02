#!/bin/bash
# 맥미니 리야 연결 감시 장치 설치 (01-02)
# 5분마다 'claude remote-control'이 살아 있는지 보고, 꺼져 있으면 ~/work/riya-start.command를 다시 연다.
# 비밀번호·토큰 없음. 지울 때: launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.riya.watchdog.plist
set -e
W="$HOME/work"
mkdir -p "$W/logs" "$HOME/Library/LaunchAgents"

if [ ! -f "$W/riya-start.command" ]; then
  echo "riya-start.command 가 없습니다. 리야에게 이 화면을 보내 주세요."
  exit 1
fi

cat > "$W/riya-watchdog.sh" <<'EOF'
#!/bin/bash
LOG="$HOME/work/logs/watchdog.log"
if ! /usr/bin/pgrep -f "claude remote-control" >/dev/null 2>&1; then
  echo "$(date '+%F %T') 꺼져 있어 다시 켬" >> "$LOG"
  /usr/bin/open -a Terminal "$HOME/work/riya-start.command"
fi
EOF
chmod +x "$W/riya-watchdog.sh"

PL="$HOME/Library/LaunchAgents/com.riya.watchdog.plist"
cat > "$PL" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.riya.watchdog</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$W/riya-watchdog.sh</string></array>
  <key>StartInterval</key><integer>300</integer>
  <key>RunAtLoad</key><false/>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)" "$PL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PL"
launchctl print "gui/$(id -u)/com.riya.watchdog" >/dev/null && echo "✅ 리야 감시 장치 설치 완료 (5분마다 확인)"
