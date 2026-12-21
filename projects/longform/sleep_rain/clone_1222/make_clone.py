"""수면 채널 클론 패키지 이미지 만들기 (12-22, 리야).
사용: python3 make_clone.py FONT_TTF
  - base_*.png(Higgsfield nano_banana_3, 글자 없음) → logo.jpg, banner.jpg, banner_text.jpg, thumb_ep01.jpg, compare.jpg
썸네일만 다시 만들 때(지숙이 2편부터):
  python3 make_clone.py FONT_TTF --thumb 바탕.jpg "1줄 흰 글자" "2줄 강조 글자" 결과.jpg [강조색 hex]
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
BENCH = os.path.join(HERE, '..', 'bench_1222')
FONT = sys.argv[1]

# ---- 썸네일 고정 틀 (CLONE_PLAN 6장과 같은 값) ----
W, H = 1280, 720
X0, Y0 = 44, 34            # 1줄 왼쪽 위 시작점
SIZE1, SIZE2 = 104, 118     # 1줄(흰색) / 2줄(강조색) 글자 크기 px
GAP = 14                   # 줄 사이
STROKE = 9                 # 검은 테두리 두께 px
WHITE = (255, 255, 255)
ACCENTS = {'yellow': (255, 230, 0), 'orange': (255, 150, 30), 'sky': (60, 220, 255)}
SUB = '5분 뒤 화면 꺼짐'
SUB_SIZE, SUB_COLOR = 40, (255, 230, 0)
DOT = (255, 214, 0)        # 테두리 점 색
DOT_R, DOT_STEP, DOT_INSET = 4, 22, 10


def fit_cover(im, w, h):
    sw, sh = im.size
    s = max(w / sw, h / sh)
    im = im.resize((round(sw * s), round(sh * s)), Image.LANCZOS)
    l, t = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((l, t, l + w, t + h))


def dot_frame(d, w, h):
    for x in range(DOT_INSET, w - DOT_INSET + 1, DOT_STEP):
        for y in (DOT_INSET, h - DOT_INSET):
            d.ellipse((x - DOT_R, y - DOT_R, x + DOT_R, y + DOT_R), fill=DOT)
    for y in range(DOT_INSET, h - DOT_INSET + 1, DOT_STEP):
        for x in (DOT_INSET, w - DOT_INSET):
            d.ellipse((x - DOT_R, y - DOT_R, x + DOT_R, y + DOT_R), fill=DOT)


def make_thumb(base_path, line1, line2, out, accent=ACCENTS['orange']):
    im = fit_cover(Image.open(base_path).convert('RGB'), W, H)
    # 왼쪽 위 글자 자리만 살짝 어둡게(글자 읽힘용)
    shade = Image.new('L', (W, H), 0)
    sd = ImageDraw.Draw(shade)
    sd.rectangle((0, 0, 900, 330), fill=110)
    shade = shade.filter(ImageFilter.GaussianBlur(70))
    im = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), im, shade)
    d = ImageDraw.Draw(im)
    f1, f2 = ImageFont.truetype(FONT, SIZE1), ImageFont.truetype(FONT, SIZE2)
    fs = ImageFont.truetype(FONT, SUB_SIZE)
    y = Y0
    d.text((X0, y), line1, font=f1, fill=WHITE, stroke_width=STROKE, stroke_fill=(0, 0, 0))
    y += SIZE1 + GAP
    d.text((X0, y), line2, font=f2, fill=accent, stroke_width=STROKE, stroke_fill=(0, 0, 0))
    y += SIZE2 + GAP + 8
    d.text((X0 + 6, y), SUB, font=fs, fill=SUB_COLOR, stroke_width=5, stroke_fill=(0, 0, 0))
    dot_frame(d, W, H)
    # 오른쪽 아래(재생 시간 자리) 비움 확인용: 글자는 x<900, y<330 안에만 둔다
    im.save(out, quality=92)
    return out


def main_all():
    # 로고 800x800 (흰 바탕, 글자 없음 - 벤치마킹과 같은 방식)
    lg = Image.open(os.path.join(HERE, 'base_logo.png')).convert('RGB')
    lg = lg.resize((800, 800), Image.LANCZOS)
    lg.save(os.path.join(HERE, 'logo.jpg'), quality=95)

    # 배너 2560x1440 (사진 1장, 글자 없음 = 벤치마킹과 같음)
    bn = fit_cover(Image.open(os.path.join(HERE, 'base_banner.png')).convert('RGB'), 2560, 1440)
    bn.save(os.path.join(HERE, 'banner.jpg'), quality=92)
    # 예비: 채널 이름을 가운데 안전 영역(1546x423) 안에만 넣은 판
    bt = bn.copy()
    d = ImageDraw.Draw(bt)
    sx, sy = (2560 - 1546) // 2, (1440 - 423) // 2
    f = ImageFont.truetype(FONT, 150)
    fs = ImageFont.truetype(FONT, 62)
    t1, t2 = '포근한 밤소리', '3일마다 저녁 6시 30분  |  빗소리  |  장작 소리  |  눈 오는 밤'
    w1 = d.textlength(t1, font=f)
    w2 = d.textlength(t2, font=fs)
    d.text((sx + (1546 - w1) / 2, sy + 70), t1, font=f, fill=WHITE, stroke_width=8, stroke_fill=(0, 0, 0))
    d.text((sx + (1546 - w2) / 2, sy + 270), t2, font=fs, fill=(255, 230, 0), stroke_width=5, stroke_fill=(0, 0, 0))
    assert w1 <= 1546 and w2 <= 1546
    bt.save(os.path.join(HERE, 'banner_text.jpg'), quality=92)
    # 안전 영역 표시판(확인용)
    chk = bt.copy()
    ImageDraw.Draw(chk).rectangle((sx, sy, sx + 1546, sy + 423), outline=(255, 0, 0), width=6)
    chk.resize((1280, 720)).save(os.path.join(HERE, 'banner_safe_check.jpg'), quality=85)

    # EP01 썸네일
    make_thumb(os.path.join(HERE, 'base_thumb_ep01.png'), '듣자마자 노곤노곤', '장작불 소리',
               os.path.join(HERE, 'thumb_ep01.jpg'), ACCENTS['orange'])

    # 비교판: 왼쪽 벤치마킹(수집본) / 오른쪽 우리
    bl = Image.open(os.path.join(BENCH, 'logo.jpg')).convert('RGB').resize((400, 400))
    bb = Image.open(os.path.join(BENCH, 'banner.jpg')).convert('RGB').resize((800, 450))
    bth = Image.open(os.path.join(BENCH, 'thumbs.jpg')).convert('RGB').crop((0, 0, 480, 270)).resize((800, 450))
    ol = Image.open(os.path.join(HERE, 'logo.jpg')).resize((400, 400))
    ob = Image.open(os.path.join(HERE, 'banner.jpg')).resize((800, 450))
    ot = Image.open(os.path.join(HERE, 'thumb_ep01.jpg')).resize((800, 450))
    CW, PAD, HEAD = 1700, 30, 90
    rows = [(bl, ol, 400, '로고'), (bb, ob, 450, '배너'), (bth, ot, 450, '썸네일')]
    Ht = HEAD + sum(r[2] + 80 for r in rows) + PAD
    cv = Image.new('RGB', (CW, Ht), (245, 245, 240))
    d = ImageDraw.Draw(cv)
    fh = ImageFont.truetype(FONT, 44)
    fl = ImageFont.truetype(FONT, 34)
    d.text((PAD + 200, 25), '벤치마킹 (아늑한 빗소리, 수집본)', font=fh, fill=(40, 40, 40))
    d.text((PAD + 1000, 25), '우리 (포근한 밤소리, 새로 만듦)', font=fh, fill=(40, 40, 40))
    y = HEAD
    for b, o, h, label in rows:
        d.text((PAD, y + 10), label, font=fl, fill=(120, 0, 120))
        y += 60
        cv.paste(b, (PAD + 20 + (800 - b.width) // 2, y))
        cv.paste(o, (PAD + 850 + (800 - o.width) // 2, y))
        y += h + 20
    cv.save(os.path.join(HERE, 'compare.jpg'), quality=88)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == '--thumb':
        _, _, _, base, l1, l2, out, *rest = sys.argv
        acc = tuple(int(rest[0].lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) if rest else ACCENTS['orange']
        print(make_thumb(base, l1, l2, out, acc))
    else:
        main_all()
