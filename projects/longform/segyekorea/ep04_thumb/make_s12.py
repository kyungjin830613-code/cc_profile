# 4편 은행 달력 썸네일을 1·2편 틀로 다시 만든다 (12-18 사장님 "세계가 고른 한국 썸네일도 점검해줘")
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
FONT, BG, Q, CAL, EP1, OUT = sys.argv[1:7]
sys.argv = [sys.argv[0], FONT]
from tpl_s12 import *
bg = Image.open(BG).convert('RGB')
bg = ImageEnhance.Color(bg).enhance(1.12).resize((1280, 720), Image.LANCZOS)
im = Image.new('RGB', (1280, 720), K); im.paste(bg, (0, 0))
q = Image.open(Q).convert('RGB'); cal = Image.open(CAL).convert('RGB')
logo_src = Image.open(EP1).convert('RGB').resize((1280,720)).crop((1113, 453, 1257, 597))
top = squeeze('은행 달력 하나에 왜 줄을 설까?', 108, Y, 12, 1250)
shadow_paste(im, top, ((1280 - top.width) // 2, 4))
# 영국 국기(간단형): 남색 바탕 + 흰·빨강 십자
d = ImageDraw.Draw(im); x, y, w, h = 28, 150, 140, 90
d.rectangle((x-5, y-5, x+w+5, y+h+5), fill=W); d.rectangle((x, y, x+w, y+h), fill=(1, 33, 105))
d.line((x, y, x+w, y+h), fill=W, width=18); d.line((x, y+h, x+w, y), fill=W, width=18)
d.line((x, y, x+w, y+h), fill=(200, 16, 46), width=6); d.line((x, y+h, x+w, y), fill=(200, 16, 46), width=6)
d.rectangle((x+w//2-14, y, x+w//2+14, y+h), fill=W); d.rectangle((x, y+h//2-14, x+w, y+h//2+14), fill=W)
d.rectangle((x+w//2-8, y, x+w//2+8, y+h), fill=(200, 16, 46)); d.rectangle((x, y+h//2-8, x+w, y+h//2+8), fill=(200, 16, 46))
card(im, q, (300, 145, 1000, 530), (30, 262), (330, 230), '은행 대기 줄', 38)
card(im, cal, (560, 150, 1080, 590), (930, 205), (310, 262), '종이 달력', 40)
tag(im, '영국 가디언 보도', 40, 552)
logo(im, logo_src)
ai_mark(im)
bottom_band(im, '606만 부 찍어도 ', '동났다!')
im.save(OUT, quality=93)
im.resize((360, 203), Image.LANCZOS).save(OUT.replace('.jpg', '_360.jpg'))
