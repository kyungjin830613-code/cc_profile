import json, math, random, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
FB = BASE + "/fonts/p/package/dist/public/static/Pretendard-Black.otf"
FXB = BASE + "/fonts/p/package/dist/public/static/Pretendard-ExtraBold.otf"
topo = json.load(open(BASE + "/geo/package/countries-50m.json"))

# ---------- topojson decode ----------
sc, tr = topo["transform"]["scale"], topo["transform"]["translate"]
arcs = []
for a in topo["arcs"]:
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy
        pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
    arcs.append(pts)

def ring(idx):
    pts = []
    for i in idx:
        seg = arcs[i] if i >= 0 else arcs[~i][::-1]
        pts.extend(seg if not pts else seg[1:])
    return pts

countries = {}
for g in topo["objects"]["countries"]["geometries"]:
    polys = []
    if g["type"] == "Polygon":
        polys = [g["arcs"]]
    elif g["type"] == "MultiPolygon":
        polys = g["arcs"]
    countries[g.get("id")] = [[ring(r) for r in p] for p in polys]

def draw_map(size, lon0, lon1, lat1, lat0, land, ocean, border, hi=None, scale_up=2):
    W, H = size[0] * scale_up, size[1] * scale_up
    im = Image.new("RGB", (W, H), ocean)
    d = ImageDraw.Draw(im)
    def P(lo, la):
        return ((lo - lon0) / (lon1 - lon0) * W, (lat1 - la) / (lat1 - lat0) * H)
    hi = hi or {}
    for cid, polys in countries.items():
        col = hi.get(cid, land)
        for p in polys:
            outer = [P(*q) for q in p[0]]
            if len(outer) > 2:
                d.polygon(outer, fill=col, outline=border)
    return im.resize(size, Image.LANCZOS), P

def grad_text(canvas, xy, text, font, top=(255, 236, 196), bot=(247, 160, 60),
              outline=10, shadow=(14, 14), anchor="mm"):
    W, H = canvas.size
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).text(xy, text, font=font, fill=255, anchor=anchor)
    omask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(omask).text(xy, text, font=font, fill=255, anchor=anchor,
                               stroke_width=outline, stroke_fill=255)
    # shadow
    sh = ImageChops.offset(omask, shadow[0], shadow[1])
    canvas.paste((0, 0, 0), (0, 0), sh)
    canvas.paste((0, 0, 0), (0, 0), omask)
    bbox = mask.getbbox()
    g = Image.new("RGB", (W, H))
    y0, y1 = bbox[1], bbox[3]
    arr = np.zeros((H, W, 3), dtype=np.uint8)
    t = np.clip((np.arange(H) - y0) / max(1, y1 - y0), 0, 1)[:, None]
    for c in range(3):
        arr[:, :, c] = (top[c] * (1 - t) + bot[c] * t).astype(np.uint8)
    g = Image.fromarray(arr)
    canvas.paste(g, (0, 0), mask)

def blue_bg(size, c0=(24, 118, 186), c1=(12, 70, 132), noise=True):
    W, H = size
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt(((xx - W * 0.55) / W) ** 2 + ((yy - H * 0.35) / H) ** 2)
    t = np.clip(r / 0.8, 0, 1)[..., None]
    arr = np.array(c0) * (1 - t) + np.array(c1) * t
    if noise:
        arr += np.random.default_rng(1).normal(0, 4, arr.shape)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))

def graticule(im, color, step=60, width=3, alpha=60):
    W, H = im.size
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    cx, cy, R = W / 2, H / 2, W * 0.42
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=color + (alpha,), width=width)
    for k in (1, 2):
        rx = R * math.cos(math.radians(k * 30))
        d.ellipse([cx - rx, cy - R, cx + rx, cy + R], outline=color + (alpha,), width=width)
    for k in range(-2, 3):
        y = cy + R * math.sin(math.radians(k * 30))
        hw = R * math.cos(math.radians(k * 30))
        d.line([cx - hw, y, cx + hw, y], fill=color + (alpha,), width=width)
    d.line([cx, cy - R, cx, cy + R], fill=color + (alpha,), width=width)
    return Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")

