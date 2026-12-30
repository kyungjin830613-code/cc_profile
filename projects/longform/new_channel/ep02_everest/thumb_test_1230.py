"""2편 에베레스트 썸네일 테스트 2안 (12-30, 반짝이) — 벤치마킹 '신비한 지식도서관' 터진 썸네일 틀 그대로.
리야 전달 사장님 원문(12-30 밤): "그냥 벤치마킹 한 채널 그대로 칼카피해. 그러면 제목만 살짝 조금씩 변형만 시키고 그럼 잘 될 거 아니야."
- A안 틀 = 「북극 이글루에서 / 왜 옷을 벗고 자는 걸까?」(RUgj6f-IuYc, 130만): 왼쪽 위 얼음 온도 딱지, 오른쪽 위 민트 한마디 + 민트 화살표, 아래 왼쪽 흰·노랑 2줄
- B안 틀 = 「인간은 아마존 깊은 곳을 / 왜 아직도 못 가는 것일까?」(ayH21bI3aKc, 55만): 인물 2명 헤드램프, 오른쪽 위 민트 한마디, 아래 왼쪽 흰·노랑 2줄
그림은 우리가 새로 생성(그쪽 파일·인물 복사 안 함): D:/riya/thumb_clip_1230/ev/bg_A.*, bg_B.*  결과 D:/riya/thumb_clip_1230/ev/thumb_A.jpg, thumb_B.jpg (저장소에 넣지 않음)
숫자: 체감 -60℃ = FACTS C4·C5. 글자 줄 위치는 벤치마킹 실측(흰 457~564, 노랑 588~693, 왼쪽 38)에서 잘림 규칙(24px)에 맞게 10px 올림.
"""
import glob, sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
FB = 'D:/롱폼생성기/fonts/GmarketSansTTFBold.ttf'; D = 'D:/riya/thumb_clip_1230/ev/'; W, H = 1280, 720
WHITE, YELLOW, MINT, BLACK = (255, 255, 255), (255, 228, 0), (70, 235, 160), (0, 0, 0)
X0 = 38


def bg(p, z=1.0, cx=.5, cy=.5):
    im = Image.open(p).convert('RGB'); s = max(W / im.width, H / im.height) * z
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = round((im.width - W) * cx); y = round((im.height - H) * cy); im = im.crop((x, y, x + W, y + H))
    im = ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(1.08)).enhance(1.15)
    g = Image.new('L', (W, H), 0); d = ImageDraw.Draw(g)  # 아래 글자 뒤만 살짝 어둡게(벤치마킹과 같음)
    for i in range(300): d.rectangle((0, H - 300 + i, W, H - 299 + i), fill=round(150 * (i / 300) ** 1.4))
    return Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), im, g)


def text_fit(d, xy, s, size, maxw, stroke, anchor='ls'):
    while size > 60:
        f = ImageFont.truetype(FB, size); b = d.textbbox(xy, s, font=f, anchor=anchor, stroke_width=stroke)
        if b[2] <= maxw: return f, b
        size -= 2
    return f, b


def line(im, base_y, s, fill, size=108):
    d = ImageDraw.Draw(im); f, b = text_fit(d, (X0, base_y), s, size, W - 30, 8)
    d.text((X0, base_y), s, font=f, fill=fill, stroke_width=8, stroke_fill=BLACK, anchor='ls'); print(s, f.size, b)


def mint(im, s, right=W - 40, top=34, size=44):
    d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, size)
    b = d.textbbox((0, 0), s, font=f, stroke_width=5); x = right - (b[2] - b[0])
    d.text((x - b[0], top - b[1]), s, font=f, fill=MINT, stroke_width=5, stroke_fill=BLACK); return (x, top, right, top + b[3] - b[1])


