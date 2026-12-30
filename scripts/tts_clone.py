#!/usr/bin/env python3
"""무료 음성 복제 TTS (Qwen3-TTS, Apache-2.0) — 대본 → 복제 목소리 wav + 자막 srt + 문단 wav (12-30 v2, 반짝이)

사용:
  py tts_clone.py 대본.txt --ref 참조.wav --ref-text-file 참조_정답.txt --out 결과.wav
     [--srt 결과.srt] [--chunks-dir 문단폴더] [--batch 4] [--tries 3] [--pass-cer 0.03]
     [--attn sdpa|eager] [--model 1.7B|0.6B] [--lufs -16] [--sent-pause 0.42] [--para-pause 0.75]
한 명령 실행: D:\\riya\\무료TTS\\롱폼_TTS.bat 대본.txt 출력폴더

대본.txt: 빈 줄로 문단을 나눈다. 장면 표시·괄호 없이 읽을 글만(숫자는 읽는 대로 한글).

v2에서 빨라진 점 (projects/research/tts/LOCAL_TTS_FAST_1230.md):
  - 덩어리 여러 개를 한 번에 생성(--batch). 참조 음성 프롬프트는 한 번만 만든다.
  - 1차: 모든 덩어리를 한 번씩 만든다 → Whisper(large-v3-turbo, int8_float16)를 그 뒤에 한 번 올려 전부 받아 적는다.
    글자 차이(CER) --pass-cer 이하이고 문장 안 쉼 0.6초 이하이면 통과. 통과 못 한 덩어리만 묶어서 다시 만든다(--tries까지).
  - bf16 + sdpa 주의 집중 + torch.inference_mode.
v3(12-30 오후, projects/research/tts/LOCAL_TTS_FULL_1230.md) 끝 잘림·딸깍 수리:
  - 끝은 마지막 말소리 뒤 소리가 실제로 -50dB 아래로 떨어진 지점 +0.12초에서 자르고 100ms 반코사인 페이드, 앞 15ms 페이드.
    끝까지 안 떨어지면(Qwen이 말 도중에 끝냄) tail_cut → 다시 생성.
  - 덩어리마다 seam_detect와 같은 기준(끝 잘림·앞 잘림·딸깍)으로 검사, 걸리면 다시 생성. 조용한 곳 딸깍은 ±1ms 직선으로 고쳐 봄.
  - 덩어리 안 무음 줄이기 이음매는 15ms 등전력 크로스페이드.
  - --must-hear '데려온,한 대도,닿지/다치': 받아쓰기에 그 낱말이 들려야 통과. --respell '닿지=>다치|…': 마지막 시도에서만 표기 바꿈.
  - --srt-text 원래대본.txt: 자막 글만 원래 표기(숫자)로. 시각은 TTS 글과 글자 맞춤으로 찾는다.
자르기·잇기·음량 규칙(NARRATION_QC 6장):
  - 덩어리 안 0.5초 넘는 무음은 0.42초로 줄임.
  - 덩어리 사이 0.42초, 문단 사이 0.75초. 덩어리마다 같은 LUFS → 전체 -16 LUFS, 튀는 곳만 리미터(-1dBFS).
--srt: 고른 덩어리를 받아 적을 때 얻은 Whisper 단어 시각(완성 wav와 같은 샘플, 위치만 옮김)을 대본 글자에 맞춰 자막을 만든다.
  NARRATION_QC 3장: 한 줄 18자·최대 2줄, 최소 1.5초, 초당 7자 이하(공백 제외), 자막 시작 = 실제 말 시작.
--chunks-dir: 완성 wav를 문단 경계(문단 사이 쉼 가운데)에서 잘라 문단마다 wav로 저장(영상 장면 길이 맞추기).
참조 녹음·생성 음성은 공개 저장소에 올리지 않는다.
필요: qwen-tts, torch(RTX 50xx는 cu128), faster-whisper, soundfile, pyloudnorm, scipy
"""
import argparse, difflib, glob, json, math, os, re, sys, time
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


_D = "영일이삼사오육칠팔구"
_NATIVE = {1: "한", 2: "두", 3: "세", 4: "네", 5: "다섯", 6: "여섯", 7: "일곱", 8: "여덟", 9: "아홉", 10: "열", 20: "스물"}
_NATIVE_TENS = {10: "열", 20: "스물", 30: "서른", 40: "마흔", 50: "쉰", 60: "예순", 70: "일흔", 80: "여든", 90: "아흔"}
_COUNTERS = ("번", "개", "가지", "명", "마리", "살", "시간", "사람", "군데", "달", "벌", "채", "잔", "장", "권")
_UNITS = [("km", "킬로미터"), ("cm", "센티미터"), ("mm", "밀리미터"), ("kg", "킬로그램"), ("m", "미터"),
          ("%", "퍼센트"), ("℃", "도"), ("°C", "도"), ("°", "도")]


def sino(n):
    if n == 0:
        return "영"
    out = ""
    for unit_val, unit in ((10 ** 12, "조"), (10 ** 8, "억"), (10 ** 4, "만"), (1, "")):
        q, n = divmod(n, unit_val)
        if not q:
            continue
        part = ""
        for v, name in ((1000, "천"), (100, "백"), (10, "십"), (1, "")):
            d, q = divmod(q, v)
            if d:
                part += ("" if d == 1 and name else _D[d]) + name
        out += ("" if part == "일" and unit == "만" else part) + unit
    return out


