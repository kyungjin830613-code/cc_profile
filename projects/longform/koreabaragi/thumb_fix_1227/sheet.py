#!/usr/bin/env python3
"""360px(휴대폰 칸) 모음판: python sheet.py out.jpg cols img1 img2 ... (라벨=파일명)"""
import sys, os
from PIL import Image, ImageDraw, ImageFont
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
W, H, LH = 360, 203, 22
f = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 14)
rows = (len(files) + cols - 1) // cols
im = Image.new("RGB", (cols * (W + 8) + 8, rows * (H + LH + 8) + 8), "white")
d = ImageDraw.Draw(im)
for i, fn in enumerate(files):
    x, y = 8 + (i % cols) * (W + 8), 8 + (i // cols) * (H + LH + 8)
    t = Image.open(fn).convert("RGB").resize((W, H), Image.LANCZOS)
    im.paste(t, (x, y + LH))
    d.text((x, y + 2), os.path.basename(fn)[:44], fill="black", font=f)
im.save(out, quality=88)
print(out, im.size)