def arrow(im, tail, head, w=30):
    """민트 굵은 화살표(검은 테두리), tail→head"""
    import math
    d = ImageDraw.Draw(im); (x1, y1), (x2, y2) = tail, head; ang = math.atan2(y2 - y1, x2 - x1)
    L = math.hypot(x2 - x1, y2 - y1); hl = w * 2.2
    def pt(a, r, base=(x1, y1)): return (base[0] + r * math.cos(a), base[1] + r * math.sin(a))
    bx, by = x2 - hl * math.cos(ang), y2 - hl * math.sin(ang); n = ang + math.pi / 2
    poly = [pt(n, w / 2), pt(n, -w / 2), (bx - w / 2 * math.cos(n), by - w / 2 * math.sin(n)),
            (bx - w * 1.3 * math.cos(n), by - w * 1.3 * math.sin(n)), (x2, y2),
            (bx + w * 1.3 * math.cos(n), by + w * 1.3 * math.sin(n)), (bx + w / 2 * math.cos(n), by + w / 2 * math.sin(n))]
    d.polygon(poly, fill=MINT, outline=BLACK, width=5)


def ice_badge(im, cx=210, cy=150, r=120):
    """이글루 썸네일의 '-50℃' 얼음 딱지 자리 → '체감 -60℃' (그림은 우리가 그림)"""
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for k in range(r, 0, -2):
        t = k / r; d.ellipse((cx - k, cy - k, cx + k, cy + k), fill=(int(20 + 60 * (1 - t)), int(70 + 110 * (1 - t)), int(150 + 90 * (1 - t)), 235))
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(220, 245, 255, 255), width=8)
    im.paste(lay, (0, 0), lay); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FB, 92); ff = ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf', 80); fs = ImageFont.truetype(FB, 40)
    d.text((cx, cy - 58), '체감', font=fs, fill=WHITE, stroke_width=5, stroke_fill=(10, 40, 90), anchor='mm')
    a, c = '-60', '℃'; wa = d.textlength(a, font=f); wc = d.textlength(c, font=ff); x = cx - (wa + wc) / 2
    d.text((x, cy + 48), a, font=f, fill=(235, 250, 255), stroke_width=6, stroke_fill=(10, 40, 90), anchor='ls')
    d.text((x + wa, cy + 48), c, font=ff, fill=(235, 250, 255), stroke_width=6, stroke_fill=(10, 40, 90), anchor='ls')


def unmark(im):
    """제미나이 반짝 표시(오른쪽 아래)를 옆 눈밭으로 덮음"""
    cx, cy, w, h = int(W * .909), int(H * .841), 110, 100  # 1344x756 원본 기준 (1222,636)
    x0, y0 = cx - w // 2, cy - h // 2
    patch = im.crop((x0 - 100, y0, x0 - 100 + w, y0 + h)).filter(ImageFilter.GaussianBlur(4))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).ellipse((6, 6, w - 6, h - 6), fill=255); m = m.filter(ImageFilter.GaussianBlur(10))
    im.paste(patch, (x0, y0), m)


def mk(key, l1, l2, tag, extra=None, tag_right=W - 40, **k):
    p = glob.glob(D + f'bg_{key}.*')[0]; im = bg(p, **k)
    unmark(im)
    if extra: extra(im)
    mint(im, tag, right=tag_right); line(im, H - 176, l1, WHITE); line(im, H - 50, l2, YELLOW)
    out = D + f'thumb_{key}.jpg'; im.save(out, quality=94); print('저장', out); return im


ARROW_A = ((860, 92), (990, 118))  # 민트 한마디 끝에서 오른쪽 위 헬기 쪽으로

if __name__ == '__main__':
    want = sys.argv[1:] or ['A', 'B']
    if 'A' in want:
        mk('A', '에베레스트 정상에서', '왜 헬기도 못 데려올까?', '헬기가 있는데도?', tag_right=900,
           extra=lambda im: (ice_badge(im), arrow(im, *ARROW_A)))
    if 'B' in want:
        mk('B', '구조 헬기는 데스존에', '왜 아직도 못 가는 걸까?', '추위보다 더 무서운 건?')
