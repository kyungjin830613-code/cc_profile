#!/usr/bin/env python3
"""한국바라기·세계가 고른 한국·반한세계 썸네일 검수 관문 (12-27, 반짝이)

사장님 원문(12-27): "검수도 안하고 업로드하냐"  /  "이거보라고 씨발"(한국찐반응 캡처) — 합격 못 하면 Studio에 넣지 않는다.

python thumb_gate.py 썸네일.jpg [--bench 벤치1.jpg 벤치2.jpg 벤치3.jpg] [--out 폴더]
검사(하나라도 걸리면 불합격, 종료 코드 1):
 1. kjb_v3.py 가 남긴 <썸네일>.json 이 있고, 해시가 그림과 같음(글자를 우리 틀로 얹었는지)
 2. 1280x720
 3. 윗줄: '한국'으로 시작, 따옴표 인용, 글자 12~22자, 글씨 높이 ≥ 11.5%, 가로 ≥ 1150px(꽉 참), 가로 비율 ≥ 0.55
 4. 흰 줄·노랑 줄: 각 14~26자, 글씨 높이 ≥ 9.5%, 가로 ≥ 1100px
 5. 그림 실측: 위 13% 안 연두 글자 픽셀 ≥ 6%, 아래 11% 안 노랑 글자 픽셀 ≥ 6%, 그 위 11% 안 흰 글자 픽셀 ≥ 6%
 6. 휴대폰 크기 360px 판과 벤치마킹 상위 3개 나란히 비교판 저장(사람 눈 확인용)
(12-27 리야 최종 지시: '아래 줄 8~10자·오른쪽 아래 비우기'는 취소 — 벤치마킹도 재생시간 칸과 겹침)
"""
import argparse, hashlib, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

def core(t): return re.sub(r"[\s\"'“”‘’!?.,…~·]", "", t)

def ratio(im, box, test):
    c = im.crop(box); px = c.getdata(); n = sum(1 for p in px if test(p)); return n / (c.width * c.height)

ap = argparse.ArgumentParser(); ap.add_argument("img"); ap.add_argument("--bench", nargs="*", default=[]); ap.add_argument("--out")
a = ap.parse_args()
out = a.out or os.path.dirname(os.path.abspath(a.img)); os.makedirs(out, exist_ok=True)
base = os.path.splitext(os.path.basename(a.img))[0]
fails, info = [], {}
mp = os.path.splitext(a.img)[0] + ".json"
m = json.load(open(mp, encoding="utf-8")) if os.path.exists(mp) else None
if not m: fails.append("틀 기록(json) 없음 → kjb_v3.py 로 글자를 얹지 않음")
elif m.get("sha1") != hashlib.sha1(open(a.img, "rb").read()).hexdigest(): fails.append("json 해시와 그림이 다름(나중에 고친 그림)")
im = Image.open(a.img).convert("RGB")
if im.size != (1280, 720): fails.append(f"크기 {im.size}")
if m:
    L = m["lines"]; t = L["top"]
    if not core(t["text"]).startswith("한국"): fails.append("윗줄이 '한국'으로 시작 안 함")
    if not re.match(r'^\s*["“]', t["text"]): fails.append("윗줄 따옴표 없음")
    if not 12 <= t["chars"] <= 22: fails.append(f"윗줄 {t['chars']}자")
    if t["cap_pct"] < 11.5: fails.append(f"윗줄 글씨 {t['cap_pct']}%")
    if t["width_px"] < 1150: fails.append(f"윗줄 폭 {t['width_px']}px")
    if t["x_scale"] < 0.55: fails.append(f"윗줄 너무 눌림 {t['x_scale']}")
    for k in ("l1", "l2"):
        x = L[k]
        if not 14 <= x["chars"] <= 26: fails.append(f"{k} {x['chars']}자")
        if x["cap_pct"] < 9.5: fails.append(f"{k} 글씨 {x['cap_pct']}%")
        if x["width_px"] < 1100: fails.append(f"{k} 폭 {x['width_px']}px")
    info = {k: (v["text"], v["chars"], v["cap_pct"], v["width_px"]) for k, v in L.items()}
W, H = im.size
g = ratio(im, (0, 0, W, int(H * .13)), lambda p: p[1] > 200 and p[0] < 150 and p[2] < 140)
y = ratio(im, (0, int(H * .89), W, H), lambda p: p[0] > 220 and p[1] > 200 and p[2] < 90)
w = ratio(im, (0, int(H * .77), W, int(H * .88)), lambda p: p[0] > 235 and p[1] > 235 and p[2] > 235)
info["px"] = {"green_top": round(g, 3), "white_l1": round(w, 3), "yellow_l2": round(y, 3)}
if g < .06: fails.append(f"윗줄 연두 픽셀 {g:.3f}")
if w < .06: fails.append(f"흰 줄 픽셀 {w:.3f}")
if y < .06: fails.append(f"노랑 줄 픽셀 {y:.3f}")
# 360px 판 + 벤치마킹 나란히
s360 = im.resize((360, 203), Image.LANCZOS); p360 = os.path.join(out, base + "_360.jpg"); s360.save(p360, quality=90)
tiles = [(base + (" 합격" if not fails else " 불합격"), s360)] + [(os.path.basename(b)[:30], Image.open(b).convert("RGB").resize((360, 203), Image.LANCZOS)) for b in a.bench[:3]]
f = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 14)
board = Image.new("RGB", (len(tiles) * 368 + 8, 203 + 30 + 8), "white"); d = ImageDraw.Draw(board)
for i, (lab, t_) in enumerate(tiles):
    board.paste(t_, (8 + i * 368, 30)); d.text((8 + i * 368, 6), lab, fill="red" if i == 0 and fails else "black", font=f)
pb = os.path.join(out, base + "_비교판.jpg"); board.save(pb, quality=90)
res = {"img": a.img, "pass": not fails, "fails": fails, "info": info, "p360": p360, "board": pb}
json.dump(res, open(os.path.join(out, base + "_gate.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(("관문 합격" if not fails else "관문 불합격: " + " / ".join(fails)), "|", pb)
sys.exit(0 if not fails else 1)
