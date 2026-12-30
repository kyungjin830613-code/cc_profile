#!/usr/bin/env python3
"""무료 음성 복제 TTS (Qwen3-TTS, Apache-2.0) — 대본 텍스트 → 복제 목소리 wav (12-30, 반짝이)

사용:
  py tts_clone.py 대본.txt --ref 참조.wav --out 결과.wav
  [--ref-text "참조 녹음에서 실제로 말한 글"]  (없으면 Whisper로 받아 적음)
  [--model 1.7B|0.6B] [--tries 3] [--lufs -16] [--sent-pause 0.42] [--para-pause 0.75]

대본.txt: 빈 줄로 문단을 나눈다. 장면 표시·괄호 없이 읽을 글만.
규칙(projects/longform/NARRATION_QC.md 6장):
  - 문단을 3~6문장(최대 약 160자) 덩어리로 나눠 만든다. 덩어리마다 --tries번 만들어
    Whisper로 다시 받아 적고 대본과 글자 차이(CER)가 가장 작은 것을 고른다.
  - 자르기: 마지막 소리(-55dB 위) 뒤 0.10초에서 끊고, 앞은 첫 소리 0.05초 앞부터. 30ms 페이드.
  - 잇기: 덩어리 사이 0.42초, 문단 사이 0.75초 무음.
  - 음량: 덩어리마다 같은 LUFS로 맞춘 뒤 전체 -16 LUFS (파이썬 계산, ffmpeg loudnorm·atempo 안 씀).
  - 참조 녹음·생성 음성은 공개 저장소에 올리지 않는다.
필요: qwen-tts, torch(RTX 50xx는 cu128), faster-whisper, soundfile, pyloudnorm
모델 캐시: 환경변수 HF_HOME (기본 D:/riya/무료TTS/hf)
"""
import argparse, difflib, json, os, re, sys, time
from pathlib import Path

os.environ.setdefault("HF_HOME", r"D:/riya/무료TTS/hf")
for p in (r"D:/riya/무료TTS/pylib",):
    if os.path.isdir(p) and p not in sys.path:
        sys.path.append(p)

import numpy as np
import soundfile as sf

REPOS = {"1.7B": "Qwen/Qwen3-TTS-12Hz-1.7B-Base", "0.6B": "Qwen/Qwen3-TTS-12Hz-0.6B-Base"}


def log(*a):
    print(*a, flush=True)


def nospace(s):
    return re.sub(r"[^0-9A-Za-z가-힣]", "", s)


def cer(a, b):
    a, b = nospace(a), nospace(b)
    if not a:
        return 0.0
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return 1 - sum(m.size for m in sm.get_matching_blocks()) / max(len(a), len(b))


def split_sentences(par):
    s = re.split(r"(?<=[.!?…])\s+", par.strip())
    return [x.strip() for x in s if x.strip()]


def chunks_of(par, max_sent=4, max_chars=160):
    out, cur = [], []
    for s in split_sentences(par):
        if cur and (len(cur) >= max_sent or len(" ".join(cur + [s])) > max_chars):
            out.append(" ".join(cur))
            cur = []
        cur.append(s)
    if cur:
        out.append(" ".join(cur))
    return out