os.makedirs(OUT, exist_ok=True)

# ================= LOGO A: 궁금소 결 (파랑 바탕 + 주황 그라데이션 굵은 글자 한 줄) =========
S = 800
la = blue_bg((S, S))
grad_text(la, (S / 2 - 6, S / 2 - 6), "왜냐하면", ImageFont.truetype(FB, 170), outline=9, shadow=(12, 12))
la.save(OUT + "/logo_A.png", optimize=True)

# ================= LOGO B: 큰 '왜?' + 지구 선 + 아래 '왜냐하면' =========
lb = blue_bg((S, S))
lb = graticule(lb, (255, 255, 255), alpha=55, width=4)
grad_text(lb, (S / 2 - 8, S / 2 - 60), "왜?", ImageFont.truetype(FB, 360), outline=12, shadow=(16, 16))
d = ImageDraw.Draw(lb)
d.text((S / 2, 628), "왜냐하면", font=ImageFont.truetype(FB, 104), fill=(255, 255, 255),
       anchor="mm", stroke_width=8, stroke_fill=(0, 0, 0))
lb.save(OUT + "/logo_B.png", optimize=True)

# ================= BANNERS =========
BW, BH = 2560, 1440
SAFE = (507, 508, 2053, 931)  # 1546x423 centered
band_y0, band_y1 = 500, 940

