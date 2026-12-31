"""목소리 후보 비교: 길이→자/분, 중앙 F0, 받아쓰기 CER(CPU whisper). 본보기 1-_QZEf_H2g 앞 12초도 같이.
usage: py -3.12 voice_eval.py <정답.txt> <a.mp3> <b.mp3> ..."""
import os, sys, subprocess, numpy as np, difflib
os.environ.setdefault("HF_HOME", r"D:/riya/무료TTS/hf"); os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
sys.stdout.reconfigure(encoding="utf-8")
from faster_whisper import WhisperModel

ref = open(sys.argv[1], encoding="utf-8").read().strip()
norm = lambda s: "".join(c for c in s if c.isalnum())
m = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=8)


def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True)
    return np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768


def f0(x):
    out = []
    for i in range(0, len(x) - 1024, 800):
        fr = x[i:i + 1024]
        if np.abs(fr).mean() < 0.015: continue
        fr = fr - fr.mean(); ac = np.correlate(fr, fr, "full")[1023:]
        k = 40 + np.argmax(ac[40:228])
        if ac[k] > 0.4 * ac[0]: out.append(16000 / k)
    return np.median(out) if out else 0


for p in sys.argv[2:]:
    x = load(p)
    nz = np.where(np.abs(x) > 0.01)[0]; dur = (nz[-1] - nz[0]) / 16000
    segs, _ = m.transcribe(x, language="ko"); hyp = "".join(s.text for s in segs)
    cer = 1 - difflib.SequenceMatcher(None, norm(ref), norm(hyp)).ratio()
    n = len(ref.replace(" ", ""))
    print(f"{os.path.basename(p)}\t말 {dur:.2f}s\t{n / dur * 60:.0f}자/분\tF0 {f0(x):.0f}Hz\tCER {cer * 100:.1f}%\t{hyp[:60]}")