def trim(a, sr, thr_db=-55.0, head=0.05, tail=0.10, fade=0.03):
    win = int(0.01 * sr)
    n = len(a) // win
    if n == 0:
        return a
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
    loud = np.where(20 * np.log10(rms) > thr_db)[0]
    if len(loud) == 0:
        return a
    s = max(0, loud[0] * win - int(head * sr))
    e = min(len(a), (loud[-1] + 1) * win + int(tail * sr))
    b = a[s:e].copy()
    f = min(int(fade * sr), len(b) // 2)
    if f > 0:
        b[:f] *= np.linspace(0, 1, f)
        b[-f:] *= np.linspace(1, 0, f)
    return b


def compress_pauses(a, sr, thr_db=-50.0, max_len=0.5, keep=0.42):
    """덩어리 안 완전 무음(thr_db 아래)이 max_len초보다 길면 keep초로 줄인다(앞뒤 반씩 남기고 20ms 크로스페이드)."""
    win = int(0.01 * sr)
    n = len(a) // win
    if n == 0:
        return a
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
    quiet = 20 * np.log10(rms) < thr_db
    runs, s = [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and s is None:
            s = i
        elif not q and s is not None:
            if s > 0 and i < n and (i - s) * 0.01 > max_len:  # 처음·끝 무음은 trim이 처리
                runs.append((s * win, i * win))
            s = None
    if not runs:
        return a
    half, xf = int(keep * sr / 2), int(0.02 * sr)
    out, pos = [], 0
    for rs, re_ in runs:
        out.append(a[pos: rs + half])
        tail = a[re_ - half: re_].copy()
        tail[:xf] *= np.linspace(0, 1, xf)
        out[-1] = out[-1].copy()
        out[-1][-xf:] *= np.linspace(1, 0, xf)
        out.append(tail)
        pos = re_
    out.append(a[pos:])
    return np.concatenate(out)


def limit(y, sr, ceil=0.89, look=0.005, release=0.05):
    """간단한 앞보기 리미터: 최고점이 ceil을 넘는 곳만 부드럽게 줄인다."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = np.minimum(1.0, ceil / np.maximum(np.abs(y), 1e-9))
    w = max(1, int(look * sr))
    g = minimum_filter1d(g, size=2 * w + 1)
    g = uniform_filter1d(g, size=w)
    g = np.minimum(g, minimum_filter1d(g, size=int(release * sr)))
    out = y * g
    return np.clip(out, -ceil, ceil)


def longest_inner_pause(a, sr, thr_db=-50.0):
    win = int(0.01 * sr)
    n = len(a) // win
    if n == 0:
        return 0.0
    rms = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
    quiet = 20 * np.log10(rms) < thr_db
    best = cur = 0
    for q in quiet:
        cur = cur + 1 if q else 0
        best = max(best, cur)
    return best * 0.01


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--ref", required=True)
    ap.add_argument("--ref-text", default=None)
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", default="1.7B", choices=list(REPOS))
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--lufs", type=float, default=-16.0)
    ap.add_argument("--sent-pause", type=float, default=0.42)
    ap.add_argument("--para-pause", type=float, default=0.75)
    ap.add_argument("--max-sent", type=int, default=4)
    ap.add_argument("--whisper", default="large-v3-turbo")
    args = ap.parse_args()

    import torch
    import pyloudnorm as pyln
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel

    dev = "cuda" if torch.cuda.is_available() else "cpu"
    import glob
    local = glob.glob(os.path.expanduser(f"~/.cache/huggingface/hub/models--*faster-whisper-{args.whisper}/snapshots/*/"))
    wm = WhisperModel(local[0] if local else args.whisper, device=dev, compute_type="float16" if dev == "cuda" else "int8")

    def stt(x, sr):
        if sr != 16000:
            import librosa
            x = librosa.resample(x, orig_sr=sr, target_sr=16000)
        segs, _ = wm.transcribe(x.astype(np.float32), language="ko", beam_size=5)
        return " ".join(s.text.strip() for s in segs)

    ref_a, ref_sr = sf.read(args.ref, dtype="float32")
    if ref_a.ndim > 1:
        ref_a = ref_a.mean(1)
    ref_text = args.ref_text or stt(ref_a, ref_sr)
    log(f"참조 {len(ref_a)/ref_sr:.1f}초 | 참조 글: {ref_text[:80]}")

    repo = REPOS[args.model]
    try:
        src = snapshot_download(repo, local_files_only=True)
    except Exception:
        log(f"모델 내려받는 중: {repo} (HF_HOME={os.environ['HF_HOME']})")
        src = snapshot_download(repo)
    m = Qwen3TTSModel.from_pretrained(src, device_map=dev, dtype=torch.bfloat16 if dev == "cuda" else torch.float32)
    prompt = m.create_voice_clone_prompt(ref_audio=(ref_a, ref_sr), ref_text=ref_text)

    text = Path(args.script).read_text(encoding="utf-8-sig")
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    plan = [(pi, c) for pi, p in enumerate(paras) for c in chunks_of(" ".join(p.split()), args.max_sent)]
    log(f"문단 {len(paras)}개, 덩어리 {len(plan)}개")

    meter, pieces, report, sr = None, [], [], None
    t_all = time.time()
    for k, (pi, chunk) in enumerate(plan):
        best = None
        for t in range(args.tries):
            torch.manual_seed(1000 * k + t)
            wavs, sr = m.generate_voice_clone(text=chunk, language="Korean", voice_clone_prompt=prompt)
            a = compress_pauses(trim(np.asarray(wavs[0], dtype=np.float32), sr), sr, keep=args.sent_pause)
            heard = stt(a, sr)
            c = cer(chunk, heard)
            gap = longest_inner_pause(a, sr)
            score = c + (0.1 if gap > 0.6 else 0)  # 문장 안 0.6초 넘는 쉼은 감점
            if best is None or score < best[0]:
                best = (score, a, heard, c, gap)
            if c <= 0.03 and gap <= 0.6:
                break
        _, a, heard, c, gap = best
        meter = meter or pyln.Meter(sr)
        try:
            a = pyln.normalize.loudness(a, meter.integrated_loudness(a), args.lufs)
        except Exception:
            pass
        report.append({"i": k, "para": pi, "text": chunk, "heard": heard, "cer": round(c, 3),
                       "longest_pause": round(gap, 2), "dur": round(len(a) / sr, 2)})
        log(f"[{k+1}/{len(plan)}] CER {c:.1%} 쉼최대 {gap:.2f}s | {chunk[:30]}")
        if pieces:
            pause = args.para_pause if pi != plan[k - 1][0] else args.sent_pause
            pieces.append(np.zeros(int(pause * sr), np.float32))
        pieces.append(a)

    y = np.concatenate(pieces)
    y = pyln.normalize.loudness(y, meter.integrated_loudness(y), args.lufs)
    y = limit(y, sr, ceil=0.89)  # 약 -1dBFS. 소리 전체를 낮추지 않고 튀는 곳만 누른다
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out), y, sr, subtype="PCM_16")
    took = time.time() - t_all
    dur = len(y) / sr
    final_lufs = meter.integrated_loudness(y)
    summary = {"out": str(out), "model": args.model, "dur_s": round(dur, 1), "took_s": round(took, 1),
               "sec_per_audio_min": round(took / dur * 60, 1), "lufs": round(final_lufs, 1),
               "mean_cer": round(float(np.mean([r["cer"] for r in report])), 3),
               "bad_chunks": [r["i"] for r in report if r["cer"] > 0.15 or r["longest_pause"] > 0.6],
               "chunks": report}
    out.with_suffix(".json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")
    log(f"완료 {out} | {dur:.1f}초 음성, {took:.0f}초 걸림(1분당 {summary['sec_per_audio_min']}초) | "
        f"{final_lufs:.1f} LUFS | 평균 CER {summary['mean_cer']:.1%} | 다시 볼 덩어리 {summary['bad_chunks']}")


if __name__ == "__main__":
    main()
