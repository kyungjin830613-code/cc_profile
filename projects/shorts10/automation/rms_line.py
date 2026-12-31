"""0.5초마다 소리 크기(dB) 한 줄(12-31, 리야). usage: python rms_line.py a.mp4 b.mp4"""
import subprocess
import sys
import numpy as np

for f in sys.argv[1:]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
                         capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    n = 4000
    db = [20 * np.log10(np.sqrt(np.mean(a[i:i + n] ** 2)) + 1e-6) for i in range(0, len(a) - n + 1, n)]
    print(f.split("/")[-1], " ".join(f"{d:.0f}" for d in db))
