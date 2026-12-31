"""군림보형 프리셋 렌더 v2 (12-31, 반짝이). 배치·크기·색·영상 칸 규칙은 presets/gunlimbo.json 만 읽는다.
usage: python render_v2.py <preset.json> <work_dir> <src_dir> <out.mp4>
work_dir: script.json, lines.json(tts2.py 결과, chunks 포함), voice.wav, clips.json
vis: "title" | "card:키"(render.py 카드) | "vid:클립|vid:클립" (자막 조각 순서대로 나눠 씀)"""
import json, subprocess, sys, re
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import render as R

sys.stdout.reconfigure(encoding="utf-8")
P = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
WD, SD, OUT = Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
cv, ti, pc, su, op, au, vd = P["canvas"], P["title"], P["picture"], P["subtitle"], P["opening"], P["audio"], P["video"]
W, H, FPS = cv["w"], cv["h"], cv["fps"]
F = lambda n, s: R.font(str(R.FONTD / n), s)


def fit(d, t, name, size, maxw):
    while size > 30 and d.textlength(re.sub(r"[\[\]]", "", t), font=F(name, size)) > maxw:
        size -= 2
    return size


sc = json.loads((WD / "script.json").read_text(encoding="utf-8"))
L = json.loads((WD / "lines.json").read_text(encoding="utf-8"))
CL = json.loads((WD / "clips.json").read_text(encoding="utf-8"))
total = L[-1]["start"] + L[-1]["dur"] + P["ending"]["tail"]