def native(n):
    if n < 1 or n >= 100:
        return None
    t, o = divmod(n, 10)
    s = _NATIVE_TENS.get(t * 10, "") if t else ""
    if o:
        s += _NATIVE[o]
    return s


def read_numbers(s):
    """Whisper가 숫자로 적은 것을 대본처럼 읽는 글로 바꾼다(10도 → 십도, 3번 → 세번, 8848.86m → 팔천팔백사십팔점팔육미터).
    발음 검사가 표기 차이로 '실패'해 쓸데없이 다시 만드는 것을 막는다."""
    s = s.replace(",", "") if re.search(r"\d,\d{3}", s) else s
    def rep(mt):
        num, frac, rest = mt.group(1), mt.group(2), mt.group(3) or ""
        unit = ""
        for u, k in _UNITS:
            if rest.startswith(u):
                unit, rest = k, rest[len(u):]
                break
        n = int(num)
        if not frac and not unit and rest.startswith(_COUNTERS) and native(n):
            word = native(n)
        else:
            word = sino(n) + ("점" + "".join(_D[int(c)] for c in frac[1:]) if frac else "")
        return word + unit + rest
    return re.sub(r"(\d+)(\.\d+)?([^\d\s]*)", rep, s)


def cer(a, b):
    a, b = nospace(a), nospace(read_numbers(b))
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


def _cos_fade(n, up):
    """반코사인 페이드(끝이 완만해 '뚝 끊김'으로 들리지 않는다)."""
    t = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))
    return t if up else t[::-1]


