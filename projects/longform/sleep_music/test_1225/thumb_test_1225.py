"""수면 채널 썸네일 시험 2안 (12-25, 반짝이). 벤치마킹 '아늑한 빗소리' 문법:
실사 한 컷 + 굵은 한글 2줄(흰·노랑, 검은 테두리+그림자) + 작은 주황·빨강 '5분 뒤 화면 꺼짐'.
사용: python thumb_test_1225.py FONT OUT_DIR FIRE_FRAME CLAY_FRAME SNOW_FRAME
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

FONT, OUT, FIRE, CLAY, SNOW = sys.argv[1:6]
W, H = 1280, 720
WHITE, YELLOW, SUBC = (255, 255, 255), (255, 228, 0), (255, 90, 30)
DOT = (255, 214, 0)


def cover(p):
    im = Image.open(p).convert('RGB')
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((l, t, l + W, t + H))


def fit(text, size, maxw):
    while size > 40:
        f = ImageFont.truetype(FONT, size)
        if ImageDraw.Draw(Image.new('L', (1, 1))).textlength(text, font=f) <= maxw:
            return f
        size -= 2
    return ImageFont.truetype(FONT, size)


def shadow_text(im, xy, text, font, fill, stroke):
    sh = Image.new('L', im.size, 0)
    ImageDraw.Draw(sh).text((xy[0] + 6, xy[1] + 7), text, font=font, fill=200, stroke_width=stroke, stroke_fill=200)
    sh = sh.filter(ImageFilter.GaussianBlur(6))
    im.paste((0, 0, 0), mask=sh)
    ImageDraw.Draw(im).text(xy, text, font=font, fill=fill, stroke_width=stroke, stroke_fill=(0, 0, 0))


def dots(d):
    for x in range(10, W - 9, 22):
        for y in (10, H - 10):
            d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=DOT)
    for y in range(10, H - 9, 22):
        for x in (10, W - 10):
            d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=DOT)


def make(base, l1, l2, out):
    im = base.copy()
    shade = Image.new('L', (W, H), 0)
    ImageDraw.Draw(shade).rectangle((0, 0, W, 340), fill=120)
    shade = shade.filter(ImageFilter.GaussianBlur(60))
    im = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), im, shade)
    f1 = fit(l1, 96, 1170)
    f2 = fit(l2, 124, 1170)
    shadow_text(im, (46, 34), l1, f1, WHITE, 8)
    y2 = 34 + f1.size + 18
    shadow_text(im, (46, y2), l2, f2, YELLOW, 10)
    fs = ImageFont.truetype(FONT, 44)
    shadow_text(im, (52, y2 + f2.size + 22), '5분 뒤 화면 꺼짐', fs, SUBC, 5)
    dots(ImageDraw.Draw(im))
    im.save(out, quality=92)
    im.resize((360, 203), Image.LANCZOS).save(out.replace('.jpg', '_360.jpg'), quality=90)


fire = cover(FIRE)
snow = cover(SNOW)
# A: 화목난로 + 같은 영상 눈 장면을 '스크린' 합성(눈송이만 얹힘, 어두운 바탕은 사라짐)
snow_pts = snow.point(lambda v: 0 if v < 60 else min(255, int((v - 60) * 3))).filter(ImageFilter.MaxFilter(3))
fireA = ImageChops.screen(fire, snow_pts)
make(fireA, '듣는 순간 기절하듯 잠이 오네요', '눈 오는 밤 장작 소리', os.path.join(OUT, 'thumb_A.jpg'))
make(cover(CLAY), '불멍하다 스르르 잠드는', '시골집 겨울밤 장작 소리', os.path.join(OUT, 'thumb_B.jpg'))
print('ok')
