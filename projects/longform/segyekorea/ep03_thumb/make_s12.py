# 3편 러시아 패딩 썸네일을 1·2편 틀로 다시 만든다 (12-17 사장님 지시)
# 사용: python3 make_s12.py <폰트> <p1 모스크바 배경> <p2 동묘> <1편 썸네일(로고 자르기)> <출력>
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
FONT, P1, P2, EP1, OUT = sys.argv[1:6]
sys.argv = [sys.argv[0], FONT]
from tpl_s12 import *

bg = Image.open(P1).convert('RGB')
bg = ImageEnhance.Color(bg).enhance(1.1).resize((1280, 716), Image.LANCZOS)
im = Image.new('RGB', (1280, 720), K); im.paste(bg, (0, 0))
# 위 질문 줄 뒤 살짝 어둡게
shade = Image.new('RGBA', (1280, 150), (0, 0, 0, 120)); im.paste(shade, (0, 0), shade)
dong = Image.open(P2).convert('RGB')
logo_src = Image.open(EP1).convert('RGB').crop((1113, 453, 1257, 597))

top = fit('왜 한국 아저씨 패딩에 줄을 설까?', 118, Y, 12, 1250)
im.paste(top, ((1280 - top.width) // 2, 8), top)
flag(im, 28, 150, 140, 90, [(255, 255, 255), (0, 57, 166), (213, 43, 30)])
card(im, dong, (0, 230, 1024, 1024), (30, 255), (380, 285), '동묘 3~4만 원')
card(im, bg, (880, 150, 1280, 560), (860, 190), (390, 290), '러시아 20~30만 원', 38)
tag(im, '현지 보도·시장 가격', 40, 556)
logo(im, logo_src)
ai_mark(im)
bottom_band(im, '3만 원 아저씨 패딩이 ', '30만 원!')
im.save(OUT, quality=93)
im.resize((360, 203), Image.LANCZOS).save(OUT.replace('.jpg', '_360.jpg'))
