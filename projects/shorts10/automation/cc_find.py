"""CC BY 원본 찾기(12-30, 리야). 유튜브 '크리에이티브 커먼즈' 필터 검색 → 영상마다 정보 확인 →
CC BY + 720p 이상 + 길이 제한 + 모음/랭킹/재업로드 제목 제외만 남긴다. 크롬 안 씀(yt-dlp만).
usage: python cc_find.py "검색어1" "검색어2" ... [--n 20] [--max 600] [--minh 720]
결과: id|높이|길이|채널|제목 (표준출력, 탭 구분)
"""
import argparse
import concurrent.futures as cf
import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
Y = str(Path.home() / ".shopping-shorts" / "venv" / "Scripts" / "yt-dlp.exe")
BAD = re.compile(r"compilation|ranking|rank|top ?\d|moments|best of|funniest|try not|#shorts.*#|모음|순위|reaction|cartoon|"
                 r"animation|game|mv|music|trailer|comic|dub", re.I)


def search(q, n):
    url = "https://www.youtube.com/results?search_query=" + urllib.parse.quote_plus(q) + "&sp=EgIwAQ%253D%253D"
    r = subprocess.run([Y, "--flat-playlist", "--playlist-end", str(n), "--print", "%(id)s\t%(title)s", url],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = []
    for line in r.stdout.splitlines():
        if "\t" in line:
            i, t = line.split("\t", 1)
            if not BAD.search(t):
                out.append(i)
    return out


def info(i):
    r = subprocess.run([Y, "--js-runtimes", "node", "-J", "--no-playlist", "https://www.youtube.com/watch?v=" + i],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    try:
        j = json.loads(r.stdout)
    except Exception:
        return None
    if not isinstance(j, dict):
        return None
    vf = [f for f in (j.get("formats") or []) if f.get("vcodec") not in (None, "none")]
    h = max([min(f.get("width") or 0, f.get("height") or 0) for f in vf] or [0])  # 짧은 변(세로 영상도 정확히)
    return {"id": i, "license": j.get("license") or "", "h": h, "dur": j.get("duration") or 0,
            "ch": j.get("channel") or "", "title": j.get("title") or "", "views": j.get("view_count") or 0,
            "w": j.get("width"), "hh": j.get("height")}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("q", nargs="+")
    ap.add_argument("--n", type=int, default=20)
    ap.add_argument("--max", type=float, default=600)
    ap.add_argument("--minh", type=int, default=720)
    a = ap.parse_args()
    ids = []
    with cf.ThreadPoolExecutor(4) as ex:
        for lst in ex.map(lambda q: search(q, a.n), a.q):
            ids += [i for i in lst if i not in ids]
    with cf.ThreadPoolExecutor(8) as ex:
        infos = [x for x in ex.map(info, ids) if x]
    ok = [x for x in infos if "Attribution" in x["license"] and x["h"] >= a.minh and 0 < x["dur"] <= a.max]
    ok.sort(key=lambda x: -x["views"])
    for x in ok:
        print(f"{x['id']}\t{x['h']}p\t{x['dur']}s\t{x['views']}회\t{x['ch']}\t{x['title']}")
    print(f"# 후보 {len(ids)}개 중 통과 {len(ok)}개", file=sys.stderr)
