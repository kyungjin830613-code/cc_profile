"""원본 접촉지(12-30, 리야): 폴더 안 mp4마다 1초(짧으면 0.5초) 간격 프레임을 한 장에 모아 장면 고르기용으로 쓴다.
usage: python contact.py <media폴더> [간격초]
결과: <media폴더>/_sheet_<id>.jpg (칸마다 시각 표시)
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

FF = shutil.which("ffmpeg") or "ffmpeg"
FP = shutil.which("ffprobe") or "ffprobe"


def dur(p):
    r = subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "json", str(p)],
                       capture_output=True, text=True)
    return float(json.loads(r.stdout)["format"]["duration"])


def sheet(p, step=None):
    d = dur(p)
    step = step or (0.5 if d <= 20 else 1.0 if d <= 60 else 2.0)
    n = min(int(d / step) + 1, 48)
    step = d / n if n == 48 else step
    cols = 6
    rows = (n + cols - 1) // cols
    out = p.with_name(f"_sheet_{p.stem}.jpg")
    vf = (f"fps=1/{step},scale=320:-2,drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{{pts\\:hms}}':"
          f"x=4:y=4:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6,tile={cols}x{rows}")
    subprocess.run([FF, "-y", "-v", "error", "-i", str(p), "-vf", vf, "-frames:v", "1", "-q:v", "4", str(out)])
    return out, d, step


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    st = float(sys.argv[2]) if len(sys.argv) > 2 else None
    for p in sorted(folder.glob("*.mp4")):
        o, d, s = sheet(p, st)
        print(f"{p.stem}\t{d:.1f}s\tstep {s:.2f}\t{o}")
