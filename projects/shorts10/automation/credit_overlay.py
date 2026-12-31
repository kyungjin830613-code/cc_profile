"""구간별 출처 글씨(원 채널) 얹기 + 음량 이득 맞추기(12-31, 리야). loudnorm 안 씀.
usage: python credit_overlay.py in.mp4 out.mp4 credits.json --gain 1.0
credits.json = [{"t0":0,"t1":5.2,"text":"영상: 채널명"}, ...]  글씨는 y=1385(아래 25% 위), 왼쪽 44px.
"""
import json
import subprocess
import sys
from pathlib import Path

src, dst, cj = sys.argv[1:4]
gain = float(sys.argv[sys.argv.index("--gain") + 1]) if "--gain" in sys.argv else 0.0
font = "C\\:/Users/kyung/.claude/skills/shopping-shorts/assets/fonts/JalnanGothicTTF.ttf"
tmp = Path(dst).with_suffix(".credits")
tmp.mkdir(exist_ok=True)
fl = []
for i, c in enumerate(json.loads(Path(cj).read_text(encoding="utf-8"))):
    tf = tmp / f"c{i}.txt"
    tf.write_text(c["text"], encoding="utf-8")
    tfp = str(tf).replace("\\", "/").replace(":", "\\:")
    fl.append(f"drawtext=fontfile='{font}':textfile='{tfp}':x=44:y=1385:fontsize=26:fontcolor=white@0.85:"
              f"borderw=3:bordercolor=black@0.8:enable='between(t,{c['t0']},{c['t1']})'")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", ",".join(fl), "-af", f"volume={gain}dB",
                "-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "19", "-b:v", "0", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", dst], check=True)
print("ok", dst)
