"""clips.json 각 클립의 ss, +1.2, +2.4초 화면을 한 장으로 (컷 넘김·글자 확인용). usage: python clip_sheet.py <work_dir> <src_dir> <out.jpg>"""
import json, subprocess, sys, shutil, io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

sys.stdout.reconfigure(encoding="utf-8")
WD, SD, OUT = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
FF = shutil.which("ffmpeg")
C = {k: v for k, v in json.loads((WD / "clips.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
tw, th = 320, 180
sheet = Image.new("RGB", (tw * 3 + 160, th * len(C)), (0, 0, 0)); d = ImageDraw.Draw(sheet)
f = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", 16)
for r, (k, c) in enumerate(C.items()):
    d.text((4, r * th + 4), k, font=f, fill=(255, 255, 0))
    for j, dt in enumerate((0, 1.2, 2.4)):
        b = subprocess.run([FF, "-v", "error", "-ss", f'{c["ss"] + dt:.2f}', "-i", SD / c["src"], "-frames:v", "1",
                            "-vf", f"scale={tw}:{th}", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
        if b:
            sheet.paste(Image.open(io.BytesIO(b)).convert("RGB"), (160 + j * tw, r * th))
sheet.save(OUT, quality=85)
print(OUT)