# 자막 조각 + 화면 구간(seg) 만들기
chunks, segs = [], []
for l in L:
    cs = l["chunks"]
    for c in cs:
        chunks.append({**c, "li": l["i"]})
    end = l["start"] + l["dur"]
    if l["vis"] == "title" or l["vis"].startswith("card:"):
        segs.append({"t0": l["start"], "t1": end, "vis": l["vis"], "li": l["i"]})
        continue
    vids = [v.split(":", 1)[1] for v in l["vis"].split("|")]
    n, m = len(vids), len(cs)
    groups = {}
    for k in range(m):
        groups.setdefault(min(n - 1, k * n // m), []).append(k)
    for gi, ks in sorted(groups.items()):
        a = l["start"] if ks[0] == 0 else cs[ks[0]]["t0"]
        b = end if ks[-1] == m - 1 else cs[ks[-1] + 1]["t0"]
        segs.append({"t0": a, "t1": b, "vis": "vid:" + vids[gi], "li": l["i"]})
min_chunk = min(c["t1"] - c["t0"] for c in chunks)
if min_chunk < su["min_chunk"]:
    print(f"!! 자막 조각 {min_chunk:.2f}초 < {su['min_chunk']}초 — 대본 조각을 고칠 것")

# 고정 바탕
static = Image.new("RGB", (W, H), tuple(cv["bg"])); d = ImageDraw.Draw(static)
for k, txt in (("line1", sc["title"][0]), ("line2", sc["title"][1])):
    R.ctext(d, W / 2, ti[k]["y"], txt, F(ti["font"], fit(d, txt, ti["font"], ti[k]["size"], ti["max_w"])), tuple(ti[k]["color"]))
cpics = R.Pics(pc["w"], int(pc["h"] * 0.70))
sl = P["source_line"]; fnum = P.get("source_numbers", "")


class Clip:
    """ffmpeg로 구간만 읽어 칸 크기(살짝 크게)로 프레임 공급, 모자라면 마지막 프레임 유지"""
    def __init__(self, key, dur):
        c = CL[key]; z = vd["zoom_to"]
        self.bw, self.bh = int(pc["w"] * z) // 2 * 2, int(pc["h"] * z) // 2 * 2
        t = min(dur + 0.2, c.get("max", 99))
        vf = (f"scale={self.bw}:{self.bh}:force_original_aspect_ratio=increase,"
              f"crop={self.bw}:{self.bh}:(iw-{self.bw})*{c.get('ax', 0.5)}:(ih-{self.bh})/2,fps={FPS}")
        self.p = subprocess.Popen([R.FF, "-v", "error", "-ss", f'{c["ss"]:.2f}', "-t", f"{t:.2f}", "-i", SD / c["src"],
                                   "-vf", vf, "-an", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
        self.last = None; self.credit = c["credit"]; self.dur = dur

    def frame(self, t):
        b = self.p.stdout.read(self.bw * self.bh * 3)
        if len(b) == self.bw * self.bh * 3:
            self.last = Image.frombytes("RGB", (self.bw, self.bh), b)
        im = self.last if self.last is not None else Image.new("RGB", (self.bw, self.bh))
        z = vd["zoom_to"] - (vd["zoom_to"] - 1.0) * min(1, t / max(self.dur, 0.1))  # 살짝 당겨 나오는 움직임
        cw, ch = int(self.bw / z * 1.0 * pc["w"] / self.bw * vd["zoom_to"]), int(self.bh / z * pc["h"] / self.bh * vd["zoom_to"])
        cw, ch = min(cw, self.bw), min(ch, self.bh)
        x, y = (self.bw - cw) // 2, (self.bh - ch) // 2
        return im.crop((x, y, x + cw, y + ch)).resize((pc["w"], pc["h"]), Image.BILINEAR)

    def close(self):
        try:
            self.p.stdout.close(); self.p.kill()
        except Exception:
            pass


def draw_sub(fr, txt, t):
    d = ImageDraw.Draw(fr)
    base = fit(d, txt, su["font"], su["size"], W - 2 * su["side_margin"])
    k = R.ease(t / 0.10); size = int(base * (1.10 - 0.10 * k))
    f = F(su["font"], size)
    segs_ = re.split(r"(\[[^\]]+\])", txt)
    plain = "".join(s.strip("[]") for s in segs_)
    w = d.textlength(plain, font=f); x = W / 2 - w / 2; y = su["y_center"] - size * 0.62
    px, py = su["box_pad"]
    d.rectangle([x - px, y - py, x + w + px, y + size * 1.12 + py], fill=tuple(su["box"]))
    for s in segs_:
        if s:
            hl = s.startswith("["); s2 = s.strip("[]")
            d.text((x, y), s2, font=f, fill=tuple(su["hl_color"] if hl else su["color"])); x += d.textlength(s2, font=f)


vtmp = Path(OUT).with_suffix(".v.mp4")
pr = subprocess.Popen([R.FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                       "-i", "-", "-c:v", "h264_nvenc", "-preset", "p5", "-b:v", "14M", "-pix_fmt", "yuv420p", vtmp],
                      stdin=subprocess.PIPE)
cur, clip = None, None
fsrc = R.font(R.F_M, sl["size"])
for fi in range(int(total * FPS)):
    t = fi / FPS
    si = max([i for i, s in enumerate(segs) if s["t0"] <= t + 1e-6] or [0]); s = segs[si]
    ci = max([i for i, c in enumerate(chunks) if c["t0"] <= t + 1e-6] or [0]); c = chunks[ci]
    fr = static.copy(); dd = ImageDraw.Draw(fr); credit = fnum
    if si != cur:
        if clip:
            clip.close()
        clip = Clip(s["vis"][4:], s["t1"] - s["t0"]) if s["vis"].startswith("vid:") else None
        cur = si
    lt = t - s["t0"]
    if s["vis"] == "title":
        f = R.font(R.F_M, op["card_size"])
        txt = sc["title"][0] + " " + sc["title"][1]; w = dd.textlength(txt, font=f); cy = pc["y"] + pc["h"] / 2
        dd.rectangle([W / 2 - w / 2 - 16, cy - 30, W / 2 + w / 2 + 16, cy + 30], fill=(255, 255, 255))
        dd.text((W / 2 - w / 2, cy - 20), txt, font=f, fill=(0, 0, 0))
        credit = ""
    else:
        if clip:
            pic = clip.frame(lt); credit = clip.credit + " · " + fnum
        else:
            ln = L[s["li"]]
            top = cpics.card(s["vis"].split(":")[1], t - ln["start"], ln["dur"])
            pic = Image.new("RGB", (pc["w"], pc["h"]), (14, 22, 44)); pic.paste(top, (0, 0))
        fr.paste(pic, (pc["x"], pc["y"]))
        draw_sub(fr, c["txt"], t - c["t0"])
    if credit:
        R.ctext(dd, W / 2, sl["y"], credit.strip(" ·"), fsrc, tuple(sl["color"]))
    pr.stdin.write(fr.tobytes())
if clip:
    clip.close()
pr.stdin.close(); pr.wait()
subprocess.run([R.FF, "-y", "-v", "error", "-i", vtmp, "-i", WD / "voice.wav", "-stream_loop", "-1", "-i", au["bgm"],
                "-filter_complex",
                f"[1:a]aresample=48000,apad[v];[2:a]aresample=48000,volume={au['bgm_db']}dB,afade=t=out:st={total - 1.0}:d=1.0[m];"
                f"[v][m]amix=inputs=2:duration=first:normalize=0,atrim=0:{total},alimiter=limit=0.89[a]",
                "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{total}",
                "-movflags", "+faststart", OUT], check=True)


def _lufs(p):
    t = subprocess.run([R.FF, "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", t)[-1])


for _ in range(2):  # 목표 음량: 이득 + 리미터. loudnorm 안 씀
    g = au["target_lufs"] - _lufs(OUT)
    if abs(g) < 0.3:
        break
    tmp = OUT + ".g.mp4"
    subprocess.run([R.FF, "-y", "-v", "error", "-i", OUT, "-c:v", "copy", "-af", f"volume={g:.2f}dB,alimiter=limit=0.82:level=false",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp], check=True)
    Path(tmp).replace(OUT)
cuts = len(segs)
nvid = sum(1 for s in segs if s["vis"].startswith("vid:")); ncard = len({s["vis"] for s in segs if s["vis"].startswith("card:")})
print("lufs", _lufs(OUT))
print(f"done {OUT} {total:.2f}s | 자막 조각 {len(chunks)}개 최소 {min_chunk:.2f}s | 화면 컷 {cuts}개 평균 {total / cuts:.2f}s "
      f"| 영상 구간 {nvid} (클립 {len({s['vis'] for s in segs if s['vis'].startswith('vid:')})}종) | 카드 {ncard}장")
