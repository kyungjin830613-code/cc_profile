"""완성본 후처리 + 자동 검사(12-30, 리야). loudnorm 은 쓰지 않는다(메모리: 완성본 loudnorm 금지) → 측정 후 volume 이득만.
usage: python post_qc.py <mp4> --lufs -16 --dur 25 40 [--cap 캡처폴더 --cap-times 1,15,30] [--srcs a.mp4,b.mp4]
검사: 해상도 1080x1920 / 길이 / 통합 음량 / 오디오·비디오 길이 차이 / 중간 무음(끊김) / 원본 높이 720+ /
첫 3초 프레임 + 안전 영역(위 15%·아래 25%·오른쪽 15%) 가이드 그림. 결과는 <mp4>.qc.json
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
FF = shutil.which("ffmpeg") or "ffmpeg"
FP = shutil.which("ffprobe") or "ffprobe"


def run(c):
    return subprocess.run([str(x) for x in c], capture_output=True, text=True, encoding="utf-8", errors="replace")


def lufs(p):
    t = run([FF, "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", t)
    pk = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", t)
    return float(i[-1]), (float(pk[-1]) if pk else None)


def streams(p):
    j = json.loads(run([FP, "-v", "error", "-show_entries", "stream=codec_type,width,height,duration:format=duration",
                        "-of", "json", p]).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), {})
    return v.get("width"), v.get("height"), float(v.get("duration") or j["format"]["duration"]), \
        float(a.get("duration") or 0), float(j["format"]["duration"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mp4")
    ap.add_argument("--lufs", type=float, default=-16)
    ap.add_argument("--dur", type=float, nargs=2, default=[25, 40])
    ap.add_argument("--cap")
    ap.add_argument("--cap-times", default="")
    ap.add_argument("--srcs", default="")
    a = ap.parse_args()
    p = Path(a.mp4)
    rep, bad = {}, []
    i0, pk0 = lufs(p)
    gain = round(a.lufs - i0, 2)
    if abs(gain) > 0.4:
        tmp = p.with_name(p.stem + "_g.mp4")
        r = run([FF, "-y", "-v", "error", "-i", p, "-c:v", "copy", "-af", f"volume={gain}dB", "-c:a", "aac", "-b:a",
                 "192k", tmp])
        if r.returncode == 0:
            os.replace(tmp, p)
    i1, pk1 = lufs(p)
    w, h, vd, ad, fd = streams(p)
    rep.update(size=f"{w}x{h}", dur=round(fd, 2), lufs_before=i0, lufs=i1, peak=pk1, gain_db=gain,
               av_gap=round(abs(vd - ad), 3))
    if (w, h) != (1080, 1920):
        bad.append(f"해상도 {w}x{h}")
    if not a.dur[0] <= fd <= a.dur[1]:
        bad.append(f"길이 {fd:.1f}")
    if abs(i1 - a.lufs) > 1.0:
        bad.append(f"음량 {i1}")
    if pk1 is not None and pk1 > -0.5:
        bad.append(f"최고점 {pk1} dBFS")
    if abs(vd - ad) > 0.15:
        bad.append(f"오디오·비디오 길이 차 {vd - ad:.2f}초")
    sd = run([FF, "-hide_banner", "-i", p, "-af", "silencedetect=n=-45dB:d=0.4", "-f", "null", "-"]).stderr
    gaps = [(float(s), float(d)) for s, d in re.findall(r"silence_end: ([\d.]+) \| silence_duration: ([\d.]+)", sd)]
    mid = [g for g in gaps if 0.5 < g[0] - g[1] and g[0] < fd - 0.3]
    rep["silences"] = mid
    if mid:
        bad.append(f"중간 무음 {len(mid)}곳(끊김 의심)")
    hs = {}
    for s in [x for x in a.srcs.split(",") if x]:
        sw, sh_, *_ = streams(s)
        hs[Path(s).name] = min(sw, sh_)
        if min(sw, sh_) < 720:
            bad.append(f"원본 화질 {Path(s).name} {sw}x{sh_}")
    rep["src_short_side"] = hs
    # 첫 3초 + 안전영역 가이드
    g = p.with_name(p.stem + "_safe.jpg")
    vf = ("select='eq(n\\,15)+eq(n\\,75)',scale=540:960,"
          "drawbox=x=0:y=0:w=iw:h=ih*0.15:color=red@0.35:t=fill,drawbox=x=0:y=ih*0.75:w=iw:h=ih*0.25:color=red@0.35:t=fill,"
          "drawbox=x=iw*0.85:y=0:w=iw*0.15:h=ih:color=red@0.35:t=fill,tile=2x1")
    run([FF, "-y", "-v", "error", "-i", p, "-vf", vf, "-frames:v", "1", "-q:v", "3", g])
    rep["safe_sheet"] = str(g)
    if a.cap:
        cd = Path(a.cap)
        cd.mkdir(parents=True, exist_ok=True)
        for k, t in enumerate([float(x) for x in a.cap_times.split(",") if x], 1):
            run([FF, "-y", "-v", "error", "-ss", f"{t}", "-i", p, "-frames:v", "1", "-q:v", "2",
                 cd / f"{p.stem}_{k}_{t:.0f}s.jpg"])
    rep["pass"] = not bad
    rep["bad"] = bad
    p.with_suffix(".qc.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(rep, ensure_ascii=False))


if __name__ == "__main__":
    main()
