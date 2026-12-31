"""12-31 벤치마킹 틀 썸네일(글자는 모두 가장자리 24px 안쪽)
kim(): 세계가 고른 한국 = 김샬롯 틀(노란 테두리, 위 하늘색 한 줄, 아래 흰 줄 + 노란 따옴표 줄, 노란 화살표, 말풍선 글자)
ban(): 반한세계 = 반응을 보다 틀(왼쪽 위 빨간 꼬리표, 얼굴 크게, 아래 왼쪽 흰 줄 + 큰 노란 줄, 흰 말풍선)
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import subprocess, sys
FD = 'D:/riya/C정리_12-09/C/자동편집기_결과/_작업폴더/'
PRE, BHS = FD + 'Pretendard-Black.ttf', FD + 'BlackHanSans-Regular.ttf'
W, H = 1280, 720
YEL, WHT, CYN, BLK, RED = (255, 236, 0), (255, 255, 255), (70, 240, 250), (0, 0, 0), (215, 20, 30)


def word(t, h, col, maxw, st=9, font=PRE, minx=0.62):
    """글자를 높이 h로 만들고 maxw를 넘으면 가로만 좁힌다"""
    f = ImageFont.truetype(font, 200)
    b = f.getbbox(t, stroke_width=0)
    s = int(200 * h / (b[3] - b[1])); f = ImageFont.truetype(font, s)
    b = f.getbbox(t, stroke_width=st)
    im = Image.new('RGBA', (b[2] - b[0], b[3] - b[1]), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((-b[0], -b[1]), t, font=f, fill=col, stroke_width=st, stroke_fill=BLK)
    if im.width > maxw:
        assert maxw / im.width >= minx, f'{t} 너무 김 {maxw / im.width:.2f}'
        im = im.resize((maxw, im.height), Image.LANCZOS)
    return im


def cover(p, w, h, cx=.5, cy=.5, crop=None):
    s = Image.open(p).convert('RGB')
    if crop: s = s.crop(tuple(int(v * d) for v, d in zip(crop, (s.width, s.height) * 2)))
    k = max(w / s.width, h / s.height); r = s.resize((int(s.width * k + 1), int(s.height * k + 1)), Image.LANCZOS)
    x, y = int((r.width - w) * cx), int((r.height - h) * cy)
    return r.crop((x, y, x + w, y + h)).filter(ImageFilter.UnsharpMask(2, 60, 2))


def arrow(d, x, y, n, col, right=True):
    h = n * .36; b = x + n * .52
    P = [(x, y - h * .5), (b, y - h * .5), (b, y - h), (x + n, y), (b, y + h), (b, y + h * .5), (x, y + h * .5)]
    if not right: P = [(2 * x + n - a, c) for a, c in P]
    d.polygon(P, fill=col, outline=BLK, width=4)


def kim(bg, out, top, l1, l2, labels=(), arr=None, crop=None, cy=.4, border=True):
    im = Image.new('RGB', (W, H), (12, 12, 12))
    im.paste(cover(bg, 1252, 350, .5, cy, crop), (14, 128)); d = ImageDraw.Draw(im)
    if arr: arrow(d, *arr)
    for t, x, y in labels:
        g = word(t, 40, WHT, 600, 7); im.paste(g, (x, y), g)
    for t, h, c, cy_ in ((top, 92, CYN, 82), (l1, 80, WHT, 528), (l2, 96, YEL, 632)):
        g = word(t, h, c, 1200, 8, BHS, .5); im.paste(g, ((W - g.width) // 2, cy_ - g.height // 2), g)
    if border:
     for i in range(14): d.rectangle((i, i, W - 1 - i, H - 1 - i), outline=(255, 236, 0))
    im.save(out, quality=94)


def ban(bg, out, tag, l1, l2, bubble=None, crop=None, cx=.5, cy=.3):
    im = cover(bg, W, H, cx, cy, crop).convert('RGBA')
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
    for y in range(400, H): sd.line([(0, y), (W, y)], fill=(0, 0, 0, int(185 * (y - 400) / 320)))
    im = Image.alpha_composite(im, sh); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(PRE, 46); w = d.textlength(tag, font=f)
    d.rectangle((28, 28, 28 + w + 40, 104), fill=RED); d.text((48, 38), tag, font=f, fill=WHT)
    f = ImageFont.truetype(BHS, 30); d.text((W - 32, 34), '반한세계', font=f, fill=WHT, stroke_width=4, stroke_fill=BLK, anchor='ra')
    if bubble:
        t, x, y = bubble; f = ImageFont.truetype(PRE, 58); w = d.textlength(t, font=f)
        d.polygon([(x + w * .8, y + 90), (x + w * .8 + 60, y + 90), (x + w + 110, y + 165)], fill=WHT, outline=BLK, width=5)
        d.ellipse((x, y, x + w + 90, y + 130), fill=WHT, outline=BLK, width=5)
        d.polygon([(x + w * .8 + 4, y + 88), (x + w * .8 + 54, y + 84), (x + w + 100, y + 155)], fill=WHT)
        d.text((x + w / 2 + 45, y + 64), t, font=f, fill=BLK, anchor='mm')
    g = word(l1, 70, WHT, 1000, 10); im.paste(g, (36, 528 - g.height // 2), g)
    g = word(l2, 96, YEL, 1080, 12); im.paste(g, (36, 626 - g.height // 2), g)
    im.convert('RGB').save(out, quality=94)
