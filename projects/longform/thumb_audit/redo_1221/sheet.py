# usage: python sheet.py video out_sheet.jpg step [start] [end] -> frames + numbered sheet
import sys, subprocess, os
from PIL import Image, ImageDraw, ImageFont
v, out, step = sys.argv[1], sys.argv[2], float(sys.argv[3])
st = float(sys.argv[4]) if len(sys.argv) > 4 else 2
dur = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',v]).decode().strip())
en = float(sys.argv[5]) if len(sys.argv) > 5 else dur - 1
fd = os.path.splitext(out)[0] + '_fr'; os.makedirs(fd, exist_ok=True)
ts = []; t = st
while t < en: ts.append(t); t += step
ims = []
for t in ts:
    p = os.path.join(fd, f'{int(t):05d}.jpg')
    if not os.path.exists(p):
        subprocess.run(['ffmpeg','-v','error','-ss',str(t),'-i',v,'-frames:v','1','-q:v','2','-y',p])
    if os.path.exists(p): ims.append((t, p))
cols = 8; tw, th = 240, 135
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols*tw, rows*th), 'black'); d = ImageDraw.Draw(S)
for i, (t, p) in enumerate(ims):
    im = Image.open(p).convert('RGB').resize((tw, th)); x, y = (i%cols)*tw, (i//cols)*th
    S.paste(im, (x, y)); d.rectangle((x, y, x+44, y+16), fill='black'); d.text((x+2, y+2), str(int(t)), fill='yellow')
S.save(out, quality=85); print(len(ims), 'frames', dur)
