# 한국바라기 썸네일 고정 틀 (12-22, 조회 상위 10-28 2.4만·11-02 5.1만·11-22 6.5천·11-26 9.1천 기준)
# 위: 연두 큰 글자 한 줄(검정 테두리, 화면 폭 거의 꽉) / 가운데: 실제 장면 사진(놀란 얼굴)
# 아래: 검정 띠 2줄(흰 줄 = 누가·무엇, 노랑 줄 = '~한 이유/상황')
# 장식: 빨강 원·빨강 곡선 화살표 1개, 말풍선 1~2개, 왼쪽 위 빨강 꼬리표(선택), 오른쪽 위 '한국바라기' 작은 로고
# 사용: python3 tpl_koreabaragi.py cfg.json out.jpg
import sys, json
from PIL import Image, ImageDraw, ImageFont

FONT = '/root/.fonts/BlackHanSans-Regular.ttf'   # 노트북: D:/riya/썸네일교체/tools/BlackHanSans-Regular.ttf
LIME = (100, 245, 85); YEL = (255, 255, 30); WH = (255, 255, 255); K = (0, 0, 0); RED = (225, 25, 25)
W, H = 1280, 720
BAND_TOP = 560  # 아래 검정 띠 시작 (아래 22%)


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


def bubble(im, text, xy):
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 30)
    b = d.textbbox((0, 0), text, font=f)
    w, h = b[2] - b[0] + 34, b[3] - b[1] + 24
    x, y = xy
    d.ellipse((x, y, x + w, y + h), fill=WH, outline=K, width=4)
    d.polygon([(x + w * 0.3, y + h - 4), (x + w * 0.22, y + h + 18), (x + w * 0.45, y + h - 6)], fill=WH, outline=K)
    d.text((x + 17 - b[0], y + 12 - b[1]), text, font=f, fill=K)


def build(cfg, out):
    bg = Image.open(cfg['bg']).convert('RGB')
    # 16:9로 가운데 맞춰 자르기
    r = W / H
    if bg.width / bg.height > r:
        nw = int(bg.height * r); x0 = (bg.width - nw) // 2; bg = bg.crop((x0, 0, x0 + nw, bg.height))
    else:
        nh = int(bg.width / r); y0 = int((bg.height - nh) * cfg.get('crop_y', 0.35)); bg = bg.crop((0, y0, bg.width, y0 + nh))
    im = bg.resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    # 아래 검정 띠
    d.rectangle((0, BAND_TOP, W, H), fill=K)
    # 위 연두 한 줄 (폭 1220 안, 글자 크게)
    top = fit(cfg['top'], 120, LIME, 8, 1220)
    im.paste(top, ((W - top.width) // 2, 6), top)
    # 아래 2줄 (오른쪽 아래 재생시간 자리 피해서 폭 1160 안)
    l1 = fit(cfg['line1'], 62, WH, 5, 1160)
    l2 = fit(cfg['line2'], 66, YEL, 5, 1160)
    im.paste(l1, ((W - l1.width) // 2, BAND_TOP + 8), l1)
    im.paste(l2, ((W - l2.width) // 2, BAND_TOP + 18 + l1.height), l2)
    # 빨강 원
    if 'circle' in cfg:
        x, y, rr = cfg['circle']
        d.ellipse((x - rr, y - rr, x + rr, y + rr), outline=RED, width=9)
    # 빨강 화살표 (시작→끝)
    if 'arrow' in cfg:
        (x1, y1), (x2, y2) = cfg['arrow']
        d.line((x1, y1, x2, y2), fill=WH, width=26); d.line((x1, y1, x2, y2), fill=RED, width=16)
        import math
        a = math.atan2(y2 - y1, x2 - x1); L = 46
        pts = [(x2, y2), (x2 - L * math.cos(a - 0.5), y2 - L * math.sin(a - 0.5)), (x2 - L * math.cos(a + 0.5), y2 - L * math.sin(a + 0.5))]
        d.polygon(pts, fill=RED, outline=WH)
    for bt, xy in cfg.get('bubbles', [])[:2]:
        bubble(im, bt, xy)
    # 왼쪽 위 빨강 꼬리표
    if cfg.get('tag'):
        f = ImageFont.truetype(FONT, 34); b = d.textbbox((0, 0), cfg['tag'], font=f)
        x, y = 24, 190
        d.rounded_rectangle((x, y, x + b[2] - b[0] + 28, y + b[3] - b[1] + 20), 8, fill=RED, outline=WH, width=3)
        d.text((x + 14 - b[0], y + 10 - b[1]), cfg['tag'], font=f, fill=WH)
    # 오른쪽 위 채널 로고(작게)
    f = ImageFont.truetype(FONT, 24); lt = '한국바라기'; b = d.textbbox((0, 0), lt, font=f)
    d.rounded_rectangle((W - (b[2] - b[0]) - 44, 150, W - 16, 150 + b[3] - b[1] + 16), 6, fill=WH)
    d.text((W - (b[2] - b[0]) - 30 - b[0], 158 - b[1]), lt, font=f, fill=RED)
    im.save(out, quality=92)


if __name__ == '__main__':
    build(json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2])
