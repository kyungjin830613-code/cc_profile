"""유튜브 영상 라이선스·채널·설명 앞부분 확인 (v2, 12-31). usage: python yt_meta.py id1 id2 ... [--cookies-from-browser X]"""
import json, subprocess, sys

sys.stdout.reconfigure(encoding="utf-8")
extra = [a for a in sys.argv[1:] if a.startswith("--")]
ids = [a for a in sys.argv[1:] if not a.startswith("--")]
for i in ids:
    r = subprocess.run(["yt-dlp", "-J", "--skip-download", *extra, f"https://www.youtube.com/watch?v={i}"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    try:
        m = json.loads(r.stdout)
    except Exception:
        print(i, "ERR", r.stderr.strip()[-200:]); continue
    print(f'{i} | {m.get("license")} | {m.get("channel")} | {m.get("upload_date")} | {m.get("duration")}s | {m.get("height")}p | {m.get("title")[:60]}')
    print("   ", (m.get("description") or "").replace("\n", " ")[:220])
