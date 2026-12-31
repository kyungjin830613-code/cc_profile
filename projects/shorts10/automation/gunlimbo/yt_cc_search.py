"""유튜브 '크리에이티브 커먼즈' 필터 검색 → 라이선스·길이·채널 확인 (v2, 12-31)
usage: python yt_cc_search.py "검색어" ..."""
import json, subprocess, sys, urllib.parse

sys.stdout.reconfigure(encoding="utf-8")
for q in sys.argv[1:]:
    url = "https://www.youtube.com/results?search_query=" + urllib.parse.quote(q) + "&sp=EgIwAQ%253D%253D"
    r = subprocess.run(["yt-dlp", "--flat-playlist", "-J", "--playlist-end", "12", url],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    print("==", q)
    try:
        es = json.loads(r.stdout).get("entries", [])
    except Exception:
        print("  ERR", r.stderr[-300:]); continue
    for e in es:
        print(f'  {e.get("duration") or 0:6.0f}s {e.get("view_count") or 0:>9} {e.get("channel", "")[:20]} | {e.get("title", "")[:60]} | {e.get("id")}')
