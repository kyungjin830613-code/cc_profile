"""위키미디어 커먼즈 영상 검색: 제목·길이·크기·라이선스·작가 (v2, 12-31)
usage: python commons_search.py "검색어1" "검색어2" ..."""
import json, sys, time, urllib.parse, urllib.request, re

sys.stdout.reconfigure(encoding="utf-8")
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "riya-shorts-research/1.0 (personal non-commercial test)"}


def get(params):
    for i in range(4):
        try:
            u = API + "?" + urllib.parse.urlencode({**params, "format": "json"})
            r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
            if "query" in r or "error" not in r:
                return r
        except Exception as e:
            print("  retry", e)
        time.sleep(3 * (i + 1))
    return {}


for q in sys.argv[1:]:
    print("==", q)
    r = get({"action": "query", "generator": "search", "gsrnamespace": 6, "gsrlimit": 20,
             "gsrsearch": q + " filetype:video", "prop": "imageinfo",
             "iiprop": "size|url|extmetadata|mediatype", "iiextmetadatafilter": "LicenseShortName|Artist"})
    for p in sorted((r.get("query", {}).get("pages", {}) or {}).values(), key=lambda x: x.get("index", 0)):
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "?")
        art = re.sub("<[^>]+>", "", md.get("Artist", {}).get("value", "?"))[:40]
        print(f'  {ii.get("duration", 0):6.1f}s {ii.get("width")}x{ii.get("height")} [{lic}] {art} | {p["title"]}')
    time.sleep(2)
