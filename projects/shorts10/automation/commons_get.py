"""위키미디어 공용 그림 찾기·받기(12-31, 리야). 퍼블릭 도메인(PD)만 받고 출처표를 남김.
usage: python commons_get.py <out_dir> "검색어1" "검색어2" ... [--n 4] [--minw 900]
→ out_dir/c_XX.jpg + out_dir/credits.json (파일명·작가·라이선스·원본 주소)"""
import argparse, json, re, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

UA = {"User-Agent": "shorts-research-bot/0.1 (personal use)"}
API = "https://commons.wikimedia.org/w/api.php"


def get(url):
    import time
    for k in range(5):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 4:
                raise
            time.sleep(4 * (k + 1))


def search(q, n):
    p = {"action": "query", "format": "json", "generator": "search", "gsrsearch": q,
         "gsrnamespace": 6, "gsrlimit": n * 3, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
         "iiurlwidth": 1280}
    d = json.loads(get(API + "?" + urllib.parse.urlencode(p)))
    return sorted(d.get("query", {}).get("pages", {}).values(), key=lambda x: x.get("index", 0))


def strip(s):
    return re.sub(r"<[^>]+>", "", s or "").strip()


ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("q", nargs="+")
ap.add_argument("--n", type=int, default=4)
ap.add_argument("--minw", type=int, default=900)
a = ap.parse_args()
out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
cj = out / "credits.json"
cred = json.loads(cj.read_text(encoding="utf-8")) if cj.exists() else []
seen = {c["title"] for c in cred}
for q in a.q:
    got = 0
    for pg in search(q, a.n):
        if got >= a.n or pg["title"] in seen:
            continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        lic = strip(m.get("LicenseShortName", {}).get("value"))
        if not re.search(r"public domain|^PD|CC0", lic, re.I) or ii["width"] < a.minw or not re.search(r"\.(jpe?g|png|tiff?)$", pg["title"], re.I):
            continue
        fn = out / f"c_{len(cred) + 1:02d}.jpg"
        fn.write_bytes(get(ii.get("thumburl") or ii["url"]))
        cred.append({"file": fn.name, "q": q, "title": pg["title"], "w": ii["width"], "h": ii["height"],
                     "license": lic, "artist": strip(m.get("Artist", {}).get("value"))[:80],
                     "date": strip(m.get("DateTimeOriginal", {}).get("value"))[:40],
                     "page": ii["descriptionurl"]})
        seen.add(pg["title"]); got += 1; time.sleep(1.5)
        print(fn.name, ii["width"], "x", ii["height"], lic, "|", pg["title"][:70])
cj.write_text(json.dumps(cred, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(cred), "장 →", cj)