def trim(a, sr, thr_db=-55.0, end_db=-50.0, head=0.05, after=0.12, fade_in=0.015, fade_out=0.10):
    """v3(12-30): 앞은 첫 소리 0.05초 앞, 뒤는 마지막 말소리(-40dB 위) 뒤에서 소리가 실제로 -50dB 아래로
    떨어진 지점 + 0.12초에서 자르고, 끝 100ms·앞 15ms 반코사인 페이드.
    끝까지 -50dB 아래로 안 떨어지면(생성이 말 도중에 끝남) tail_cut=True → 그 덩어리는 다시 만든다.
    반환: (잘린 음성, tail_cut)"""
    win = int(0.01 * sr)
    n = len(a) // win
    if n == 0:
        return a, False
    db = 20 * np.log10(np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12))
    loud = np.where(db > thr_db)[0]
    if len(loud) == 0:
        return a, False
    s = max(0, loud[0] * win - int(head * sr))
    speech = np.where(db > -40)[0]
    k = speech[-1] if len(speech) else loud[-1]
    while k < n and db[k] >= end_db:
        k += 1
    # 생성이 말하는 도중에 배열이 끝남(마지막 30ms가 -35dB 위) = 진짜 끝 잘림 → 다시 생성
    tail_cut = bool(20 * np.log10(np.sqrt(np.mean(a[-int(0.03 * sr):] ** 2)) + 1e-12) > -35)
    cross = min(len(a), k * win)  # 소리가 -50dB 아래로 떨어진 곳(Qwen은 여기서 뚝 끊기는 일이 많다)
    e = min(len(a), cross + int(after * sr))
    b = a[s:e].copy()
    c = cross - s  # 끝 페이드는 이 지점에서 0이 되게(앞 100ms 동안 반코사인으로 줄인다), 그 뒤는 무음
    fo = min(int(fade_out * sr), max(2, c // 3))
    if c > fo:
        b[c - fo:c] *= _cos_fade(fo, False)
        b[c:] = 0.0
    fi = min(int(fade_in * sr), len(b) // 4)
    pre = loud[0] * win - s  # 앞: 첫 소리 앞 여유 구간 전체를 반코사인으로 키워 그 안의 잡음·딸깍을 누른다
    fi = max(fi, min(pre, len(b) // 4))
    if fi > 1:
        b[:fi] *= _cos_fade(fi, True)
    return b, tail_cut


def soft_gate(a, sr, thr_db=-50.0, floor_db=-20.0, hold=0.03, smooth=0.02):
    """말소리가 없는 조용한 곳(-50dB 아래)만 20dB 더 줄인다. 쉼 속 외톨이 딸깍·잡음을 들리지 않게(말소리는 그대로)."""
    win = int(0.005 * sr)
    n = len(a) // win
    if n < 3:
        return a
    db = 20 * np.log10(np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1)) + 1e-12)
    on = db > thr_db
    h = max(1, int(hold / 0.005))
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    on = maximum_filter1d(on.astype(np.float32), size=2 * h + 1)
    g = np.where(on > 0, 1.0, 10 ** (floor_db / 20)).astype(np.float32)
    g = uniform_filter1d(g, size=max(1, int(smooth / 0.005)))
    gs = np.repeat(g, win)
    gs = np.concatenate([gs, np.full(len(a) - len(gs), gs[-1], np.float32)])
    return a * gs


def xfade_concat(parts, xf):
    """조각을 xf샘플 등전력 크로스페이드로 잇는다(이음매 딸깍 방지)."""
    out = parts[0].astype(np.float32).copy()
    w_in = np.sin(np.linspace(0, np.pi / 2, xf)).astype(np.float32)
    w_out = np.cos(np.linspace(0, np.pi / 2, xf)).astype(np.float32)
    for p in parts[1:]:
        p = p.astype(np.float32)
        x = min(xf, len(out), len(p))
        if x < 2:
            out = np.concatenate([out, p])
            continue
        mid = out[-x:] * w_out[-x:] + p[:x] * w_in[:x]
        out = np.concatenate([out[:-x], mid, p[x:]])
    return out


def compress_pauses(a, sr, thr_db=-50.0, max_len=0.5, keep=0.42, xf_s=0.015):
    """덩어리 안 완전 무음(thr_db 아래)이 max_len초보다 길면 keep초로 줄인다(앞뒤 반씩 남기고 15ms 크로스페이드로 잇기)."""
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
    half, xf = int(keep * sr / 2), int(xf_s * sr)
    parts, pos = [], 0
    for rs, re_ in runs:
        parts.append(a[pos: rs + half + xf])
        pos = re_ - half
    parts.append(a[pos:])
    return xfade_concat(parts, xf)


def seam_issues(a, sr, pad=0.15):
    """seam_detect.py와 같은 기준(44.1kHz, 2.5ms 칸)으로 덩어리 하나를 검사한다. 앞뒤에 무음을 붙여 이음매처럼 본다.
    반환: {'cut_end':[초], 'cut_start':[초], 'click':[초]} (덩어리 안 시각)"""
    from math import gcd
    from scipy.signal import resample_poly
    S = 44100
    g = gcd(S, sr)
    x = resample_poly(a.astype(np.float64), S // g, sr // g).astype(np.float32) if sr != S else a
    p = int(pad * S)
    x = np.concatenate([np.zeros(p, np.float32), x, np.zeros(p, np.float32)])
    H, W = 110, 8
    n = len(x) // H
    e = 20 * np.log10(np.sqrt(np.mean(x[: n * H].reshape(n, H) ** 2, 1)) + 1e-9)
    res = {"cut_end": [], "cut_start": [], "click": []}
    for k in range(W, n - W):
        mn = e[k + 1: k + 1 + W].min()
        if e[k] > -30 and mn < -65 and e[k] - mn > 30:
            t = k * H / S - pad
            if not res["cut_end"] or t - res["cut_end"][-1] > 0.05:
                res["cut_end"].append(round(t, 3))
    for k in range(5, n):
        if e[k] > -18 and e[k - 5:k].min() < -65:
            t = k * H / S - pad
            if not res["cut_start"] or t - res["cut_start"][-1] > 0.05:
                res["cut_start"].append(round(t, 3))
    d2 = np.abs(np.diff(x, 2))
    B = int(.05 * S)
    m = len(d2) // B
    for b in range(1, m - 1):
        seg = d2[b * B:(b + 1) * B]
        ctx = np.concatenate([d2[(b - 1) * B:b * B], d2[(b + 1) * B:(b + 2) * B]])
        pk = int(np.argmax(seg))
        v = seg[pk]
        ref = np.sqrt(np.mean(ctx ** 2)) + 1e-7
        loc = np.sqrt(np.mean(seg ** 2)) + 1e-7
        lvl = 20 * np.log10(np.sqrt(np.mean(x[b * B:(b + 1) * B] ** 2)) + 1e-9)
        c0 = b * B + pk
        d1 = np.abs(np.diff(x[max(0, c0 - 44):c0 + 46]))
        sharp = v / (d1.max() + 1e-9)
        if v > 14 * ref and v > 8 * loc and v > 2e-3 and lvl < -45 and sharp > 0.5:
            res["click"].append(round(c0 / S - pad, 3))
    return res


def declick(a, sr, times, half_ms=1.0):
    """조용한 곳의 외톨이 딸깍만 고친다: 뾰족점 앞뒤 ±1ms를 양끝 사이 직선으로 바꾼다(-45dB 아래라 들리지 않는다)."""
    b = a.copy()
    h = max(2, int(half_ms / 1000 * sr))
    for t in times:
        c = int(round(t * sr))
        s, e = max(0, c - h), min(len(b) - 1, c + h)
        if e - s > 2:
            b[s:e + 1] = np.linspace(b[s], b[e], e - s + 1)
    return b


def parse_must_hear(spec):
    """'데려온,한 대도,닿지/다치' → [(대본 표기, [들려야 할 표기들])]"""
    out = []
    for item in [x.strip() for x in (spec or "").split(",") if x.strip()]:
        alts = [x.strip() for x in item.split("/") if x.strip()]
        out.append((alts[0], alts))
    return out


def parse_respell(spec):
    """'닿지=>다치|데려온=>데려 온' → [(원래, 바꿀 글)] (마지막 시도에서 그 낱말이 안 들린 덩어리만 표기를 바꿔 다시 만든다)"""
    out = []
    for item in [x for x in (spec or "").split("|") if "=>" in x]:
        a, b = item.split("=>", 1)
        out.append((a.strip(), b.strip()))
    return out


def must_hear_fail(text, heard, terms):
    h = nospace(read_numbers(heard))
    return [t for t, alts in terms if nospace(t) in nospace(text) and not any(nospace(read_numbers(x)) in h for x in alts)]


def limit(y, sr, ceil=0.89, look=0.005, release=0.05):
    """간단한 앞보기 리미터: 최고점이 ceil을 넘는 곳만 부드럽게 줄인다."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = np.minimum(1.0, ceil / np.maximum(np.abs(y), 1e-9))
    w = max(1, int(look * sr))
    g = minimum_filter1d(g, size=2 * w + 1)
    g = uniform_filter1d(g, size=w)
    g = np.minimum(g, minimum_filter1d(g, size=int(release * sr)))
    return np.clip(y * g, -ceil, ceil)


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


# ---------------- 자막 ----------------
def split_lines(text, maxc=18):
    """낱말 경계에서 maxc자 이하 줄로 고르게 나눈다."""
    words = text.split()
    n = max(1, math.ceil(len(text) / maxc))
    while True:
        target = len(text) / n
        lines, cur = [], ""
        for w in words:
            cand = (cur + " " + w).strip()
            if cur and (len(cand) > maxc or (len(cur) >= target and len(lines) < n - 1)):
                lines.append(cur)
                cur = w
            else:
                cur = cand
        lines.append(cur)
        if all(len(l) <= maxc for l in lines) or n > len(words):
            return lines
        n += 1


def cues_for_chunk(chunk_text, words, offset, maxc=18, disp_text=None):
    """chunk_text의 문장·줄마다 Whisper 단어 시각(offset 더함)으로 시작·끝을 잰다.
    disp_text가 있으면 자막 글은 그 표기(원래 대본의 숫자 표기 등)로 쓰고, 시각은 TTS 글과 맞춰 찾는다.
    words: [(word, start, end)] (덩어리 안 시각). 반환: [{text, start, end}] — 줄 단위."""
    lines = []
    for s in split_sentences(disp_text or chunk_text):
        lines += split_lines(s, maxc)
    script = nospace(chunk_text)
    dmap = None
    if disp_text:
        disp = "".join(nospace(l) for l in lines)
        dmap = {}
        sm = difflib.SequenceMatcher(None, disp, script, autojunk=False)
        for b in sm.get_matching_blocks():
            for k in range(b.size):
                dmap[b.a + k] = b.b + k
    heard, char_w = "", []
    for i, (w, _, _) in enumerate(words):
        t = nospace(read_numbers(w))
        heard += t
        char_w += [i] * len(t)
    mp = {}
    if heard:
        sm = difflib.SequenceMatcher(None, script, heard, autojunk=False)
        for b in sm.get_matching_blocks():
            for k in range(b.size):
                mp[b.a + k] = char_w[b.b + k]
    out, pos = [], 0
    for l in lines:
        n = len(nospace(l))
        if dmap is not None:
            idx = [mp[dmap[p]] for p in range(pos, pos + n) if p in dmap and dmap[p] in mp]
        else:
            idx = [mp[p] for p in range(pos, pos + n) if p in mp]
        pos += n
        if idx:
            out.append({"text": l, "start": offset + words[idx[0]][1], "end": offset + words[idx[-1]][2]})
        else:
            out.append({"text": l, "start": None, "end": None})
    # 시각 못 찾은 줄: 앞뒤 사이를 글자 수로 나눠 채운다
    for i, c in enumerate(out):
        if c["start"] is None:
            prev_end = out[i - 1]["end"] if i else offset
            nxt = next((x["start"] for x in out[i + 1:] if x["start"] is not None), None)
            nxt = nxt if nxt is not None else prev_end + 0.2 * len(nospace(c["text"]))
            c["start"], c["end"] = prev_end + 0.05, max(prev_end + 0.1, nxt - 0.05)
    return out


def snap_onsets(lines, y, sr, win=0.35, quiet_db=-45.0, loud_db=-38.0, min_quiet=0.08):
    """Whisper 단어 시각은 ±0.2~0.3초 흔들린다. 쉼 뒤에서 시작하는 줄은 실제 파형의 소리 시작점으로 옮긴다.
    (시작 앞뒤 win초 안에 min_quiet초 넘는 조용한 구간 → 소리가 커지는 첫 10ms 칸. 가장 가까운 것.)"""
    hop = int(0.01 * sr)
    n = len(y) // hop
    db = 20 * np.log10(np.sqrt(np.mean(y[: n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-9)
    onsets, q = [], 0
    for k in range(n):
        if db[k] < quiet_db:
            q += 1
        else:
            if q * 0.01 >= min_quiet and db[k:k + 3].max() > loud_db:
                onsets.append(k * 0.01)
            q = 0
    onsets = np.array(onsets)
    moved = 0
    for l in lines:
        if not len(onsets):
            break
        j = int(np.argmin(np.abs(onsets - l["start"])))
        if abs(onsets[j] - l["start"]) <= win:
            l["start"] = max(0.0, onsets[j] - 0.03)
            moved += 1
    return moved


def build_srt(lines, maxc=18, min_dur=1.5, max_cps=7.0, max_hold=0.6):
    """줄들을 자막(최대 2줄)으로 묶는다.
    규칙: 시작=첫 말 시작, 끝=다음 자막 시작(쉼이 max_hold 이하) 또는 말 끝+0.3초.
    표시 시간 1.5초·초당 7자를 못 맞추면 뒤 줄, 안 되면 앞 줄과 합쳐 2줄 자막으로."""
    cues = [dict(l, lines=[l["text"]]) for l in lines]

    def short(i):
        c = cues[i]
        nxt = cues[i + 1] if i + 1 < len(cues) else None
        span = (nxt["start"] if nxt else c["end"] + 0.3) - c["start"]
        chars = sum(len(nospace(x)) for x in c["lines"])
        return span < min_dur or chars / max(span, 0.01) > max_cps

    changed = True
    while changed:
        changed = False
        for i, c in enumerate(cues):
            if not short(i):
                continue
            nxt = cues[i + 1] if i + 1 < len(cues) else None
            prv = cues[i - 1] if i else None
            if nxt and len(c["lines"]) + len(nxt["lines"]) <= 2 and nxt["start"] - c["end"] <= max_hold:
                c["lines"] += nxt["lines"]
                c["end"] = nxt["end"]
                del cues[i + 1]
            elif prv and len(prv["lines"]) + len(c["lines"]) <= 2 and c["start"] - prv["end"] <= max_hold:
                prv["lines"] += c["lines"]
                prv["end"] = c["end"]
                del cues[i]
            else:
                continue
            changed = True
            break
    # 2) 끝 시각
    for i, c in enumerate(cues):
        nxt = cues[i + 1]["start"] if i + 1 < len(cues) else None
        end = c["end"] + 0.3
        if nxt is not None:
            end = nxt if nxt - c["end"] <= max_hold else min(end, nxt)
        if end - c["start"] < min_dur:
            end = c["start"] + min_dur if nxt is None else min(c["start"] + min_dur, nxt)
        c["show_end"] = max(end, c["end"])  # 말이 끝나기 전에 사라지지 않게
        if nxt is not None:  # 다음 자막과 겹치지 않게(파형 시작점으로 당겨진 다음 줄이 앞 줄 끝보다 이를 수 있다)
            c["show_end"] = max(c["start"] + 0.3, min(c["show_end"], nxt))
            if nxt < c["show_end"]:
                cues[i + 1]["start"] = c["show_end"]
    bad = []
    for i, c in enumerate(cues):
        dur = c["show_end"] - c["start"]
        cps = sum(len(nospace(x)) for x in c["lines"]) / max(dur, 0.01)
        c["dur"], c["cps"] = round(dur, 2), round(cps, 1)
        if dur < min_dur - 1e-6 or cps > max_cps or any(len(x) > maxc for x in c["lines"]):
            bad.append(i + 1)
    return cues, bad


def display_chunks(plan, paras, disp_file):
    """--srt-text: 자막에 쓸 원래 표기 대본(숫자 등). 문단(빈 줄, 빈 줄이 없으면 줄 단위)·문장 수가 TTS 대본과 같아야 한다.
    덩어리마다 같은 문장들의 원래 표기를 돌려준다. 문장 수가 다른 문단은 TTS 글을 그대로 쓴다."""
    raw = Path(disp_file).read_text(encoding="utf-8-sig").strip()
    dp = [p.strip() for p in re.split(r"\n\s*\n", raw) if p.strip()]
    if len(dp) != len(paras):
        dp = [l.strip() for l in raw.splitlines() if l.strip()]
    out, warn, used = [], [], {}
    for pi, chunk in plan:
        n = len(split_sentences(chunk))
        ds = split_sentences(" ".join(dp[pi].split())) if pi < len(dp) else []
        ts_ = split_sentences(" ".join(paras[pi].split()))
        if len(ds) != len(ts_):
            if pi not in used:
                warn.append(pi + 1)
            used[pi] = used.get(pi, 0) + n
            out.append(None)
            continue
        k = used.get(pi, 0)
        out.append(" ".join(ds[k:k + n]))
        used[pi] = k + n
    if len(dp) != len(paras) or warn:
        log(f"자막 표기 대본: 문단 {len(dp)}/{len(paras)}, 문장 수가 달라 TTS 글을 쓴 문단 {warn}")
    return out


def make_srt(texts, words_l, offsets, y, sr, srt_path, paras, disp=None):
    lines = []
    for i, (t, w, o) in enumerate(zip(texts, words_l, offsets)):
        lines += cues_for_chunk(t, w, o, disp_text=disp[i] if disp else None)
    moved = snap_onsets(lines, y, sr)
    cues, bad = build_srt(lines)
    with open(srt_path, "w", encoding="utf-8") as f:
        for i, c in enumerate(cues):
            f.write(f"{i+1}\n{ts(c['start'])} --> {ts(c['show_end'])}\n" + "\n".join(c["lines"]) + "\n\n")
    # 문장 한 줄씩 대본(narration_check --script 용)
    sents = [s for p in paras for s in split_sentences(" ".join(p.split()))]
    Path(srt_path).with_name(Path(srt_path).stem + "_문장.txt").write_text("\n".join(sents) + "\n", encoding="utf-8")
    info = {"file": str(srt_path), "cues": len(cues), "bad_cues": bad, "snapped_to_onset": moved,
            "max_cps": max(c["cps"] for c in cues), "min_dur": min(c["dur"] for c in cues)}
    log(f"자막 {len(cues)}개(파형 시작점에 맞춘 줄 {moved}개), 기준 넘는 자막 {bad}")
    return info


def ts(t):
    t = max(0.0, t)
    h, r = divmod(int(round(t * 1000)), 3600000)
    m, r = divmod(r, 60000)
    s, ms = divmod(r, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


# ---------------- 메인 ----------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--ref", required=True)
    ap.add_argument("--ref-text", default=None)
    ap.add_argument("--ref-text-file", default=None)
    ap.add_argument("--out", required=True)
    ap.add_argument("--srt", default=None)
    ap.add_argument("--chunks-dir", default=None)
    ap.add_argument("--model", default="1.7B", choices=list(REPOS))
    ap.add_argument("--batch", type=int, default=4)
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--pass-cer", type=float, default=0.03)
    ap.add_argument("--attn", default="sdpa", choices=["sdpa", "eager"])
    ap.add_argument("--lufs", type=float, default=-16.0)
    ap.add_argument("--sent-pause", type=float, default=0.42)
    ap.add_argument("--para-pause", type=float, default=0.75)
    ap.add_argument("--max-sent", type=int, default=4)
    ap.add_argument("--whisper", default="large-v3-turbo")
    ap.add_argument("--whisper-compute", default="int8_float16")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--srt-only", action="store_true", help="--out의 wav·json으로 자막만 다시 만든다")
    ap.add_argument("--srt-text", default=None, help="자막 글만 이 대본의 표기(숫자 등)로. 문단·문장 수가 같아야 함")
    ap.add_argument("--must-hear", default=None, help="'데려온,한 대도,닿지/다치' 덩어리에 있으면 받아쓰기에 들려야 통과")
    ap.add_argument("--respell", default=None, help="'닿지=>다치|…' 마지막 시도에서 안 들린 낱말만 표기를 바꿔 생성")
    ap.add_argument("--no-seam-check", action="store_true", help="덩어리마다 끝 잘림·딸깍 검사를 하지 않는다")
    args = ap.parse_args()
    terms = parse_must_hear(args.must_hear)
    respell = parse_respell(args.respell)
    for a_, b_ in respell:  # 바꾼 표기로 들려도 통과
        terms = [(t, alts + ([b_] if nospace(a_) in nospace(t) or nospace(t) in nospace(a_) else [])) for t, alts in terms]

    import torch, warnings
    import pyloudnorm as pyln
    warnings.filterwarnings("ignore", message="Possible clipped samples")

    T = {}
    t0 = time.time()
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    text = Path(args.script).read_text(encoding="utf-8-sig")
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    plan = [(pi, c) for pi, p in enumerate(paras) for c in chunks_of(" ".join(p.split()), args.max_sent)]
    log(f"문단 {len(paras)}개, 덩어리 {len(plan)}개, 묶음 {args.batch}, attn {args.attn}")

    ref_a, ref_sr = sf.read(args.ref, dtype="float32")
    if ref_a.ndim > 1:
        ref_a = ref_a.mean(1)
    ref_text = args.ref_text or (Path(args.ref_text_file).read_text(encoding="utf-8-sig").strip() if args.ref_text_file else None)

    wm = None

    def load_whisper():
        nonlocal wm
        if wm is None:
            from faster_whisper import WhisperModel
            local = glob.glob(os.path.expanduser(f"~/.cache/huggingface/hub/models--*faster-whisper-{args.whisper}/snapshots/*/"))
            wm = WhisperModel(local[0] if local else args.whisper, device=dev,
                              compute_type=args.whisper_compute if dev == "cuda" else "int8")
        return wm

    # Whisper 올리기(이 노트북에서 약 64초)를 Qwen 올리기와 동시에 하고, 생성하는 동안은 CPU 메모리에 둔다
    import threading
    def _bg_whisper():
        load_whisper()
        if dev == "cuda":
            wm.model.unload_model(to_cpu=True)
    bg = threading.Thread(target=_bg_whisper, daemon=True)
    bg.start()

    def whisper_to_gpu():
        bg.join()
        if dev == "cuda" and not wm.model.model_is_loaded:
            wm.model.load_model()

    def whisper_to_cpu():
        if dev == "cuda" and wm is not None and wm.model.model_is_loaded:
            wm.model.unload_model(to_cpu=True)
            torch.cuda.empty_cache()

    def stt(x, sr):
        whisper_to_gpu()
        if sr != 16000:
            import librosa
            x = librosa.resample(x, orig_sr=sr, target_sr=16000)
        segs, _ = load_whisper().transcribe(x.astype(np.float32), language="ko", beam_size=5, word_timestamps=True)
        words = [(w.word, w.start, w.end) for s in segs for w in (s.words or [])]
        return "".join(w for w, _, _ in words).strip(), words

    if args.srt_only:  # 이미 만든 wav·json으로 자막만 다시 만든다(생성 없음)
        y, sr = sf.read(args.out, dtype="float32")
        jp = Path(args.out).with_suffix(".json")
        j = json.loads(jp.read_text(encoding="utf-8"))
        texts, words_l, offs = [], [], []
        for c in j["chunks"]:
            texts.append(c["text"])
            offs.append(c["start"])
            if c.get("words"):
                words_l.append([(w, s - c["start"], e - c["start"]) for w, s, e in c["words"]])
            else:
                s0 = int(c["start"] * sr)
                words_l.append(stt(y[s0: s0 + int(c["dur"] * sr)], sr)[1])
        plan0 = [(pi, c) for pi, p in enumerate(paras) for c in chunks_of(" ".join(p.split()), args.max_sent)]
        disp = display_chunks(plan0, paras, args.srt_text) if args.srt_text and len(plan0) == len(texts) else None
        j["srt"] = make_srt(texts, words_l, offs, y, sr, args.srt, paras, disp)
        jp.write_text(json.dumps(j, ensure_ascii=False, indent=1), encoding="utf-8")
        log(f"자막만 다시: {j['srt']}")
        return

    if not ref_text:  # 참조 글이 없을 때만 Whisper를 먼저 올린다
        ref_text = stt(ref_a, ref_sr)[0]
    log(f"참조 {len(ref_a)/ref_sr:.1f}초 | 참조 글: {ref_text[:60]}")

    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel
    repo = REPOS[args.model]
    try:
        src = snapshot_download(repo, local_files_only=True)
    except Exception:
        log(f"모델 내려받는 중: {repo} (HF_HOME={os.environ['HF_HOME']})")
        src = snapshot_download(repo)
    dtype = torch.bfloat16 if dev == "cuda" else torch.float32
    try:
        m = Qwen3TTSModel.from_pretrained(src, device_map=dev, dtype=dtype, attn_implementation=args.attn)
    except Exception as e:
        log(f"attn {args.attn} 실패({e}) → 기본값")
        m = Qwen3TTSModel.from_pretrained(src, device_map=dev, dtype=dtype)
    attn_used = getattr(m.model.config, "_attn_implementation", "?")
    with torch.inference_mode():
        prompt = m.create_voice_clone_prompt(ref_audio=(ref_a, ref_sr), ref_text=ref_text)  # 한 번만
    T["load_s"] = round(time.time() - t0, 1)

    sr = None
    best = [None] * len(plan)  # dict(score, a, heard, cer, gap, words, try, issues, text)
    first_pass = []
    t_gen = t_stt = 0.0
    n_gen = 0
    pending = list(range(len(plan)))

    def ok(b):
        return b["cer"] <= args.pass_cer and b["gap"] <= 0.6 and not b["issues"]

    for rnd in range(args.tries):
        if not pending:
            break
        # 마지막 시도: 들려야 할 낱말이 안 들린 덩어리는 --respell 표기로 바꿔 만든다
        gen_text = {}
        for k in pending:
            t = plan[k][1]
            if rnd == args.tries - 1 and rnd > 0 and best[k] and best[k]["issues"].get("must_hear"):
                for a_, b_ in respell:
                    if any(nospace(a_) in nospace(x) or nospace(x) in nospace(a_) for x in best[k]["issues"]["must_hear"]):
                        t = t.replace(a_, b_)
            gen_text[k] = t
        # 생성: 묶음으로 (Whisper는 CPU 메모리로 비켜 둔다)
        whisper_to_cpu()
        t1 = time.time()
        cands = {}
        for bi in range(0, len(pending), args.batch):
            ks = pending[bi: bi + args.batch]
            torch.manual_seed(args.seed + 1000 * rnd + bi)
            # 생성 길이 상한: Qwen이 끝을 못 내고 계속 만들면(기본 2048토큰=170초) 묶음 전체가 멈춘다.
            # 말 속도 초당 5자(공백 제외) 기준 예상 길이의 1.8배 + 4초. 넘어서 잘리면 tail_cut으로 다시 만든다.
            mx = max(len(nospace(gen_text[k])) for k in ks)
            cap = int(12 * (mx / 5.0 * 1.8 + 4))
            tb = time.time()
            with torch.inference_mode():
                wavs, sr = m.generate_voice_clone(text=[gen_text[k] for k in ks], language=["Korean"] * len(ks),
                                                  voice_clone_prompt=prompt, max_new_tokens=cap)
            for k, w in zip(ks, wavs):
                a, tail_cut = trim(np.asarray(w, dtype=np.float32), sr)
                a = soft_gate(compress_pauses(a, sr, keep=args.sent_pause), sr)
                try:  # 완성본과 같은 크기에서 이음매를 재야 한다(작을 때 안 걸리던 끝 잘림이 키우면 걸림)
                    a = pyln.normalize.loudness(a, pyln.Meter(sr).integrated_loudness(a), args.lufs).astype(np.float32)
                except Exception:
                    pass
                cands[k] = (a, tail_cut)
            n_gen += len(ks)
            log(f"  {rnd+1}차 생성 {min(bi + args.batch, len(pending))}/{len(pending)} ({time.time() - tb:.0f}초, "
                f"상한 {cap}토큰, 길이 {[round(len(w) / sr, 1) for w in wavs]}초)")
        if dev == "cuda":
            torch.cuda.synchronize()
            torch.cuda.empty_cache()  # 묶음 생성 뒤 남은 캐시를 비워야 Whisper가 8GB 안에서 느려지지 않는다
        t_gen += time.time() - t1
        # 받아 적기·이음매 검사: 생성이 끝난 뒤 한 번에
        t1 = time.time()
        for k in pending:
            a, tail_cut = cands[k]
            issues = {}
            if tail_cut:
                issues["tail_cut"] = True
            if not args.no_seam_check:
                si = seam_issues(a, sr)
                if si["click"] and not si["cut_end"] and not si["cut_start"]:
                    a = declick(a, sr, si["click"])  # 조용한 곳 딸깍은 고쳐 보고 다시 잰다
                    si = seam_issues(a, sr)
                issues.update({kk: v for kk, v in si.items() if v})
            heard, words = stt(a, sr)
            c = cer(gen_text[k], heard)
            mh = must_hear_fail(plan[k][1], heard, terms)
            if mh:
                issues["must_hear"] = mh
                log(f"    덩어리 {k} 안 들린 낱말 {mh} | 생성 글: {gen_text[k][:50]}… | 들린 글: {heard[:80]}")
            gap = longest_inner_pause(a, sr)
            score = c + (0.1 if gap > 0.6 else 0) + 0.2 * bool(tail_cut) + 0.05 * sum(
                len(v) for kk, v in issues.items() if kk in ("cut_end", "cut_start", "click")) + 0.04 * len(mh)
            b = dict(score=score, a=a, heard=heard, cer=c, gap=gap, words=words, tr=rnd + 1, issues=issues,
                     text=gen_text[k])
            if rnd == 0:
                first_pass.append(ok(b))
            if best[k] is None or score < best[k]["score"]:
                best[k] = b
        t_stt += time.time() - t1
        pending = [k for k in pending if not ok(best[k])]
        log(f"{rnd+1}차 끝: 통과 못 한 덩어리 {len(pending)}개 " +
            str({k: (round(best[k]['cer'], 3), list(best[k]['issues'])) for k in pending}))
    T["gen_s"], T["stt_s"], T["n_generated"] = round(t_gen, 1), round(t_stt, 1), n_gen

    # 잇기
    t1 = time.time()
    meter = pyln.Meter(sr)
    pieces, report, offsets, para_bounds = [], [], [], {}
    pos = 0
    for k, (pi, chunk) in enumerate(plan):
        bk = best[k]
        a, heard, c, gap, words, tr = bk["a"], bk["heard"], bk["cer"], bk["gap"], bk["words"], bk["tr"]
        try:
            a = pyln.normalize.loudness(a, meter.integrated_loudness(a), args.lufs)
        except Exception:
            pass
        if pieces:
            pause = args.para_pause if pi != plan[k - 1][0] else args.sent_pause
            pieces.append(np.zeros(int(pause * sr), np.float32))
            pos += int(pause * sr)
        offsets.append(pos / sr)
        para_bounds.setdefault(pi, [pos, pos])
        pieces.append(a.astype(np.float32))
        pos += len(a)
        para_bounds[pi][1] = pos
        report.append({"i": k, "para": pi, "text": chunk, "heard": heard, "cer": round(c, 3), "try": tr,
                       "issues": bk["issues"], **({"spoken_text": bk["text"]} if bk["text"] != chunk else {}),
                       "longest_pause": round(gap, 2), "start": round(offsets[-1], 3), "dur": round(len(a) / sr, 3),
                       "words": [[w, round(s + offsets[-1], 3), round(e + offsets[-1], 3)] for w, s, e in words]})
        log(f"[{k+1}/{len(plan)}] {tr}번째 CER {c:.1%} 쉼최대 {gap:.2f}s | {chunk[:30]}")
    y = np.concatenate(pieces)
    y = pyln.normalize.loudness(y, meter.integrated_loudness(y), args.lufs)
    y = limit(y, sr, ceil=0.89)
    # 마지막: 완성본 전체를 이음매 기준으로 다시 재서 조용한 곳 딸깍만 고친다(덩어리 검사에서 빠진 것)
    fixed_clicks, final_seam = 0, {}
    if not args.no_seam_check:
        for it in range(4):
            si = seam_issues(y, sr, pad=0.0)
            final_seam = {kk: len(v) for kk, v in si.items()}
            if not si["click"]:
                break
            y = declick(y.astype(np.float32), sr, si["click"], half_ms=1.0 + 0.5 * it)
            fixed_clicks += len(si["click"])
        log(f"완성본 이음매(내부 검사): {final_seam}, 고친 딸깍 {fixed_clicks}")
    T["final_seam"], T["fixed_clicks"] = final_seam, fixed_clicks
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out), y, sr, subtype="PCM_16")

    summary_extra = {}
    if args.chunks_dir:
        cd = Path(args.chunks_dir)
        cd.mkdir(parents=True, exist_ok=True)
        keys = sorted(para_bounds)
        paras_info = []
        for j, pi in enumerate(keys):
            s = 0 if j == 0 else (para_bounds[keys[j - 1]][1] + para_bounds[pi][0]) // 2
            e = len(y) if j == len(keys) - 1 else (para_bounds[pi][1] + para_bounds[keys[j + 1]][0]) // 2
            f = cd / f"p{pi + 1:03d}.wav"
            sf.write(str(f), y[s:e], sr, subtype="PCM_16")
            paras_info.append({"para": pi + 1, "file": f.name, "start": round(s / sr, 3), "end": round(e / sr, 3),
                               "dur": round((e - s) / sr, 3), "text": paras[pi][:40]})
        (cd / "paras.json").write_text(json.dumps(paras_info, ensure_ascii=False, indent=1), encoding="utf-8")
        summary_extra["paras"] = paras_info

    if args.srt:
        disp = display_chunks(plan, paras, args.srt_text) if args.srt_text else None
        summary_extra["srt"] = make_srt([c for _, c in plan], [b["words"] for b in best], offsets, y, sr, args.srt,
                                        paras, disp)
    T["assemble_s"] = round(time.time() - t1, 1)

    took = time.time() - t0
    dur = len(y) / sr
    summary = {"out": str(out), "model": args.model, "attn": attn_used, "batch": args.batch, "tries": args.tries,
               "pass_cer": args.pass_cer, "whisper": f"{args.whisper}/{args.whisper_compute}",
               "dur_s": round(dur, 1), "took_s": round(took, 1), "min_per_audio_min": round(took / dur, 2),
               "gen_min_per_audio_min": round(T["gen_s"] / dur, 2), "timing": T,
               "first_pass_rate": round(sum(first_pass) / max(len(first_pass), 1), 3),
               "lufs": round(meter.integrated_loudness(y), 1),
               "mean_cer": round(float(np.mean([r["cer"] for r in report])), 3),
               "bad_chunks": [r["i"] for r in report if r["cer"] > 0.15 or r["longest_pause"] > 0.6],
               "chunks_with_issues": {r["i"]: r["issues"] for r in report if r["issues"]},
               "gpu_peak_gb": round(torch.cuda.max_memory_allocated() / 1e9, 2) if dev == "cuda" else None,
               **summary_extra, "chunks": report}
    out.with_suffix(".json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")
    log(f"완료 {out} | {dur:.1f}초 음성, {took:.0f}초(1분당 {summary['min_per_audio_min']}분, 생성만 "
        f"{summary['gen_min_per_audio_min']}분) | 1차 통과율 {summary['first_pass_rate']:.0%} | "
        f"{summary['lufs']} LUFS | 평균 CER {summary['mean_cer']:.1%} | GPU 최고 {summary['gpu_peak_gb']}GB")


if __name__ == "__main__":
    main()
