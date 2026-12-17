# 세계가 고른 한국 썸네일 템플릿 (1·2편 사장님 썸네일 틀, 12-17)
# 위: 큰 노랑 질문 한 줄(검정 테두리) / 왼쪽 위: 나라 국기 / 가운데: 인물 사진 배경
# 왼쪽·오른쪽: 흰 테두리 사진 카드 + 노랑 자막 / 하늘색 출처 꼬리표 / 오른쪽 아래: 채널 로고
# 아래: 검정 띠, 흰 글자 + 빨강 강조 글자 + "!"
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
FONT = sys.argv[1] if len(sys.argv) > 1 else 'Pretendard-Black.otf'
Y = (255, 236, 0); W = (255, 255, 255); K = (0, 0, 0); R = (230, 20, 20); C = (40, 230, 255)

def text_img(t, size, col, st):
    f = ImageFont.truetype(FONT, size)
    b = ImageDraw.Draw(Image.new('RGB', (1, 1))).textbbox((0, 0), t, font=f, stroke_width=st)
    im = Image.new('RGBA', (b[2] - b[0] + 6, b[3] - b[1] + 6), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((3 - b[0], 3 - b[1]), t, font=f, fill=col, stroke_width=st, stroke_fill=K)
    return im

def squeeze(t, glyph_h, col, st, maxw, sx=0.84):
    """1·2편처럼: 글자 높이(glyph_h px)를 먼저 맞추고, 가로로 좁혀(sx) 폭 maxw 안에 넣는다."""
    size = int(glyph_h * 1.36)
    ti = text_img(t, size, col, st)
    w = int(ti.width * sx)
    if w > maxw:
        w = maxw
    return ti.resize((w, ti.height), Image.LANCZOS)

def shadow_paste(im, ti, xy, off=4):
    a = ti.split()[3]
    sh = Image.new('RGBA', ti.size, (0, 0, 0, 0)); sh.putalpha(a.point(lambda v: int(v * 0.6)))
    im.paste((0, 0, 0), (xy[0] + off, xy[1] + off), sh.split()[3]); im.paste(ti, xy, ti)

def fit(t, size, col, st, maxw):
    while True:
        ti = text_img(t, size, col, st)
        if ti.width <= maxw or size < 30:
            return ti
        size -= 2

def card(im, src, box, xy, wh, caption, cap_size=40):
    c = src.crop(box).resize(wh, Image.LANCZOS)
    x, y = xy; d = ImageDraw.Draw(im)
    d.rectangle((x - 6, y - 6, x + wh[0] + 6, y + wh[1] + 6), fill=W)
    im.paste(c, (x, y))
    ti = text_img(caption, cap_size, Y, 6)
    im.paste(ti, (x + (wh[0] - ti.width) // 2, y + wh[1] - ti.height - 14), ti)

def flag(im, x, y, w, h, stripes):
    d = ImageDraw.Draw(im)
    d.rectangle((x - 5, y - 5, x + w + 5, y + h + 5), fill=W)
    n = len(stripes)
    for i, col in enumerate(stripes):
        d.rectangle((x, y + i * h // n, x + w, y + (i + 1) * h // n), fill=col)

def tag(im, t, x, y, size=34):
    ti = text_img(t, size, C, 5); im.paste(ti, (x, y), ti)

def bottom_band(im, white, red, glyph_h=92, sx=0.88):
    d = ImageDraw.Draw(im); d.rectangle((0, 600, 1280, 720), fill=K)
    size = int(glyph_h * 1.36)
    a = text_img(white, size, W, 0); b = text_img(red, size, R, 0)
    total = a.width + b.width
    k = min(sx, 1236 / total) if total * sx > 1236 else sx
    a = a.resize((int(a.width * k), a.height), Image.LANCZOS); b = b.resize((int(b.width * k), b.height), Image.LANCZOS)
    x = (1280 - a.width - b.width) // 2; cy = 656
    im.paste(a, (x, cy - a.height // 2), a); im.paste(b, (x + a.width, cy - b.height // 2), b)

def logo(im, logo_img, cx=1185, cy=525, r=72):
    l = logo_img.resize((2 * r, 2 * r), Image.LANCZOS)
    m = Image.new('L', (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse((0, 0, 2 * r, 2 * r), fill=255)
    im.paste(l, (cx - r, cy - r), m)

def ai_mark(im):
    ti = text_img('AI 연출 이미지', 18, W, 2); im.paste(ti, (1280 - ti.width - 14, 156), ti)
