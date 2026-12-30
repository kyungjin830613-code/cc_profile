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
 7. (12-30) 글자 잘림 검사: 글자 픽셀(연두·흰·노랑 채움 + 그 둘레 검은 테두리)이 위·아래·왼쪽·오른쪽 가장자리
    24px 안에 있으면 불합격. json 의 줄 상자도 같은 기준. 사장님 원문(12-30) "너 왜 글씨를 이따위로 썸네일에 너 이거 보이냐?"
    — 옛 틀은 윗줄을 y=10 에 놓아 테두리가 위 가장자리 14px 에 붙었고, 노랑 줄 상자는 724px(화면 밖)까지 내려갔는데
    관문은 json 숫자(글씨 높이·폭)만 보고 가장자리 여백은 보지 않아 통과시켰다.
(12-27 리야 최종 지시: '아래 줄 8~10자·오른쪽 아래 비우기'는 취소 — 벤치마킹도 재생시간 칸과 겹침)
"""
import argparse, hashlib, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

def core(t): return re.sub(r"[\s\"'“”‘’!?.,…~·]", "", t)

def ratio(im, box, test):
    c = im.crop(box); px = c.getdata(); n = sum(1 for p in px if test(p)); return n / (c.width * c.height)

ap = argparse.ArgumentParser(); ap.add_argument("img"); ap.add_argument("--bench", nargs="*", default=[]); ap.add_argument("--out")
ap.add_argument("--clip-only", action="store_true", help="다른 채널 틀: 1280x720 + 7번 글자 잘림 검사 + 360px 판만")
a = ap.parse_args()
out = a.out or os.path.dirname(os.path.abspath(a.img)); os.makedirs(out, exist_ok=True)
base = os.path.splitext(os.path.basename(a.img))[0]
fails, info = [], {}
mp = os.path.splitext(a.img)[0] + ".json"
m = json.load(open(mp, encoding="utf-8")) if os.path.exists(mp) and not a.clip_only else None
if a.clip_only: pass
elif not m: fails.append("틀 기록(json) 없음 → kjb_v3.py 로 글자를 얹지 않음")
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
# 7. 글자 잘림 검사 (가장자리 24px)
EDGE, EDGE_MAX = 24, 30  # 띠 안 글자 픽셀 30개 넘으면 불합격
import numpy as np
A = np.asarray(im).astype(np.int16); R_, G_, B_ = A[..., 0], A[..., 1], A[..., 2]
txt = ((G_ > 200) & (R_ < 160) & (B_ < 150)) | ((R_ > 220) & (G_ > 200) & (B_ < 90)) | ((R_ > 235) & (G_ > 235) & (B_ > 235))
blk = (R_ < 45) & (G_ < 45) & (B_ < 45)
# 글자색 픽셀 중 '검은 테두리와 붙은 것'만 글자로 봄(배경의 흰 물건 오검출 줄이기)
pad2 = np.pad(blk, 3); nb = np.zeros_like(blk)
for dy in (-3, 0, 3):
    for dx in (-3, 0, 3):
        nb |= pad2[3 + dy:3 + dy + H, 3 + dx:3 + dx + W]
near = np.zeros_like(txt)  # 글자 채움에서 11px 안의 검은 픽셀 = 테두리
pad = np.pad(txt & nb, 11)
for dy in range(-11, 12, 2):
    for dx in range(-11, 12, 2):
        near |= pad[11 + dy:11 + dy + H, 11 + dx:11 + dx + W]
glyph = (txt & nb) | (blk & near)
# 왼쪽·오른쪽은 글자 줄이 있는 높이만 본다(배경 가방·옷의 흰 무늬 오검출 방지). 글자 줄 = 테두리 붙은 글자색이 한 줄에 250px 넘는 행 ±12px
trow = (txt & nb).sum(1) > 250
trow = np.convolve(trow.astype(int), np.ones(25, int), "same") > 0
bands = {"위": glyph[:EDGE, :], "아래": glyph[H - EDGE:, :], "왼쪽": glyph[trow, :EDGE], "오른쪽": glyph[trow, W - EDGE:]}
edge = {k: int(v.sum()) for k, v in bands.items()}
rows = np.where((txt & nb)[:200].sum(1) > 15)[0]
info["edge_px"] = edge
info["top_text_first_row"] = int(rows.min()) if len(rows) else None
for k, n in edge.items():
    if n > EDGE_MAX: fails.append(f"글자 잘림: {k} 가장자리 {EDGE}px 안 글자 픽셀 {n}")
if m:
    for k, v in m["lines"].items():
        bx = v.get("box")
        if bx and min(bx[0], bx[1], W - bx[2], H - bx[3]) < EDGE:
            fails.append(f"글자 잘림: {k} 줄 상자 {bx} 가 가장자리 {EDGE}px 안")
if not a.clip_only:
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
