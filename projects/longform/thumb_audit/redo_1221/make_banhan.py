# 반한세계 썸네일 — 11-30 장갑차(548회)·12-01 헬기(618회) 틀 (12-21 사장님 "썸네일 통일")
# 위: 연두빛 노랑 Pretendard Black 한 줄(세로로 살짝 늘림, 검정 테두리) / 가운데 장비 실사
# 아래: Gmarket Sans Bold 기울임 2줄(흰 + 노랑, 굵은 검정 테두리) / 오른쪽 위 '반한세계' 표시
import sys, math
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
PRET = 'D:/riya/썸네일교체/tools/Pretendard-Black.otf'
GM = 'D:/롱폼생성기/fonts/GmarketSansTTFBold.ttf'
LIME = (198, 246, 48); YEL = (255, 246, 0); WH = (255, 255, 255); K = (0, 0, 0); GOLD = (255, 214, 0)
W, H = 1280, 720

def txt(t, font, size, col, st, sy=1.0, shear=0.0):
    f = ImageFont.truetype(font, size)
    b = ImageDraw.Draw(Image.new('RGB', (1, 1))).textbbox((0, 0), t, font=f, stroke_width=st)
    pad = 10
    im = Image.new('RGBA', (b[2] - b[0] + pad * 2, b[3] - b[1] + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - b[0], pad - b[1]), t, font=f, fill=col, stroke_width=st, stroke_fill=K)
    if sy != 1.0:
        im = im.resize((im.width, int(im.height * sy)), Image.LANCZOS)
    if shear:
        extra = int(im.height * shear)
        im = im.transform((im.width + extra, im.height), Image.AFFINE, (1, shear, -extra, 0, 1, 0), Image.BICUBIC)
    return im

def glow(base, ti, xy, r=10, a=0.75):
    al = ti.split()[3].filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(min(255, v * 1.6) * a))
    base.paste(K, xy, al); base.paste(ti, xy, ti)

def fit_w(t, font, size, col, st, maxw, **kw):
    while True:
        ti = txt(t, font, size, col, st, **kw)
        if ti.width <= maxw or size < 40: return ti
        size -= 2

