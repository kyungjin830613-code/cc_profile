#!/usr/bin/env python3
"""한국바라기 썸네일 틀 v3 — 한국찐반응 실물 공식 (12-27, 반짝이)

사장님 원문(12-27 19:13): "너 썸네일 이따위로 만들래?"  /  (12-27) "이거보라고 씨발" (한국찐반응 캡처)
사장님 원문(12-16): "리야 항상 썸네일은 내가 만들던대로 통일시키고 후킹강한 썸네일이 항상 중요해"

한국찐반응 최근 30일 조회 상위 20편을 360px로 나란히 놓고 잰 값(THUMB_FIX_1227.md)으로 고정:
- 윗줄: 연두 따옴표 한 줄 "한국 ○○이/가 [외국 무리] [다 망쳐놨다/난리 났다/다 버려놨다]". 가로 꽉(1240px 이상),
  글씨 높이 화면의 12%(약 86px), 검은 테두리 9px. 글자 수 12~22자(따옴표·부호 빼고). 반드시 '한국'으로 시작.
- 아래 흰 줄 = 원래 상태("~하던 미국 엄마들"), 노랑 줄 = 결과("~하자 미국 전역 난리난 상황"). 두 줄 다 가로 꽉,
  글씨 높이 10%(약 72px), 테두리 8px. 줄당 14~26자. 재생시간 자리와 겹쳐도 됨(벤치마킹도 겹침).
- 글꼴은 검은고딕 하나. 벤치마킹처럼 '좁은 굵은 고딕'으로 보이게 가로만 줄여 폭을 맞춤(가로 비율 0.55~1.15, 밖이면 만들지 않음).
- 그림: 꽉 찬 실사풍 한 장면(글자 없는 배경), --crop으로 주인공·제품을 크게. 빨간 동그라미는 핵심 물건 1개(--circle),
  노랑 짧은 외침(--label '뭐야?!' x y) 2~3개.
- 결과 옆에 <결과>.json(문구·글씨 높이·가로 비율·파일 해시)을 남김 → thumb_gate.py 가 이것과 그림을 함께 검사.

사용
  python kjb_v3.py 배경.png 결과.jpg --top '"한국 갤럭시가 아이폰 유저들 다 망쳐놨다"' \
      --l1 '12년 넘게 아이폰만 고집하던 유튜버들' --l2 '갤럭시에 유심 꽂고 100일 뒤 벌어진 상황' \
      [--crop 0.1 0.05 0.9 0.85] [--circle 640 380 90] [--label '?!!' 1050 150] [--label '이게 뭐야?!' 200 200]
"""
import argparse, hashlib, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1280, 720
GREEN, WHITE, YELLOW, BLACK, RED = (92, 242, 74), (255, 255, 255), (255, 240, 0), (0, 0, 0), (235, 20, 20)
FONTS = ["C:/Windows/Fonts/BlackHanSans-Regular.ttf", os.path.expanduser("~/.fonts/BlackHanSans-Regular.ttf"),
         "D:/롱폼생성기/fonts/BlackHanSans-Regular.ttf",
         os.path.join(os.path.dirname(os.path.abspath(__file__)), "BlackHanSans-Regular.ttf")]
# (12-30) 사장님 원문 "너 왜 글씨를 이따위로 썸네일에 너 이거 보이냐?" — 윗줄이 위 가장자리(y=10)에 붙어 잘려 보이고 작았음.
# 이제 모든 글자(테두리 포함)는 가장자리에서 SAFE px 안쪽, 윗줄 글씨 높이 86→100px(벤치마킹 상위 중앙값 약 13% 이상).
SAFE = 28  # thumb_gate 잘림 검사 기준 24px + 여유 4px
SPEC = {  # 줄: (글씨 높이 px, 테두리, 목표 폭, 최소 글자, 최대 글자)
    "top": (100, 9, W - 2 * SAFE, 12, 22),
    "l1": (72, 8, W - 2 * SAFE, 14, 26),
    "l2": (72, 8, W - 2 * SAFE, 14, 26),
}
XMIN, XMAX = 0.55, 1.15


