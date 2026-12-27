#!/usr/bin/env python3
"""벤치마킹(한국찐반응·사랑해한국) 최근 상위 + 우리 한국바라기 최근 썸네일을 D:/riya/thumb_fix_1227 에 받는다 (저장소에는 목록만)."""
import subprocess, json, urllib.request, os, sys
OUT = "D:/riya/thumb_fix_1227"
CH = {"jjin": "UCsvPNw8nTRonXF1lj-crXeQ", "saranghae": "UCr_GaF8GeCO6q1GnCeBoVpA", "ours": "UCkUAfLKbv6n0A-3kXw7dkzw"}
ENV = dict(os.environ, PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
def _run(cid, n, extra):
    r = subprocess.run(["yt-dlp", "--flat-playlist", "-I", f"1:{n}", *extra,
                        "--print", "%(id)s\t%(view_count)s\t%(title)s", f"https://www.youtube.com/channel/{cid}/videos"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300, env=ENV)
    return [l.split("\t") for l in r.stdout.splitlines() if l.count("\t") == 2]
def lst(cid, n):
    views = {p[0]: (int(p[1]) if p[1].isdigit() else 0) for p in _run(cid, n, [])}   # 조회수는 기본 언어에서만 숫자로 나옴
    return [(p[0], views.get(p[0], 0), p[2]) for p in _run(cid, n, ["--extractor-args", "youtube:lang=ko"])]
def grab(vid, path):
    for q in ("maxresdefault", "hqdefault"):
        try:
            d = urllib.request.urlopen(f"https://i.ytimg.com/vi/{vid}/{q}.jpg", timeout=30).read()
            if len(d) > 5000:
                open(path, "wb").write(d); return q
        except Exception:
            pass
    return None
res = {}
j = lst(CH["jjin"], 32)           # 한국찐반응 하루 1~2편 → 최근 32편 ≈ 30일
j_top = sorted(j, key=lambda x: -x[1])[:20]
s = lst(CH["saranghae"], 30)
s_top = sorted(s, key=lambda x: -x[1])[:4]
o = lst(CH["ours"], 10)
for tag, rows, sub in (("jjin", j_top, "ref"), ("saranghae", s_top, "ref"), ("ours", o, "ours")):
    res[tag] = []
    for i, (vid, v, t) in enumerate(rows, 1):
        fn = f"{OUT}/{sub}/{tag}_{i:02d}_{vid}.jpg"
        q = grab(vid, fn)
        res[tag].append({"rank": i, "id": vid, "views": v, "title": t, "file": fn, "q": q})
json.dump(res, open(f"{OUT}/list.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for tag in res:
    for r in res[tag]:
        print(tag, r["rank"], r["id"], r["views"], r["title"][:70])
