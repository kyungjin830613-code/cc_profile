"""브라우저 녹화 webm → mp4(CFR 30, 원래 크기) + 접촉지(12-31, 리야). yt-dlp 봇 차단 때 대체 경로.
usage: python rec_fix.py 출력폴더 입력.webm [입력2.webm ...]
"""
import subprocess
import sys
from pathlib import Path

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for f in sys.argv[2:]:
    f = Path(f)
    vid = f.stem.replace("rank04_", "")
    mp4 = out / f"{vid}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(f), "-vf", "fps=30", "-c:v", "libx264", "-crf", "16",
                    "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", str(mp4)],
                   check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(mp4), "-vf", "fps=2,scale=150:-1,tile=10x2", "-frames:v",
                    "1", str(out / f"_sheet_{vid}.jpg")], check=True)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height:format=duration", "-of",
                        "csv=p=0", str(mp4)], capture_output=True, text=True)
    print(vid, r.stdout.split())