def core(t):
    return re.sub(r"[\s\"'“”‘’!?.,…~·]", "", t)


def die(m):
    sys.exit("만들지 않음: " + m)


def line_img(text, font_path, cap_px, stroke, color, target_w):
    """글씨 높이(cap_px)를 고정하고 가로만 줄이거나 늘려 target_w 에 맞춘 RGBA 한 줄."""
    size = int(cap_px * 1.22)
    f = ImageFont.truetype(font_path, size)
    bb = f.getbbox("한국가", stroke_width=0)
    real = bb[3] - bb[1]
    size = int(size * cap_px / real)
    f = ImageFont.truetype(font_path, size)
    # 낱말마다 따로 그려 띄어쓰기를 좁게(벤치마킹 글자 사이 간격, 검은고딕 기본 띄어쓰기는 너무 넓음)
    words = text.split()
    gap = max(2, int(cap_px * 0.12) - stroke)  # 낱말 상자에 테두리 양쪽이 이미 들어 있음
    top_y = min(f.getbbox(wd, stroke_width=stroke)[1] for wd in words)
    bot_y = max(f.getbbox(wd, stroke_width=stroke)[3] for wd in words)
    parts = []
    for wd in words:
        b = f.getbbox(wd, stroke_width=stroke)
        pi = Image.new("RGBA", (b[2] - b[0] + 4, bot_y - top_y + 4), (0, 0, 0, 0))
        ImageDraw.Draw(pi).text((2 - b[0], 2 - top_y), wd, font=f, fill=color, stroke_width=stroke, stroke_fill=BLACK)
        parts.append(pi)
    w = sum(pi.width for pi in parts) + gap * (len(parts) - 1); h = bot_y - top_y + 4
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); xx = 0
    for pi in parts:
        im.alpha_composite(pi, (xx, 0)); xx += pi.width + gap
    sx = target_w / w
    if not (XMIN <= sx <= XMAX):
        if sx < XMIN:
            die(f"'{text}' 너무 김(가로 비율 {sx:.2f} < {XMIN}) → 줄이기")
        sx = XMAX  # 짧으면 최대 1.15배까지만 늘리고 가운데
    im = im.resize((max(1, int(w * sx)), h), Image.LANCZOS)
    return im, sx, cap_px


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("bg"); ap.add_argument("out")
    ap.add_argument("--top", required=True); ap.add_argument("--l1", required=True); ap.add_argument("--l2", required=True)
    ap.add_argument("--crop", nargs=4, type=float)  # 0~1 비율 x0 y0 x1 y1 (그 안을 16:9로 키움)
    ap.add_argument("--circle", nargs=3, type=int, action="append", default=[])
    ap.add_argument("--label", nargs=3, action="append", default=[])
    ap.add_argument("--arrow", nargs=3, type=int, action="append", default=[])  # (12-31) 빨간 화살표 오른쪽 방향: 왼쪽 끝 x, 가운데 y, 길이
    ap.add_argument("--font")
    a = ap.parse_args()
    font = a.font or next((p for p in FONTS if os.path.exists(p)), None)
    if not font:
        die("검은고딕 글꼴 없음")
    for k in ("top", "l1", "l2"):
        setattr(a, k, getattr(a, k).replace("·", ", "))
    t = core(a.top)
    if not t.startswith("한국"):
        die("윗줄은 '한국'으로 시작해야 함(한국찐반응 공식)")
    for k in ("top", "l1", "l2"):
        n = len(core(getattr(a, k))); lo, hi = SPEC[k][3], SPEC[k][4]
        if not lo <= n <= hi:
            die(f"{k} 글자 수 {n} (기준 {lo}~{hi})")

    src = Image.open(a.bg).convert("RGB")
    if a.crop:
        sw, sh = src.size
        x0, y0, x1, y1 = a.crop
        box = [x0 * sw, y0 * sh, x1 * sw, y1 * sh]
        bw, bh = box[2] - box[0], box[3] - box[1]
        if bw / bh > 16 / 9:  # 16:9로 맞춤(가운데 기준)
            nb = bh * 16 / 9; cx = (box[0] + box[2]) / 2; box[0], box[2] = cx - nb / 2, cx + nb / 2
        else:
            nb = bw * 9 / 16; cy = (box[1] + box[3]) / 2; box[1], box[3] = cy - nb / 2, cy + nb / 2
        src = src.crop(tuple(int(v) for v in box))
    sw, sh = src.size
    s = max(W / sw, H / sh)
    src = src.resize((int(sw * s + 0.5), int(sh * s + 0.5)), Image.LANCZOS)
    x = (src.width - W) // 2; y = (src.height - H) // 2
    im = src.crop((x, y, x + W, y + H)).convert("RGBA")
    # 살짝 선명·밝게(벤치마킹 그림이 밝고 쨍함)
    im = Image.blend(im, im.filter(ImageFilter.UnsharpMask(2, 60, 2)), 1.0)

    # 위·아래 그늘(글자 읽힘용, 벤치마킹도 글자 뒤가 어두움)
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
    for yy in range(170):
        sd.line([(0, yy), (W, yy)], fill=(0, 0, 0, int(150 * (1 - yy / 170))))
    for yy in range(H - 210, H):
        sd.line([(0, yy), (W, yy)], fill=(0, 0, 0, int(190 * ((yy - (H - 210)) / 210) ** 0.8)))
    im = Image.alpha_composite(im, shade)
    d = ImageDraw.Draw(im)

    for cx, cy, r in a.circle:
        for k in range(7):
            d.ellipse([cx - r - k, cy - r - k, cx + r + k, cy + r + k], outline=RED)
    for ax, ay, al in a.arrow:  # 전 → 후 대비용(한국찐반응 bQrPnO8Nzu8 틀)
        h = al * 0.36; b = ax + al * 0.52
        d.polygon([(ax, ay - h * .5), (b, ay - h * .5), (b, ay - h), (ax + al, ay), (b, ay + h), (b, ay + h * .5), (ax, ay + h * .5)],
                  fill=RED, outline=WHITE, width=4)
    lf = ImageFont.truetype(font, 40)
    for txt, lx, ly in a.label:
        d.text((int(lx), int(ly)), txt, font=lf, fill=YELLOW, stroke_width=5, stroke_fill=BLACK)

    meta = {"top": a.top, "l1": a.l1, "l2": a.l2, "lines": {}, "safe": SAFE}
    cols = {"top": GREEN, "l1": WHITE, "l2": YELLOW}
    imgs = {k: line_img(getattr(a, k), font, SPEC[k][0], SPEC[k][1], cols[k], SPEC[k][2]) for k in ("top", "l1", "l2")}
    # 줄 그림에는 위·아래·좌우 2px 빈 여백이 있음 → 글자(테두리 포함)가 정확히 SAFE 안쪽에 오도록 배치
    ys = {"top": SAFE - 2}
    ys["l2"] = H - SAFE - imgs["l2"][0].height + 2
    ys["l1"] = ys["l2"] - 78
    for k in ("top", "l1", "l2"):
        li, sx, capx = imgs[k]
        lx = (W - li.width) // 2
        im.alpha_composite(li, (lx, ys[k]))
        box = [lx + 2, ys[k] + 2, lx + li.width - 2, ys[k] + li.height - 2]  # 글자 테두리까지의 실제 상자
        if min(box[0], box[1], W - box[2], H - box[3]) < 24:
            die(f"{k} 글자가 가장자리 24px 안에 들어감 {box}")
        meta["lines"][k] = {"text": getattr(a, k), "chars": len(core(getattr(a, k))), "cap_px": capx,
                            "cap_pct": round(capx / H * 100, 1), "width_px": li.width, "x_scale": round(sx, 2),
                            "box": box}
    out = im.convert("RGB")
    out.save(a.out, quality=93)
    meta["sha1"] = hashlib.sha1(open(a.out, "rb").read()).hexdigest()
    meta["bg"] = a.bg; meta["crop"] = a.crop
    json.dump(meta, open(os.path.splitext(a.out)[0] + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("OK", a.out, {k: (v["chars"], v["cap_pct"], v["x_scale"]) for k, v in meta["lines"].items()})


if __name__ == "__main__":
    main()
