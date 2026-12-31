"""v2 TTS (12-31): 문장별 edge-tts + 단어 시각(WordBoundary)으로 자막 조각 시작을 정확히 잡음.
usage: python tts2.py <work_dir> [voice] [rate]
script.json 의 say 안 '|' = 자막 조각 경계(sub 의 줄바꿈 수와 같아야 함). 결과: lines.json(chunks 포함), voice.wav"""
import asyncio, json, subprocess, sys, shutil
from pathlib import Path
import edge_tts

sys.stdout.reconfigure(encoding="utf-8")
W = Path(sys.argv[1]); VOICE = sys.argv[2] if len(sys.argv) > 2 else "ko-KR-InJoonNeural"
RATE = sys.argv[3] if len(sys.argv) > 3 else "+38%"
FF = shutil.which("ffmpeg"); FP = shutil.which("ffprobe")
LEAD, TAILPAD = 0.12, 0.18
lines = json.loads((W / "script.json").read_text(encoding="utf-8"))["lines"]


def dur(p):
    return float(subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                                capture_output=True, text=True).stdout)


async def one(i, t):
    raw = t["say"]; text = raw.replace("|", "")
    marks = []; k = 0
    for ch in raw:
        if ch == "|":
            marks.append(k)
        else:
            k += 1
    mp3 = W / f"l{i:02d}.mp3"; words = []
    for _ in range(3):
        try:
            words = []
            with open(mp3, "wb") as f:
                async for c in edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary").stream():
                    if c["type"] == "audio":
                        f.write(c["data"])
                    elif c["type"] == "WordBoundary":
                        words.append((c["offset"] / 1e7, c["duration"] / 1e7, c["text"]))
            break
        except Exception as e:
            print("retry", i, e); await asyncio.sleep(2)
    # 단어 → 글자 위치
    pos = []; cur = 0
    for (o, d, w) in words:
        j = text.find(w, cur)
        if j < 0:
            j = cur
        pos.append((j, o, d)); cur = j + len(w)
    first = words[0][0] if words else 0.0
    cut = max(0.0, first - 0.03)
    wav = W / f"l{i:02d}.wav"
    subprocess.run([FF, "-y", "-v", "error", "-ss", f"{cut:.3f}", "-i", mp3, "-af",
                    "areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,"
                    f"adelay={int(LEAD * 1000)},apad=pad_dur={TAILPAD}", "-ar", "48000", "-ac", "1", wav], check=True)
    D = dur(wav)
    starts = [0.0]
    for m in marks:
        o = next((o for (j, o, d) in pos if j >= m), None)
        starts.append(round(o - cut + LEAD - 0.04, 3) if o is not None else D / 2)
    last_end = (words[-1][0] + words[-1][1] - cut + LEAD) if words else D
    return D, starts, last_end


async def main():
    res = await asyncio.gather(*[one(i, t) for i, t in enumerate(lines)])
    t0 = 0.0; out = []
    for i, (t, (d, starts, le)) in enumerate(zip(lines, res)):
        parts = [p for p in t["sub"].split("\n") if p.strip()]
        if len(parts) != len(starts):
            print("!! 조각 수 불일치", i, len(parts), len(starts))
        ch = []
        for k, p in enumerate(parts):
            a = starts[k] if k < len(starts) else d * k / len(parts)
            b = starts[k + 1] if k + 1 < len(starts) else d
            ch.append({"txt": p, "t0": round(t0 + a, 3), "t1": round(t0 + b, 3)})
        out.append({**t, "say": t["say"].replace("|", ""), "i": i, "start": round(t0, 3), "dur": round(d, 3),
                    "speech_end": round(t0 + le, 3), "chunks": ch})
        t0 += d
    (W / "lines.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    lst = W / "concat.txt"
    lst.write_text("".join(f"file 'l{i:02d}.wav'\n" for i in range(len(lines))), encoding="utf-8")
    subprocess.run([FF, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", W / "voice.wav"],
                   check=True)
    chars = sum(len(t["say"].replace(" ", "").replace("|", "")) for t in lines)
    print(f"total {t0:.2f}s  chars {chars}  {chars / t0 * 60:.0f} 자/분  rate {RATE}")
    for o in out:
        n = len(o["say"].replace(" ", ""))
        cs = " / ".join(f'{c["t1"] - c["t0"]:.2f}' for c in o["chunks"])
        print(f'{o["i"]:2d} {o["start"]:6.2f} {o["dur"]:5.2f} {n / o["dur"]:.1f}자/초 [{cs}] {o["say"]}')


asyncio.run(main())
