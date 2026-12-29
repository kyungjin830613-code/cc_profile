"""후니정치송 배치 복제용 배경: 검정 + 아래 채널 이름(금색 붓글씨 느낌). usage: make_pol_bg.py <out.png> <brand>"""
import sys

from PIL import Image, ImageDraw, ImageFont

F = "C:/Users/kyung/.claude/skills/shopping-shorts/assets/fonts/NanumPenScript-Regular.ttf"
out, brand = sys.argv[1], sys.argv[2]
im = Image.new("RGB", (1080, 1920), (0, 0, 0))
d = ImageDraw.Draw(im)
f = ImageFont.truetype(F, 120)
bb = d.textbbox((0, 0), brand, font=f, stroke_width=2)
w, h = bb[2] - bb[0], bb[3] - bb[1]
# 벤치마킹: 채널 이름 1562~1699 (가운데 약 1630), 금색 #F2B705
d.text(((1080 - w) / 2 - bb[0], 1630 - h / 2 - bb[1]), brand, font=f, fill=(242, 183, 5), stroke_width=2,
       stroke_fill=(242, 183, 5))
im.save(out)
print(out, w, h)
