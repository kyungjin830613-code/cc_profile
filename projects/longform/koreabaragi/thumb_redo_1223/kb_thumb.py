# 한국바라기 전→후 썸네일 (12-23). 실제 원본 프레임만 사용.
# 사용: python -I kb_thumb.py cfg.json out.jpg
import sys, json, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

FONT = 'D:/riya/from_mac/롱폼생성기/fonts/BlackHanSans-Regular.ttf'
LIME = (100, 245, 85); YEL = (255, 255, 30); WH = (255, 255, 255); K = (0, 0, 0); RED = (225, 25, 25)
W, H = 1280, 720
BAND = 560
SPLIT = 470  # 왼쪽(전) 폭


def txt(t, size, col, st):
    f = ImageFont.truetype(FONT, size)
    b = ImageDraw.Draw(Image.new('RGB', (1, 1))).textbbox((0, 0), t, font=f, stroke_width=st)
    im = Image.new('RGBA', (b[2] - b[0] + 8, b[3] - b[1] + 8), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), t, font=f, fill=col, stroke_width=st, stroke_fill=K)
    return im


def fit(t, size, col, st, maxw, minsize=40):
    while True:
        ti = txt(t, size, col, st)
        if ti.width <= maxw or size <= minsize:
            return ti.resize((min(ti.width, maxw), ti.height), Image.LANCZOS)
        size -= 2


def crop_to(src, cx, cy, ch, tw, th, fy=0.45):
    im = Image.open(src).convert('RGB')
    cw = ch * tw / th
    x0 = max(0, min(im.width - cw, cx - cw / 2)); y0 = max(0, min(im.height - ch, cy - ch * fy))
    return im.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((tw, th), Image.LANCZOS)


def bubble(im, text, xy, size=40):
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, size)
    b = d.textbbox((0, 0), text, font=f)
    w, h = b[2] - b[0] + 40, b[3] - b[1] + 30
    x, y = xy
    d.ellipse((x, y, x + w, y + h), fill=WH, outline=K, width=4)
    d.polygon([(x + w * 0.35, y + h - 4), (x + w * 0.25, y + h + 22), (x + w * 0.5, y + h - 6)], fill=WH, outline=K)
    d.text((x + 20 - b[0], y + 15 - b[1]), text, font=f, fill=K)


def arrow(d, p1, p2, width=20):
    (x1, y1), (x2, y2) = p1, p2
    a = math.atan2(y2 - y1, x2 - x1); L = 60
    bx, by = x2 - L * 0.7 * math.cos(a), y2 - L * 0.7 * math.sin(a)
    d.line((x1, y1, bx, by), fill=WH, width=width + 12); d.line((x1, y1, bx, by), fill=RED, width=width)
    pts = [(x2, y2), (x2 - L * math.cos(a - 0.55), y2 - L * math.sin(a - 0.55)), (x2 - L * math.cos(a + 0.55), y2 - L * math.sin(a + 0.55))]
    d.polygon(pts, fill=RED, outline=WH, width=5)


def build(c, out):
    im = Image.new('RGB', (W, H), K)
    bh = BAND
    before = crop_to(c['before'], *c['before_c'], SPLIT, bh)
    before = ImageEnhance.Color(before).enhance(0.55)
    before = ImageEnhance.Brightness(before).enhance(0.85)
    after = crop_to(c['after'], *c['after_c'], W - SPLIT, bh)
    after = ImageEnhance.Color(after).enhance(1.15)
    im.paste(before, (0, 0)); im.paste(after, (SPLIT, 0))
    d = ImageDraw.Draw(im)
    d.line((SPLIT, 0, SPLIT, bh), fill=WH, width=6)
    # 차 원형 작은 사진 + 빨강 원
    if c.get('car'):
        cs = 190
        car = crop_to(c['car'], *c['car_c'], cs, cs, 0.5)
        m = Image.new('L', (cs, cs), 0); ImageDraw.Draw(m).ellipse((0, 0, cs, cs), fill=255)
        x, y = c.get('car_xy', (SPLIT - cs // 2, bh - cs - 14))
        im.paste(car, (x, y), m)
        d.ellipse((x - 6, y - 6, x + cs + 6, y + cs + 6), outline=RED, width=10)
    arrow(d, *c['arrow'])
    for bt, xy in c.get('bubbles', [])[:2]:
        bubble(im, bt, xy)
    # 전/후 꼬리표
    f = ImageFont.truetype(FONT, 34)
    for t, (x, y), col in [(c.get('tag_before', '처음엔'), (16, 150), (60, 60, 60)), (c.get('tag_after', '타 보고 나서'), (SPLIT + 16, 150), RED)]:
        b = d.textbbox((0, 0), t, font=f)
        d.rounded_rectangle((x, y, x + b[2] - b[0] + 28, y + b[3] - b[1] + 20), 8, fill=col, outline=WH, width=3)
        d.text((x + 14 - b[0], y + 10 - b[1]), t, font=f, fill=WH)
    # 아래 검정 띠
    d.rectangle((0, bh, W, H), fill=K)
    top = fit(c['top'], 118, LIME, 8, 1220)
    im.paste(top, ((W - top.width) // 2, 8), top)
    l1 = fit(c['line1'], 62, WH, 5, 1120)
    l2 = fit(c['line2'], 66, YEL, 5, 1120)
    im.paste(l1, ((W - l1.width) // 2 - 40, bh + 8), l1)
    im.paste(l2, ((W - l2.width) // 2 - 40, bh + 16 + l1.height), l2)
    # 로고
    lf = ImageFont.truetype(FONT, 26); lb = d.textbbox((0, 0), '한국바라기', font=lf)
    lx = W - (lb[2] - lb[0]) - 34; ly = 138
    d.rounded_rectangle((lx - 10, ly - 6, W - 14, ly + lb[3] - lb[1] + 10), 6, fill=WH)
    d.text((lx - lb[0], ly - lb[1]), '한국바라기', font=lf, fill=RED)
    im.save(out, quality=92)
    im.resize((360, 203), Image.LANCZOS).save(out.replace('.jpg', '_360.jpg'), quality=90)


if __name__ == '__main__':
    build(json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2])
