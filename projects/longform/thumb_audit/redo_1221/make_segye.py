# 세계가 고른 한국 6~9편 썸네일 — 1·2편 틀(tpl_s12) 그대로 (12-21 사장님 "썸네일 통일")
# usage: python make_segye.py ep07 out.jpg
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__))
EP, OUT = sys.argv[1], sys.argv[2]
sys.argv = [sys.argv[0], os.path.join(HERE, 'Pretendard-Black.otf')]
sys.path.insert(0, HERE)
from tpl_s12 import *
cfg = json.load(open(os.path.join(HERE, 'segye_cfg.json'), encoding='utf-8'))[EP]
EP1 = 'D:/riya/썸네일점검/세계가고른한국/2026-12-09_slVs9kv3jJI.jpg'

def band(im, white, red, glyph_h=92, sx=0.88, maxw=1060):
    d = ImageDraw.Draw(im); d.rectangle((0, 600, 1280, 720), fill=K)
    size = int(glyph_h * 1.36)
    a = text_img(white, size, W, 0); b = text_img(red, size, R, 0)
    total = a.width + b.width
    k = min(sx, maxw / total)
    a = a.resize((int(a.width * k), a.height), Image.LANCZOS); b = b.resize((int(b.width * k), b.height), Image.LANCZOS)
    x = (1280 - a.width - b.width) // 2; cy = 656
    im.paste(a, (x, cy - a.height // 2), a); im.paste(b, (x + a.width, cy - b.height // 2), b)
    return x, x + a.width + b.width

def draw_flag(im, kind, x, y, w=140, h=90):
    d = ImageDraw.Draw(im)
    d.rectangle((x-5, y-5, x+w+5, y+h+5), fill=W)
    if kind == 'HK':
        d.rectangle((x, y, x+w, y+h), fill=(222, 41, 16))
        import math
        cx, cy = x + w//2, y + h//2
        for i in range(5):
            a = math.radians(90 + i*72)
            px, py = cx + 17*math.cos(a), cy - 17*math.sin(a)
            d.ellipse((px-13, py-13, px+13, py+13), fill=W)
        d.ellipse((cx-6, cy-6, cx+6, cy+6), fill=(222, 41, 16))
    elif kind == 'US':
        for i in range(13):
            d.rectangle((x, y + i*h/13, x+w, y + (i+1)*h/13), fill=(178, 34, 52) if i % 2 == 0 else W)
        d.rectangle((x, y, x + int(w*0.42), y + int(h*7/13)), fill=(60, 59, 110))
        for r in range(5):
            for c in range(6):
                sx_, sy_ = x + 6 + c*9.5, y + 5 + r*9
                d.ellipse((sx_-2, sy_-2, sx_+2, sy_+2), fill=W)

frames = {}
def frame(p):
    if p not in frames: frames[p] = Image.open(p).convert('RGB')
    return frames[p]

from PIL import ImageFilter
def padded(src, box, top=118):
    """영상 위 정보 띠(0~top) 대신 화면 윗부분을 거울+흐림으로 채워, 얼굴을 위 글자 아래로 내린다."""
    x0, y0, x1, y1 = box
    if y0 >= top: return src.crop(box)
    pad = top - y0
    content = src.crop((x0, top, x1, y1))
    m = content.crop((0, 0, content.width, min(pad, content.height))).transpose(Image.FLIP_TOP_BOTTOM)
    m = m.resize((content.width, pad)).filter(ImageFilter.GaussianBlur(18))
    m = ImageEnhance.Brightness(m).enhance(0.55)
    out = Image.new('RGB', (content.width, pad + content.height)); out.paste(m, (0, 0)); out.paste(content, (0, pad))
    return out
bg = padded(frame(cfg['bg']), tuple(cfg['bg_box']), cfg.get('pad_top', 118))
bg = ImageEnhance.Color(bg).enhance(1.12).resize((1280, 720), Image.LANCZOS)
if cfg.get('bg_bright'): bg = ImageEnhance.Brightness(bg).enhance(cfg['bg_bright'])
im = Image.new('RGB', (1280, 720), K); im.paste(bg, (0, 0))
logo_src = Image.open(EP1).convert('RGB').resize((1280, 720)).crop((1113, 453, 1257, 597))
top = squeeze(cfg['top'], 108, Y, 12, 1220)
shadow_paste(im, top, ((1280 - top.width) // 2, 4))
if cfg.get('flag'):
    fx = 28
    for f in cfg['flag']:
        draw_flag(im, f, fx, 150); fx += 160
for c in cfg['cards']:
    card(im, frame(c['src']), tuple(c['box']), tuple(c['xy']), tuple(c['wh']), c['cap'], c.get('size', 38))
tag(im, cfg['tag'], 40, 552)
logo(im, logo_src)
if cfg.get('ai'): ai_mark(im)
band(im, cfg['white'], cfg['red'])
im.save(OUT, quality=93)
print(OUT, os.path.getsize(OUT))
