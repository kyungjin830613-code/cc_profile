"""군림보형 / 썰 카드형 렌더 (12-31, 반짝이). 같은 대본·목소리로 두 틀.
usage: python render.py <work_dir> <out.mp4> --style gun|card
work_dir: script.json, lines.json, voice.wav (tts.py 결과)
프레임을 PIL로 그려 ffmpeg(NVENC)로 파이프. 음악은 이득만, loudnorm 안 씀."""
import argparse, json, math, shutil, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
FONTD = Path("D:/riya/C정리_12-09/C/자동편집기_결과/_작업폴더")
F_B = str(FONTD / "GmarketSansTTFBold.ttf")
F_M = str(FONTD / "GmarketSansTTFMedium.ttf")
F_N = str(FONTD / "BlackHanSans-Regular.ttf")
FF = shutil.which("ffmpeg")
W, H, FPS = 1080, 1920, 30
BGM = Path("C:/Users/kyung/.shopping-shorts/bgm/epic/New Hero in Town.mp3")
G = Path(__file__).resolve().parents[1]
IMG = {"port": G / "assets3/c_13.jpg", "wafer": G / "assets/c_02.jpg", "seoul": G / "assets3/c_05.jpg", "portsat": G / "assets/c_01.jpg"}
SRC = "자료 사진: 위키미디어 공용(CC0·퍼블릭 도메인, NASA 위성사진) · 수치: 산업통상부 11-19 발표"
_fc = {}


def font(p, s):
    if (p, s) not in _fc:
        _fc[(p, s)] = ImageFont.truetype(p, s)
    return _fc[(p, s)]


def ease(x):
    x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3


def ctext(d, cx, y, t, f, fill, stroke=0, sc=(0, 0, 0)):
    w = d.textlength(t, font=f)
    d.text((cx - w / 2, y), t, font=f, fill=fill, stroke_width=stroke, stroke_fill=sc)