def top_line(im, t):
    ti = fit_w(t, PRET, 140, LIME, 6, 1230, sy=1.1)
    glow(im, ti, ((W - ti.width) // 2, 2))

def bottom_lines(im, l1, l2, maxw=1120):
    a = fit_w(l1, GM, 96, WH, 9, maxw, shear=0.2)
    b = fit_w(l2, GM, 96, YEL, 9, maxw, shear=0.2)
    s = min(a.height, b.height)
    xa = 640 - a.width // 2 - 20; xb = 640 - b.width // 2 - 20
    glow(im, a, (xa, 500)); glow(im, b, (xb, 600))
    return (xa, xa + a.width), (xb, xb + b.width)

def badge(im, t='반한세계', x1=1250, y=146):
    f = ImageFont.truetype(GM, 30); d = ImageDraw.Draw(im)
    b = d.textbbox((0, 0), t, font=f); w = b[2] - b[0] + 34; h = 50
    d.rounded_rectangle((x1 - w, y, x1, y + h), radius=8, fill=(10, 12, 20), outline=GOLD, width=3)
    d.text((x1 - w + 17 - b[0], y + (h - (b[3] - b[1])) // 2 - b[1]), t, font=f, fill=WH)

def label(im, t, x, y, tip=None):
    f = ImageFont.truetype(GM, 30); d = ImageDraw.Draw(im)
    b = d.textbbox((0, 0), t, font=f); w = b[2] - b[0] + 30; h = 50
    if tip:
        cx = x + w // 2; cy = y + h // 2
        d.line((cx, cy, tip[0], tip[1]), fill=GOLD, width=4)
        d.ellipse((tip[0] - 6, tip[1] - 6, tip[0] + 6, tip[1] + 6), fill=GOLD)
    d.rounded_rectangle((x, y, x + w, y + h), radius=6, fill=(10, 12, 20), outline=GOLD, width=3)
    d.text((x + 15 - b[0], y + (h - (b[3] - b[1])) // 2 - b[1]), t, font=f, fill=WH)

def shade(im, y0=380, top=210):
    g = Image.new('L', (1, H))
    for y in range(H):
        g.putpixel((0, y), int(max(0, min(top, (y - y0) * top / (H - y0) * 1.25))))
    im.paste(Image.new('RGB', (W, H), (6, 10, 28)), (0, 0), g.resize((W, H)))
    t = Image.new('L', (1, H))
    for y in range(H):
        t.putpixel((0, y), int(max(0, 120 - y * 0.9)))
    im.paste(Image.new('RGB', (W, H), (0, 0, 0)), (0, 0), t.resize((W, H)))

def circle(im, src, box, cx, cy, r, tip=None):
    c = src.crop(box).resize((2 * r, 2 * r), Image.LANCZOS)
    m = Image.new('L', (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse((0, 0, 2 * r - 1, 2 * r - 1), fill=255)
    d = ImageDraw.Draw(im)
    if tip:
        a = math.atan2(tip[1] - cy, tip[0] - cx)
        p1 = (cx + r * math.cos(a + 0.25), cy + r * math.sin(a + 0.25)); p2 = (cx + r * math.cos(a - 0.25), cy + r * math.sin(a - 0.25))
        d.polygon([p1, p2, tip], fill=(230, 20, 20))
    d.ellipse((cx - r - 6, cy - r - 6, cx + r + 6, cy + r + 6), fill=WH)
    im.paste(c, (cx - r, cy - r), m)

def flag_fi(im, x, y, w=96, h=60):
    d = ImageDraw.Draw(im); d.rectangle((x - 4, y - 4, x + w + 4, y + h + 4), fill=K)
    d.rectangle((x, y, x + w, y + h), fill=WH)
    d.rectangle((x, y + h * 4 // 11, x + w, y + h * 7 // 11), fill=(0, 47, 108)); d.rectangle((x + w * 5 // 18, y, x + w * 8 // 18, y + h), fill=(0, 47, 108))

def flag_pe(im, x, y, w=96, h=60):
    d = ImageDraw.Draw(im); d.rectangle((x - 4, y - 4, x + w + 4, y + h + 4), fill=K)
    d.rectangle((x, y, x + w, y + h), fill=(217, 16, 35)); d.rectangle((x + w // 3, y, x + 2 * w // 3, y + h), fill=WH)

def make(ep, out):
    if ep == 'peru':
        fa = Image.open('D:/riya/픽셀링매일/2026-12-19/썸네일_페루v2/fa50_src.jpg').convert('RGB')
        f16 = Image.open('D:/riya/픽셀링매일/2026-12-19/썸네일_페루v2/f16_full.png').convert('RGB')
        bg = fa.crop((0, 200, 1680, 1145)).resize((W, H), Image.LANCZOS)
        bg = ImageEnhance.Contrast(bg).enhance(1.12); bg = ImageEnhance.Color(bg).enhance(1.12)
        im = bg.copy(); shade(im)
        circle(im, f16.filter(ImageFilter.UnsharpMask(3, 140, 2)), (660, 300, 1280, 920 - 60), 145, 285, 118)
        label(im, '미국 F-16', 40, 412)
        label(im, '한국 FA-50', 870, 250, tip=(820, 330))
        flag_pe(im, 985, 154)
        top_line(im, 'F-16 24대 사 놓고?!')
        r = bottom_lines(im, '페루가 한국 전투기', '부품을 만든다?!')
    else:
        fr = Image.open('D:/riya/썸네일교체/반한세계/work/fin_sheet_fr/00532.jpg').convert('RGB')
        c = fr.crop((0, 150, 1920, 865))
        def ext(img, top, bot):
            t = img.crop((0, 0, img.width, top)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(14))
            b = img.crop((0, img.height - bot, img.width, img.height)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(14))
            o = Image.new('RGB', (img.width, img.height + top + bot)); o.paste(t, (0, 0)); o.paste(img, (0, top)); o.paste(b, (0, top + img.height)); return o
        c = ext(c, 170, 60)
        bg = c.crop((150, 40, 1750, 940)).resize((W, H), Image.LANCZOS)
        bg = ImageEnhance.Contrast(bg).enhance(1.1); bg = ImageEnhance.Color(bg).enhance(1.1)
        im = bg.copy(); shade(im)
        label(im, '핀란드군 K9', 40, 250, tip=(330, 340))
        flag_fi(im, 1150, 214)
        top_line(im, 'K9은 샀는데…')
        r = bottom_lines(im, '핀란드가 왜', '한국을 보증할까?')
    badge(im)
    im.save(out, quality=93); print(out, r)

make(sys.argv[1], sys.argv[2])
