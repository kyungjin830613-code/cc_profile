"""본보기 3편 vs 우리 시험본 나란히(같은 시각 3곳) + 휴대폰 360px 캡처 3장.
usage: python compare.py <ours.mp4> <out_dir>"""
import subprocess, sys, shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FF = shutil.which("ffmpeg")
REF = Path("D:/riya/쇼츠시험본/1231/ref")
REFS = ["1-_QZEf_H2g", "VeYbKv_Gn0Q", "XztMhMODUwM"]
ours = Path(sys.argv[1]); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
TS = [0.5, 10, 25]
f = ImageFont.truetype("C:/Windows/Fonts/malgunbd.ttf", 22)


def grab(src, t, w):
    p = out / f"_g_{src.stem}_{t}.png"
    subprocess.run([FF, "-v", "error", "-y", "-ss", str(t), "-i", src, "-frames:v", "1", "-vf", f"scale={w}:-1", p], check=True)
    return Image.open(p)


cols = [REF / f"{r}.mp4" for r in REFS] + [ours]
names = ["본보기 이것만", "본보기 평양냉면", "본보기 풀네임", "우리 시험본"]
W = 270
sheet = Image.new("RGB", (W * 4, (480 + 30) * len(TS)), (40, 40, 40)); d = ImageDraw.Draw(sheet)
for r, t in enumerate(TS):
    for c, src in enumerate(cols):
        sheet.paste(grab(src, t, W), (c * W, r * 510 + 30))
        d.text((c * W + 6, r * 510 + 4), f"{names[c]} {t}s", font=f, fill=(255, 255, 0))
sheet.save(out / "compare_ref_vs_ours.jpg", quality=90)
for t in (0.8, 14, 32):  # 휴대폰 360px
    grab(ours, t, 360).save(out / f"phone360_{t}s.png")
print("ok", out)