def banner(variant):
    navy = (4, 16, 38) if variant == "A" else (8, 38, 82)
    b = Image.new("RGB", (BW, BH), navy)
    bh = band_y1 - band_y0
    if variant == "A":
        hi = {"840": (40, 120, 230), "192": (230, 60, 50), "124": (30, 80, 160), "643": (120, 40, 40),
              "156": (150, 50, 40), "410": (60, 150, 240), "376": (70, 140, 240), "682": (200, 140, 40),
              "032": (40, 120, 230), "818": (190, 130, 40), "276": (90, 90, 110), "826": (90, 90, 110)}
        mp, P = draw_map((BW, bh), -128, 152, 60, 11, land=(38, 50, 70), ocean=(8, 18, 36),
                         border=(70, 90, 120), hi=hi)
    else:
        hi = {"840": (247, 160, 60), "192": (247, 160, 60), "410": (247, 160, 60),
              "376": (247, 160, 60), "124": (247, 160, 60), "032": (247, 160, 60)}
        mp, P = draw_map((BW, bh), -128, 152, 60, 11, land=(70, 140, 200), ocean=(18, 84, 150),
                         border=(120, 180, 230), hi=hi)
    mp = mp.convert("RGBA")
    ov = Image.new("RGBA", mp.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    # arcs (관계선) 미국-쿠바, 미국-한국 등
    def arc(a, c, col, w=6):
        x0, y0 = P(*a); x1, y1 = P(*c)
        x0, y0, x1, y1 = [v / 2 for v in (x0, y0, x1, y1)]
        mx, my = (x0 + x1) / 2, max(60, min(y0, y1) - abs(x1 - x0) * 0.12 - 30)
        pts = []
        for i in range(41):
            t = i / 40
            pts.append(((1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1,
                        (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1))
        d.line(pts, fill=col, width=w, joint="curve")
        d.ellipse([x1 - 10, y1 - 10, x1 + 10, y1 + 10], fill=col)
        d.ellipse([x0 - 8, y0 - 8, x0 + 8, y0 + 8], fill=col)
    acol = (255, 210, 120, 230)
    arc((-98, 39), (-79, 21.5), acol)
    arc((-3, 52), (35, 31.5), acol)
    arc((-100, 45), (128, 36.5), acol, 5)
    arc((45, 24), (104, 35), acol, 5)
    # ? pins
    qf = ImageFont.truetype(FB, 64)
    for lo, la_ in [(-80, 22), (127.5, 37), (35, 31.5), (10, 49), (100, 35), (-98, 40)]:
        x, y = [v / 2 for v in P(lo, la_)]
        d.ellipse([x - 34, y - 90, x + 34, y - 22], fill=(255, 255, 255, 235), outline=(0, 0, 0, 255), width=4)
        d.text((x, y - 56), "?", font=qf, fill=(230, 60, 50, 255) if variant == "A" else (18, 84, 150, 255), anchor="mm")
        d.polygon([(x - 12, y - 28), (x + 12, y - 28), (x, y - 6)], fill=(255, 255, 255, 235))
    mp = Image.alpha_composite(mp, ov)
    # darken center for text
    W2, H2 = mp.size
    xx = np.arange(W2)
    v = np.exp(-((xx - W2 / 2) / 520.0) ** 2)
    shade = (v * (170 if variant == "A" else 140)).astype(np.uint8)
    sh = Image.fromarray(np.tile(shade, (H2, 1)), "L")
    darkc = (0, 8, 24) if variant == "A" else (6, 36, 78)
    mp.paste(Image.new("RGBA", mp.size, darkc + (255,)), (0, 0), sh)
    b.paste(mp.convert("RGB"), (0, band_y0))
    dd = ImageDraw.Draw(b)
    # 궁금소식 흰 실선 + 점선
    for y in (band_y0 - 6, band_y1 + 2):
        dd.rectangle([0, y, BW, y + 4], fill=(240, 240, 240))
    for y in (band_y0 + 14, band_y1 - 16):
        for x in range(0, BW, 14):
            dd.rectangle([x, y, x + 5, y + 3], fill=(230, 230, 230))
    # 글자
    grad_text(b, (BW / 2 - 4, 668), "왜냐하면", ImageFont.truetype(FB, 150), outline=9, shadow=(10, 10))
    dd = ImageDraw.Draw(b)
    dd.text((BW / 2, 812), "세상 돌아가는 모든 '왜?' 10분 만에", font=ImageFont.truetype(FB, 72),
            fill=(255, 255, 255), anchor="mm", stroke_width=6, stroke_fill=(0, 0, 0))
    dd.text((BW / 2, 1010), "매주 새 이야기", font=ImageFont.truetype(FXB, 46),
            fill=(220, 228, 240), anchor="mm")
    b.save(OUT + f"/banner_{variant}.jpg", quality=88, optimize=True)
    return b

ba = banner("A"); bb = banner("B")

# ============ 휴대폰 크기 확인 ============
chk = OUT + "/_check"; os.makedirs(chk, exist_ok=True)
for n in ("A", "B"):
    im = Image.open(OUT + f"/logo_{n}.png").resize((98, 98), Image.LANCZOS)
    m = Image.new("L", (98, 98), 0); ImageDraw.Draw(m).ellipse([0, 0, 97, 97], fill=255)
    c = Image.new("RGB", (98, 98), (255, 255, 255)); c.paste(im, (0, 0), m)
    c.save(chk + f"/logo_{n}_98.png")
    bn = Image.open(OUT + f"/banner_{n}.jpg").crop(SAFE)
    bn.resize((360, int(360 * 423 / 1546)), Image.LANCZOS).save(chk + f"/banner_{n}_phone360.png")

# ============ 비교판 ============
board = Image.new("RGB", (1600, 1000), (245, 245, 245))
bd = ImageDraw.Draw(board)
f = ImageFont.truetype(FXB, 34)
bd.text((40, 24), "「왜냐하면」 간판 시안 (01-01)", font=f, fill=(20, 20, 20))
for i, n in enumerate(("A", "B")):
    lg = Image.open(OUT + f"/logo_{n}.png").resize((260, 260))
    board.paste(lg, (40, 90 + i * 450))
    bd.text((40, 360 + i * 450), f"로고 {n}", font=f, fill=(20, 20, 20))
    bn = Image.open(OUT + f"/banner_{n}.jpg").resize((1200, 675))
    bn = bn.crop((0, 200, 1200, 470))
    board.paste(bn, (340, 90 + i * 450))
    bd.text((340, 370 + i * 450), f"배너 {n} (가운데 띠 부분)", font=f, fill=(20, 20, 20))
    s98 = Image.open(chk + f"/logo_{n}_98.png"); board.paste(s98, (1440, 380 + i * 450 - 60))
board.save(OUT + "/board.jpg", quality=88, optimize=True)
print("done")
