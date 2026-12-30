"""채널 쇼츠 측정(12-30, 리야): 최근 N편 조회·길이·올린 날 → 중앙값, 100만+ 편 수, 하루 편수. 크롬 안 씀(yt-dlp).
usage: python channel_stats.py <채널주소> [N=20] [--json 저장경로]
"""
import concurrent.futures as cf
import json
import statistics
import subprocess
import sys
from datetime import date
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
Y = str(Path.home() / ".shopping-shorts" / "venv" / "Scripts" / "yt-dlp.exe")


def meta(i):
    r = subprocess.run([Y, "--encoding", "utf-8", "--js-runtimes", "node", "--skip-download", "--no-warnings", "--print",
                        "%(id)s\t%(view_count)s\t%(duration)s\t%(upload_date)s\t%(channel_follower_count)s\t%(title)s",
                        "https://www.youtube.com/shorts/" + i], capture_output=True, text=True, encoding="utf-8",
                       errors="replace")
    line = r.stdout.strip().splitlines()
    if not line:
        return {"id": i, "err": (r.stderr.strip().splitlines() or ["?"])[-1][:80]}
    f = line[-1].split("\t")
    num = lambda x: int(float(x)) if x not in ("NA", "None", "") else None
    return {"id": f[0], "views": num(f[1]), "dur": num(f[2]), "date": f[3], "subs": num(f[4]), "title": f[5]}


def main():
    url = sys.argv[1].rstrip("/")
    n = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 20
    out = sys.argv[sys.argv.index("--json") + 1] if "--json" in sys.argv else None
    r = subprocess.run([Y, "--encoding", "utf-8", "--flat-playlist", "--playlist-end", str(n), "--print", "%(id)s", url + "/shorts"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    ids = [x for x in r.stdout.split() if x]
    with cf.ThreadPoolExecutor(4) as ex:
        rows = list(ex.map(meta, ids))
    ok = [x for x in rows if x.get("views") is not None]
    for x in rows:
        print(f"{x['id']}\t{x.get('views')}\t{x.get('dur')}s\t{x.get('date')}\t{x.get('title') or x.get('err')}")
    if ok:
        v = [x["views"] for x in ok]
        ds = sorted(x["date"] for x in ok if x.get("date") and x["date"] != "NA")
        span = (date.fromisoformat(f"{ds[-1][:4]}-{ds[-1][4:6]}-{ds[-1][6:]}") -
                date.fromisoformat(f"{ds[0][:4]}-{ds[0][4:6]}-{ds[0][6:]}")).days + 1 if ds else None
        durs = [x["dur"] for x in ok if x.get("dur")]
        s = {"n": len(ok), "median_views": int(statistics.median(v)), "over_1m": sum(1 for x in v if x >= 1_000_000),
             "max": max(v), "per_day": round(len(ok) / span, 2) if span else None, "dur_min": min(durs),
             "dur_median": statistics.median(durs), "dur_max": max(durs), "subs": ok[0].get("subs"),
             "date_range": f"{ds[0]}~{ds[-1]}" if ds else None, "failed": len(rows) - len(ok)}
        print("# " + json.dumps(s, ensure_ascii=False))
        if out:
            Path(out).write_text(json.dumps({"summary": s, "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
