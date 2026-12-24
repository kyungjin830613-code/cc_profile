"""7편 첫 30초 받아쓰기 (faster-whisper small, narration_check.py와 같은 wav 읽기) + 같은 구간 한국어 자막(SRT) 덧붙임"""
import os, re, subprocess, sys, tempfile, wave, json
import numpy as np
from faster_whisper import WhisperModel

B = "D:/riya/한국바라기업로드"
OUT = os.path.join(B, "썸네일교체_1224")
EPS = {
    "BraQn7py3q8": ("us_fa_korea/한국바라기_미국승무원_한국체류_롱폼_v2.mp4", "us_fa_korea/롱폼_한국어자막_v2.srt"),
    "QThdD-puCxQ": ("seoul_winter_au/한국바라기_호주친구들_서울겨울_롱폼_v2.mp4", "seoul_winter_au/롱폼_한국어자막_v2.srt"),
    "X5LTFYuKnHI": ("ev5_de/한국바라기_EV5_독일_롱폼.mp4", "ev5_de/롱폼_자막.srt"),
    "0dj4zfzz4Vg": ("ioniq6_tr/한국바라기_아이오닉6_튀르키예_롱폼_v2.mp4", None),
    "nUsARokpoU4": ("pv5_01/한국바라기_PV5_민욱_롱폼_v2.mp4", None),
    "BGc1rKUz3Iw": ("winter01/한국바라기_겨울음식_민욱_롱폼.mp4", None),
    "virsnNO3Vwc": ("history01/한국바라기_서대문형무소_민욱_롱폼_v2.mp4", None),
}


def srt30(path):
    if not path or not os.path.exists(path):
        return []
    txt = open(path, encoding="utf-8-sig").read()
    out = []
    for blk in re.split(r"\n\s*\n", txt.strip()):
        m = re.search(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->", blk)
        if not m:
            continue
        t = int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3]) + int(m[4]) / 1000
        if t <= 30:
            lines = [l for l in blk.splitlines() if "-->" not in l and not l.strip().isdigit()]
            out.append(f"[{t:05.1f}] " + " ".join(lines).strip())
    return out


model = WhisperModel("small", device="cpu", compute_type="int8")
only = sys.argv[1:]
for vid, (mp4, srt) in EPS.items():
    if only and vid not in only:
        continue
    d = os.path.join(OUT, vid)
    os.makedirs(d, exist_ok=True)
    wav = os.path.join(tempfile.mkdtemp(), "a.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-t", "30", "-i", os.path.join(B, mp4), "-ac", "1", "-ar", "16000", wav], check=True)
    with wave.open(wav) as wf:
        audio = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
    segs, _ = model.transcribe(audio, language="ko", vad_filter=False, beam_size=5)
    lines = [f"[{s.start:05.1f}-{s.end:05.1f}] {s.text.strip()}" for s in segs]
    s30 = srt30(os.path.join(B, srt) if srt else None)
    with open(os.path.join(d, "첫30초.txt"), "w", encoding="utf-8") as f:
        f.write(f"# {vid} 첫 30초 받아쓰기 (faster-whisper small, 파일 {mp4})\n")
        f.write("\n".join(lines) + "\n")
        if s30:
            f.write("\n# 같은 30초 한국어 자막(SRT)\n" + "\n".join(s30) + "\n")
    print("==", vid)
    print("\n".join(lines))
    if s30:
        print("-- srt\n" + "\n".join(s30))
