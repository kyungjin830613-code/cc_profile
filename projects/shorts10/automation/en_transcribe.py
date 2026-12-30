"""영어 받아쓰기(12-30, 리야): 유튜브 자막이 429로 막힐 때. faster-whisper CPU small, 구간(문장)+시각 → <mp4>.en.json / .en.txt
usage: (스킬 venv python) en_transcribe.py <mp4> [최대초]"""
import json, os, subprocess, sys, shutil
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel
p = Path(sys.argv[1]); mx = float(sys.argv[2]) if len(sys.argv) > 2 else 99999
raw = subprocess.run([shutil.which("ffmpeg") or "ffmpeg", "-v", "error", "-t", str(mx), "-i", str(p), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
m = WhisperModel(os.environ.get("WM", "small"), device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 8)
L = os.environ.get("WL", "en")  # 12-31: WL=ko 한국어
segs, _ = m.transcribe(a, language=L, vad_filter=True, beam_size=1)
out = [{"s": round(s.start, 2), "e": round(s.end, 2), "t": s.text.strip()} for s in segs]
p.with_suffix(f".{L}.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
p.with_suffix(f".{L}.txt").write_text("\n".join(f"{x['s']:7.1f}-{x['e']:7.1f} {x['t']}" for x in out), encoding="utf-8")
print(len(out), "segments")
