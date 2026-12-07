# 궁금해서 큰일 테스트 01 렌더러
# 사용: python render.py --voices <대사 mp3 폴더(L01.mp3~L11.mp3)> --out <결과.mp4> [--ffmpeg ffmpeg]
# 필요: Pillow, ffmpeg/ffprobe (PATH 또는 --ffmpeg 경로)
import argparse, json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1080, 1920, 30
PRE, GAP, TAIL = 0.5, 0.35, 2.0
COL = {"gung": (120, 200, 90), "keun": (255, 150, 60), "office": (190, 190, 190)}
NAME = {"gung": "궁금이", "keun": "큰일이", "office": "관리실"}

ap = argparse.ArgumentParser()
ap.add_argument("--voices", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--ffmpeg", default="ffmpeg")
a = ap.parse_args()
FF = a.ffmpeg
FP = os.path.join(os.path.dirname(FF), "ffprobe") if os.path.dirname(FF) else "ffprobe"

S = json.load(open(os.path.join(HERE, "script.json"), encoding="utf-8"))
font = lambda n: ImageFont.truetype(os.path.join(HERE, "font", "Pretendard-Bold.otf"), n)
F_SUB, F_NAME, F_TOP, F_HUD, F_END = font(62), font(44), font(40), font(190), font(70)

def dur(p):
    o = subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                       capture_output=True, text=True).stdout.strip()
    return float(o)

# 타임라인
t = PRE; segs = []
for i, L in enumerate(S["lines"]):
    v = os.path.join(a.voices, L["id"] + ".mp3")
    d = dur(v)
    end = t + d + (TAIL if i == len(S["lines"]) - 1 else GAP)
    segs.append(dict(L, start=t, vdur=d, end=end, voice=v))
    t = end
TOTAL = t

bgs = [Image.open(os.path.join(HERE, "bg", f"bg{i}.jpg")).convert("RGB") for i in range(5)]
_c = {}
def ch(name):
    if name not in _c:
        _c[name] = Image.open(os.path.join(HERE, "chars", name + ".png")).convert("RGBA")
    return _c[name]

def put(fr, im, cx, bottom, w, bright=1.0):
    s = w / im.width
    im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.BILINEAR)
    if bright != 1.0:
        r, g, b, al = im.split()
        rgb = ImageEnhance.Brightness(Image.merge("RGB", (r, g, b))).enhance(bright)
        im = Image.merge("RGBA", (*rgb.split(), al))
    fr.alpha_composite(im, (int(cx - im.width / 2), int(bottom - im.height)))

def wrap(text, f, maxw):
    lines, cur = [], ""
    for word in text.split(" "):
        test = (cur + " " + word).strip()
        if f.getlength(test) <= maxw: cur = test
        else: lines.append(cur); cur = word
    lines.append(cur); return lines

def frame(tt):
    sg = next((s for s in segs if s["start"] <= tt < s["end"]), segs[-1])
    lt = tt - sg["start"]; segd = sg["end"] - sg["start"]
    z = 1.0 + 0.04 * (lt / segd)
    bg = bgs[sg["bg"]]; bw, bh = int(W * z), int(H * z)
    fr = bg.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert("RGBA")
    if tt < sg["start"] + 0.001 and sg is segs[0]: pass
    talking = sg["start"] <= tt < sg["start"] + sg["vdur"]
    bob = lambda who: (math.sin(tt * 14) * 10 if (talking and sg["who"] == who) else 0)
    pop = 1.0 + 0.12 * max(0, 1 - lt / 0.15)
    dark = 0.85 if sg["bg"] in (1, 2, 3) else 1.0
    shot = sg["shot"]
    if shot == "heads":
        for who, cx in (("gung", 300), ("keun", 780)):
            sp = sg["who"] == who
            w = (560 if sp else 500) * pop
            put(fr, ch(f"{who}_{sg[who]}"), cx, 1640 + bob(who), w, dark if sp else dark * 0.6)
    elif shot == "bodies":
        put(fr, ch("gung_body"), 330, 1700 + bob("gung"), 520 * pop, dark)
        put(fr, ch("keun_body"), 780, 1700 + bob("keun"), 400 * pop, dark * 0.7)
    elif shot == "one":
        put(fr, ch(f"gung_{sg['gung']}"), 300, 1680 + bob("gung"), 470 * pop, dark)
    elif shot == "keunbody":
        put(fr, ch("keun_body"), 760, 1720 + bob("keun"), 470 * pop, dark)
    d = ImageDraw.Draw(fr)
    # 상단 라벨
    tl = S["top_label"]; tw = F_TOP.getlength(tl)
    d.rounded_rectangle((W / 2 - tw / 2 - 30, 170, W / 2 + tw / 2 + 30, 240), 35, fill=(20, 20, 30, 200))
    d.text((W / 2, 205), tl, font=F_TOP, fill=(255, 230, 120), anchor="mm")
    # 자막
    if lt < sg["vdur"] + 0.25:
        ls = wrap(sg["text"], F_SUB, 900); y = 330
        nm = NAME[sg["who"]]; nw = F_NAME.getlength(nm)
        d.rounded_rectangle((W / 2 - nw / 2 - 24, y - 4, W / 2 + nw / 2 + 24, y + 60), 30, fill=COL[sg["who"]] + (255,))
        d.text((W / 2, y + 28), nm, font=F_NAME, fill=(20, 20, 20), anchor="mm")
        y += 90
        mw = max(F_SUB.getlength(x) for x in ls)
        bx = Image.new("RGBA", (int(mw + 60), 84 * len(ls) + 12), (0, 0, 0, 0))
        ImageDraw.Draw(bx).rounded_rectangle((0, 0, bx.width - 1, bx.height - 1), 24, fill=(0, 0, 0, 150))
        fr.alpha_composite(bx, (int(W / 2 - bx.width / 2), y - 6)); d = ImageDraw.Draw(fr)
        for ln in ls:
            d.text((W / 2, y + 36), ln, font=F_SUB, fill=(255, 255, 255), anchor="mm", stroke_width=7, stroke_fill=(0, 0, 0))
            y += 84
    if sg.get("hud"):
        al = int(255 * min(1, lt / 0.6))
        d.text((W / 2, 900), sg["hud"], font=F_HUD, fill=(255, 220, 80, al), anchor="mm", stroke_width=10, stroke_fill=(0, 0, 0, al))
    if sg.get("end_text") and tt > TOTAL - 1.8:
        d.text((W / 2, 1180), sg["end_text"], font=F_END, fill=(255, 255, 255), anchor="mm", stroke_width=7, stroke_fill=(0, 0, 0))
    return fr.convert("RGB")

os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
silent = a.out + ".video.mp4"
p = subprocess.Popen([FF, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium", silent],
                     stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
n = int(TOTAL * FPS)
for k in range(n):
    p.stdin.write(frame(k / FPS).tobytes())
p.stdin.close(); p.wait()

cmd = [FF, "-y", "-i", silent]
for s in segs: cmd += ["-i", s["voice"]]
flt = "".join(f"[{i+1}:a]adelay={int(s['start']*1000)}|{int(s['start']*1000)},aresample=44100[a{i}];" for i, s in enumerate(segs))
flt += "".join(f"[a{i}]" for i in range(len(segs))) + f"amix=inputs={len(segs)}:normalize=0[aout]"
cmd += ["-filter_complex", flt, "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{TOTAL:.2f}", a.out]
subprocess.run(cmd, check=True, stderr=subprocess.DEVNULL)
print(f"OK {a.out} {TOTAL:.1f}s")