def cover(im, w, h):
    r = max(w / im.width, h / im.height)
    im = im.resize((math.ceil(im.width * r), math.ceil(im.height * r)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


class Pics:
    def __init__(self, w, h):
        self.w, self.h = w, h; self.cache = {}

    def photo(self, key, t, dur):
        if key not in self.cache:
            self.cache[key] = cover(Image.open(IMG[key]).convert("RGB"), int(self.w * 1.12), int(self.h * 1.12))
        big = self.cache[key]
        z = 1.12 - 0.10 * (t / max(dur, 0.1))  # 천천히 밀어 들어감
        cw, ch = self.w * z / 1.12 * 1.12 / z, 0
        cw, ch = int(self.w * 1.12 / z), int(self.h * 1.12 / z)
        x, y = (big.width - cw) // 2, (big.height - ch) // 2
        return big.crop((x, y, x + cw, y + ch)).resize((self.w, self.h), Image.BILINEAR)

    def card(self, key, t, dur):
        w, h = self.w, self.h
        im = Image.new("RGB", (w, h), (14, 22, 44)); d = ImageDraw.Draw(im)
        for i in range(0, w, 60):
            d.line([(i, 0), (i, h)], fill=(22, 32, 60))
        for j in range(0, h, 60):
            d.line([(0, j), (w, j)], fill=(22, 32, 60))
        s = w / 1080
        Y = (255, 214, 0); WH = (255, 255, 255); GR = (150, 165, 200)
        a = ease(t / 0.6)
        if key == "trillion":
            n = int(1_000_000_000_000 * ease(t / 1.4))
            ctext(d, w / 2, h * 0.16, "2026년 누적 수출", font(F_B, int(56 * s)), GR)
            ctext(d, w / 2, h * 0.34, f"${n:,}", font(F_N, int(92 * s)), Y)
            if t > 1.4:
                k = ease((t - 1.4) / 0.25)
                f = font(F_N, int(150 * s * (1.25 - 0.25 * k)))
                ctext(d, w / 2, h * 0.56, "1조 달러 돌파", f, WH, 6, (0, 0, 0))
        elif key in ("rank3", "rank4"):
            ctext(d, w / 2, h * 0.07, "수출 1조 달러 클럽", font(F_B, int(64 * s)), Y)
            names = ["미국", "독일", "중국", "한국"]
            cols = [(60, 110, 200), (70, 70, 70), (200, 50, 50), (255, 214, 0)]
            bw, bh, gap = int(220 * s), int(300 * s), int(30 * s)
            x0 = (w - (4 * bw + 3 * gap)) / 2
            for i in range(4):
                x = x0 + i * (bw + gap); y = h * 0.30
                show = i < 3 or key == "rank4"
                if key == "rank3":
                    k = ease((t - i * 0.35) / 0.35)
                else:
                    k = 1 if i < 3 else ease((t - 0.2) / 0.3)
                if i == 3 and not show:
                    d.rounded_rectangle([x, y, x + bw, y + bh], 24, outline=GR, width=5)
                    ctext(d, x + bw / 2, y + bh * 0.3, "?", font(F_N, int(140 * s)), GR)
                    continue
                yy = y + (1 - k) * 80
                if k <= 0:
                    continue
                d.rounded_rectangle([x, yy, x + bw, yy + bh], 24, fill=cols[i])
                fc = (0, 0, 0) if i == 3 else WH
                if i == 3:
                    ctext(d, x + bw / 2, yy + bh * 0.18, "4", font(F_N, int(80 * s)), fc)
                    ctext(d, x + bw / 2, yy + bh * 0.60, names[i], font(F_B, int(58 * s)), fc)
                else:
                    ctext(d, x + bw / 2, yy + bh * 0.40, names[i], font(F_B, int(58 * s)), fc)
            if key == "rank4" and t > 0.5:
                ctext(d, x0 + 3 * (bw + gap) + bw / 2, h * 0.30 + bh + 30 * s, "4번째!", font(F_B, int(52 * s)), Y)
        elif key in ("y1964", "x10000"):
            base = h * 0.80
            ctext(d, w * 0.27, base + 16 * s, "1964년", font(F_B, int(52 * s)), WH)
            ctext(d, w * 0.73, base + 16 * s, "2026년", font(F_B, int(52 * s)), WH)
            d.rectangle([w * 0.27 - 70 * s, base - 8 * s, w * 0.27 + 70 * s, base], fill=GR)
            ctext(d, w * 0.27, base - 80 * s, "1억 달러", font(F_N, int(64 * s)), GR)
            if key == "x10000":
                k = ease(t / 1.0); top = base - (base - h * 0.12) * k
                d.rectangle([w * 0.73 - 110 * s, top, w * 0.73 + 110 * s, base], fill=Y)
                ctext(d, w * 0.73, max(top - 80 * s, 4), "1조 달러", font(F_N, int(64 * s)), Y)
                if t > 0.9:
                    ctext(d, w * 0.43, h * 0.30, "×10,000", font(F_N, int(130 * s)), WH, 6)
            else:
                ctext(d, w * 0.73, base - 80 * s, "?", font(F_N, int(90 * s)), GR)
        elif key == "ai":
            ctext(d, w / 2, h * 0.08, "AI 열풍", font(F_N, int(100 * s)), WH)
            cx, cy, r = w * 0.36, h * 0.58, int(150 * s)
            d.rounded_rectangle([cx - r, cy - r, cx + r, cy + r], 20, fill=(40, 45, 60), outline=GR, width=4)
            for i in range(6):
                o = -r + (i + 0.5) * 2 * r / 6
                for (x1, y1, x2, y2) in [(cx + o, cy - r - 30 * s, cx + o, cy - r), (cx + o, cy + r, cx + o, cy + r + 30 * s),
                                         (cx - r - 30 * s, cy + o, cx - r, cy + o), (cx + r, cy + o, cx + r + 30 * s, cy + o)]:
                    d.line([(x1, y1), (x2, y2)], fill=GR, width=int(8 * s))
            ctext(d, cx, cy - 40 * s, "반도체", font(F_B, int(56 * s)), Y)
            k = ease(t / 1.2)
            pts = [(w * 0.62, h * 0.80), (w * 0.70, h * 0.66), (w * 0.77, h * 0.70), (w * 0.86, h * 0.36)]
            m = 1 + int(k * 3)
            d.line(pts[:m + 1] if m < 4 else pts, fill=Y, width=int(14 * s), joint="curve")
            if t > 1.1:
                ctext(d, w * 0.78, h * 0.20, "수출 쑥!", font(F_B, int(64 * s)), Y)
        elif key == "ask":
            ctext(d, w / 2, h * 0.20, "다음 기록은 언제?", font(F_B, int(80 * s)), WH)
            for i, o in enumerate(["① 1조 5천억 달러", "② 2조 달러"]):
                k = ease((t - 0.3 - i * 0.3) / 0.3)
                if k > 0:
                    y = h * (0.44 + i * 0.22)
                    d.rounded_rectangle([w * 0.15, y, w * 0.85, y + 120 * s], 30, fill=(40, 55, 95))
                    ctext(d, w / 2, y + 28 * s, o, font(F_B, int(62 * s)), Y)
        return im

    def get(self, vis, t, dur):
        kind, key = vis.split(":")
        if kind == "img":
            return self.photo(key, t, dur)
        if key == "server":
            return self.card(key, t, dur)
        return self.card(key, t, dur)


def wrap_sub(d, txt, f, maxw):
    return txt.split("\n")


def draw_sub(base, txt, t, cx, y, size, color=(255, 255, 255), stroke=9, dark=False):
    """자막 팝(0.12초 1.12→1배)"""
    k = ease(t / 0.12); sc = 1.12 - 0.12 * k
    f = font(F_B, int(size * sc))
    d = ImageDraw.Draw(base)
    lines = txt.split("\n")
    lh = int(size * 1.28 * sc)
    y0 = y - lh * len(lines) / 2
    for i, ln in enumerate(lines):
        col = color if i == 0 or dark else (255, 214, 0)
        if dark:
            ctext(d, cx, y0 + i * lh, ln, f, (20, 20, 20))
        else:
            ctext(d, cx, y0 + i * lh, ln, f, col, stroke, (0, 0, 0))


def make_static(style, title):
    im = Image.new("RGB", (W, H), (0, 0, 0)); d = ImageDraw.Draw(im)
    if style == "gun":
        ctext(d, W / 2, 318, title[0], font(F_B, 92), (255, 255, 255))
        ctext(d, W / 2, 432, title[1], font(F_B, 100), (255, 214, 0))
        ctext(d, W / 2, 1468, SRC, font(F_M, 24), (130, 130, 130))
    else:
        im.paste((236, 236, 240), [0, 0, W, H])
        d.rounded_rectangle([40, 230, W - 40, 1440], 36, fill=(255, 255, 255))
        d.ellipse([80, 270, 160, 350], fill=(255, 196, 0))
        ctext(d, 120, 288, "익", font(F_B, 40), (255, 255, 255))
        d.text((180, 276), "익명의 경제러", font=font(F_B, 36), fill=(30, 30, 30))
        d.text((180, 322), "경제 게시판 · 오늘", font=font(F_M, 28), fill=(140, 140, 140))
        d.text((W - 230, 288), "BEST", font=font(F_B, 32), fill=(230, 60, 60))
        t = title[0] + " " + title[1]
        d.text((80, 385), t, font=font(F_B, 60), fill=(10, 10, 10))
        d.line([(80, 1340), (W - 80, 1340)], fill=(225, 225, 225), width=2)
        d.text((90, 1362), "추천", font=font(F_M, 34), fill=(120, 120, 120))
        d.text((300, 1362), "댓글", font=font(F_M, 34), fill=(120, 120, 120))
        ctext(d, W / 2, 1468, SRC, font(F_M, 24), (130, 130, 130))
    return im


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("work"); ap.add_argument("out")
    ap.add_argument("--style", default="gun"); a = ap.parse_args()
    wd = Path(a.work)
    sc = json.loads((wd / "script.json").read_text(encoding="utf-8"))
    L = json.loads((wd / "lines.json").read_text(encoding="utf-8"))
    total = L[-1]["start"] + L[-1]["dur"] + 0.4
    static = make_static(a.style, sc["title"])
    if a.style == "gun":
        pics = Pics(1080, 760); PY = 570; SUBY, SUBS = 1395, 72
    else:
        pics = Pics(920, 600); PY = 480; SUBY, SUBS = 1225, 58
    vtmp = Path(a.out).with_suffix(".v.mp4")
    p = subprocess.Popen([FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-c:v", "h264_nvenc", "-preset", "p5", "-b:v", "12M", "-pix_fmt", "yuv420p", vtmp],
                         stdin=subprocess.PIPE)
    n = int(total * FPS)
    for fi in range(n):
        t = fi / FPS
        li = max([i for i, l in enumerate(L) if l["start"] <= t] or [0])
        l = L[li]; lt = t - l["start"]
        fr = static.copy()
        pic = pics.get(l["vis"], lt, l["dur"])
        if a.style == "gun":
            fr.paste(pic, (0, PY))
            draw_sub(fr, l["sub"], lt, W / 2, SUBY, SUBS)
        else:
            m = Image.new("L", pic.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, *pic.size], 24, fill=255)
            fr.paste(pic, (80, PY), m)
            draw_sub(fr, l["sub"].replace("\n", " ") if len(l["sub"]) < 22 else l["sub"], lt, W / 2, SUBY, SUBS, dark=True)
        p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()
    # 소리: 목소리 + 음악(-20.5dB 아래). 이득만
    subprocess.run([FF, "-y", "-v", "error", "-i", vtmp, "-i", wd / "voice.wav", "-stream_loop", "-1", "-i", BGM,
                    "-filter_complex",
                    f"[1:a]aresample=48000,apad[v];[2:a]aresample=48000,volume=-21dB,afade=t=out:st={total - 1.2}:d=1.2[m];"
                    f"[v][m]amix=inputs=2:duration=first:normalize=0,atrim=0:{total},alimiter=limit=0.89[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{total}",
                    "-movflags", "+faststart", a.out], check=True)
    print("done", a.out, f"{total:.2f}s")


if __name__ == "__main__":
    main()
