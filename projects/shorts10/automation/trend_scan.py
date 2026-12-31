"""해외 터진 쇼츠 표 만들기(12-31, 리야): ytsearch 여러 검색어 → 상세(조회·올린 날·길이) → 최근 N일·조회순 표.
usage: python trend_scan.py out.json "query1" "query2" ... [--n 12] [--days 14]
"""
import json
import subprocess
import sys
import datetime as dt
from concurrent.futures import ThreadPoolExecutor

sys.stdout.reconfigure(encoding="utf-8")
args = sys.argv[1:]
n, days = 12, 14
if "--n" in args:
    i = args.index("--n"); n = int(args[i + 1]); del args[i:i + 2]
if "--days" in args:
    i = args.index("--days"); days = int(args[i + 1]); del args[i:i + 2]
out, queries = args[0], args[1:]
COOK = []


def flat(q):
    import urllib.parse
    # 검색 결과에는 쇼츠가 거의 안 잡힘 → 해시태그 쇼츠 탭(q = 해시태그 글자)
    url = "https://www.youtube.com/hashtag/" + urllib.parse.quote(q) + "/shorts"
    r = subprocess.run(["yt-dlp", "--flat-playlist", "--playlist-end", str(n * 3), "-j", url], capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    res = []
    for l in r.stdout.splitlines():
        try:
            e = json.loads(l)
        except Exception:
            continue
        res.append(e)
    return res[:n]


def detail(vid):
    r = subprocess.run(["yt-dlp", *COOK, "-j", "--skip-download", f"https://www.youtube.com/shorts/{vid}"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode or not r.stdout.strip():
        return {"id": vid, "err": r.stderr.strip()[-160:]}
    j = json.loads(r.stdout.splitlines()[-1])
    return {"id": vid, "title": j.get("title"), "channel": j.get("channel"), "views": j.get("view_count") or 0,
            "date": j.get("upload_date"), "dur": j.get("duration"), "license": j.get("license"),
            "w": j.get("width"), "h": j.get("height"), "subs": j.get("channel_follower_count")}


seen, cand = set(), []
with ThreadPoolExecutor(6) as ex:
    for q, res in zip(queries, ex.map(flat, queries)):
        for e in res:
            if e.get("id") and e["id"] not in seen:
                seen.add(e["id"]); cand.append((q, e["id"]))
    print(f"후보 {len(cand)}", flush=True)
    dets = list(ex.map(detail, [c[1] for c in cand]))
cut = (dt.date.today() - dt.timedelta(days=days)).strftime("%Y%m%d")
rows = []
for (q, _), d in zip(cand, dets):
    d["query"] = q
    rows.append(d)
rows.sort(key=lambda r: -(r.get("views") or 0))
json.dump(rows, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
ok = [r for r in rows if not r.get("err") and (r.get("date") or "0") >= cut]
print(f"상세 {len([r for r in rows if not r.get('err')])} / 오류 {len([r for r in rows if r.get('err')])} / 최근{days}일 {len(ok)}")
for r in ok[:40]:
    print(f"{r['views']:>11,} | {r['date']} | {r['dur']}s | {r['channel'][:22]} | {r['title'][:60]} | {r['id']} | {r['query']}")
