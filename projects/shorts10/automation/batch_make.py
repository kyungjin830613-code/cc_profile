"""쇼츠 묶음 제작 (12-29, 리야)
큐 파일 한 개 → 편마다: 원본 받기(yt-dlp) → 받아쓰기(단어 시각) → 채널 고정 프리셋으로 plan 자동 생성
→ shorts.py make (쇼핑쇼츠 스킬 원본 그대로 호출) → 후처리(파형·로고) → shorts.py qc + 자체 기준
→ 통과분만 out/날짜/채널/, 불합격은 사유 기록 → 편마다 걸린 시간 + 업로드용 제목·설명란(출처 포함).

usage (스킬 전용 파이썬으로 실행):
  C:/Users/kyung/.shopping-shorts/venv/Scripts/python.exe batch_make.py queue/큐.txt [--date 2026-12-29] [--only 1,3]

큐 파일 (한 편 = 빈 줄로 구분, '#' 줄은 메모):
  채널: 정치                      ← presets/*.json 의 channel 또는 aliases
  제목: 탄핵심판 첫날 / 헌재 첫 공방 / {양측의 말은?}   ← 화면 제목 한 줄('/' = 줄 나눔, {} = 강조색)
  링크: https://www.youtube.com/watch?v=...
  링크: https://...               ← 정치는 링크마다 같은 수의 발언을 뽑는다(양측 같은 수)
  해시태그: #탄핵심판 #헌재          ← 선택
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent
SKILL = Path("C:/Users/kyung/.claude/skills/shopping-shorts/scripts")
SHORTS = SKILL / "shorts.py"
VPY = Path.home() / ".shopping-shorts" / "venv" / "Scripts" / "python.exe"
YTDLP = VPY.parent / "yt-dlp.exe"
FF = shutil.which("ffmpeg") or "ffmpeg"
FP = shutil.which("ffprobe") or "ffprobe"
NOISE = ("구독", "좋아요", "알림 설정", "시청해 주", "기자입니다", "뉴스였습니다", "MBC 뉴스", "KBS 뉴스", "SBS 뉴스",
         "자막 제공", "한글자막", "감사합니다.", "보도입니다", "[음악]")


# ───────────── 공통 ─────────────
ENV = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
TORCH_LIB = VPY.parent.parent / "Lib" / "site-packages" / "torch" / "lib"  # cublas·cudnn DLL (faster-whisper GPU 용)
if TORCH_LIB.exists():
    os.add_dll_directory(str(TORCH_LIB))
    os.environ["PATH"] = str(TORCH_LIB) + os.pathsep + os.environ["PATH"]


def sh(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace",
                          env=ENV, **kw)


def plain(t):
    return re.sub(r"[{}]", "", t)


def load_presets():
    out = {}
    for f in (ROOT / "presets").glob("*.json"):
        p = json.loads(f.read_text(encoding="utf-8"))
        for k in [p["channel"], *p.get("aliases", [])]:
            out[k] = p
    return out


def parse_queue(path):
    items, cur = [], {}
    for line in Path(path).read_text(encoding="utf-8").splitlines() + [""]:
        s = line.strip()
        if s.startswith("#"):
            continue
        if not s:
            if cur.get("links"):
                items.append(cur)
            cur = {}
            continue
        k, _, v = s.partition(":")
        k, v = k.strip(), v.strip()
        if k in ("채널", "channel"):
            cur["channel"] = v
        elif k in ("제목", "title"):
            cur["title"] = v
        elif k in ("링크", "link", "url"):
            cur.setdefault("links", []).append(v)
        elif k in ("해시태그", "tags"):
            cur["tags"] = v.split()
    return items


def split_title(title, n):
    if "/" in title:
        return [x.strip() for x in title.split("/") if x.strip()]
    words = title.split()
    if n <= 1 or len(words) < n:
        return [title]
    best = None
    import itertools
    for cuts in itertools.combinations(range(1, len(words)), n - 1):
        parts = [" ".join(words[a:b]) for a, b in zip((0, *cuts), (*cuts, len(words)))]
        score = max(len(p) for p in parts)
        if best is None or score < best[0]:
            best = (score, parts)
    return best[1]


# ───────────── ① 받기 ─────────────
def download(url, media_dir, k, max_sec):
    """받기는 쇼핑쇼츠 스킬의 fetch(12-29 손작업 때 1080p 로 받아진 방식: yt_dlp + 브라우저 UA + node)를 그대로 불러 쓴다.
    CLI(yt-dlp.exe)로 받던 1차 방식은 403 뒤 대체 경로가 360p(format 18)를 골라 화질이 떨어졌음(12-29 연예 1번)."""
    media_dir.mkdir(parents=True, exist_ok=True)
    mp4 = media_dir / f"src{k}.mp4"
    info_p = media_dir / f"src{k}.info.json"
    if mp4.exists() and info_p.exists():
        return mp4, json.loads(info_p.read_text(encoding="utf-8"))
    sys.path.insert(0, str(SKILL))
    import ss_collect
    errs = []
    info = {}
    for t in range(3):
        try:
            with ss_collect._ydl({}, "none") as y:
                info = y.sanitize_info(y.extract_info(url, download=False))
            break
        except Exception as e:
            errs.append(str(e).splitlines()[-1][:120])
            time.sleep(3 + 3 * t)
    keep = {k2: info.get(k2) for k2 in ("id", "title", "uploader", "channel", "upload_date", "duration", "tags",
                                         "webpage_url", "description", "height", "width")}
    info_p.write_text(json.dumps(keep, ensure_ascii=False), encoding="utf-8")
    dur = float(info.get("duration") or 0)
    section = f"0-{int(max_sec)}" if dur > max_sec + 30 else None  # 긴 원본(생중계 등)은 앞부분만
    for t in range(3):  # 유튜브 403 이 가끔 남(12-29 시험 2건) → 최대 3번
        try:
            f = Path(ss_collect.fetch(url, media_dir, name=f"src{k}", section=section, cookies="none"))
            if f != mp4 and f.exists():
                os.replace(f, mp4)
            break
        except SystemExit as e:
            errs.append(str(e)[:160])
            time.sleep(4 + 4 * t)
    if not mp4.exists():
        raise RuntimeError(f"받기 실패 {url} (3번 시도): {' / '.join(errs)}")
    return mp4, keep


def probe(p):
    r = sh([FP, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
            "-of", "json", p])
    j = json.loads(r.stdout or "{}")
    st = (j.get("streams") or [{}])[0]
    return {"w": st.get("width", 0), "h": st.get("height", 0), "dur": float(j.get("format", {}).get("duration", 0) or 0)}


# ───────────── ② 받아쓰기 ─────────────
_MODEL = {}
# 구간 고르기용 받아쓰기 모델. GPU(ctranslate2 + RTX 5070)는 12-29 시험에서 모델 올리기가 10분 넘게 멈춰 CPU 로 고정.
# 2단계: ① 작은 모델로 원본 전체를 빠르게 받아써서 구간만 고르고 ② 고른 구간만 스킬(make)이 large-v3-turbo 로
# 다시 받아써서 화면 자막을 만든다(자막 글자·시각은 정밀 모델 기준).
SELECT_MODEL = os.environ.get("SELECT_WHISPER", "small")


def whisper():
    if "m" not in _MODEL:
        from faster_whisper import WhisperModel
        _MODEL["m"] = WhisperModel(SELECT_MODEL, device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 8)
        _MODEL["dev"] = f"cpu/{SELECT_MODEL}"
    return _MODEL["m"]


def fetch_subs(url, media_dir, k):
    """유튜브 자막(자동 자막 포함, 단어 시각 있음)을 받는다. 있으면 구간 고르기 받아쓰기를 건너뛴다(편당 수 분 절약)."""
    base = media_dir / f"src{k}"
    have = sorted(media_dir.glob(f"src{k}.ko*.json3"))
    if not have:
        sh([YTDLP, "--js-runtimes", "node", "--no-playlist", "--skip-download", "--write-auto-subs", "--write-subs",
            "--sub-langs", "ko-orig,ko", "--sub-format", "json3", "-o", str(base) + ".%(ext)s", url])
        have = sorted(media_dir.glob(f"src{k}.ko*.json3"))
    # 올린 사람이 만든 자막(ko) > 자동 자막 원문(ko-orig)
    pref = [h for h in have if h.name.endswith(".ko.json3")] + [h for h in have if not h.name.endswith(".ko.json3")]
    return pref[0] if pref else None


def subs_words(path, max_sec):
    j = json.loads(Path(path).read_text(encoding="utf-8"))
    words = []
    for e in j.get("events", []):
        t0 = e.get("tStartMs", 0) / 1000
        segs = [x for x in e.get("segs") or [] if x.get("utf8", "").strip()]
        for i, x in enumerate(segs):
            st = t0 + x.get("tOffsetMs", 0) / 1000
            en = (t0 + segs[i + 1].get("tOffsetMs", 0) / 1000) if i + 1 < len(segs) else \
                t0 + e.get("dDurationMs", 1000) / 1000
            for kk, tok in enumerate(t for t in x["utf8"].split() if t not in (">>", ">", "-", "[음악]", "[박수]")):
                words.append({"text": tok, "start": round(st, 3), "end": round(max(en, st + 0.1), 3), "p": 0.9})
    words.sort(key=lambda w: w["start"])
    for i in range(len(words) - 1):  # 겹침 정리
        words[i]["end"] = min(words[i]["end"], max(words[i + 1]["start"], words[i]["start"] + 0.05))
    return [w for w in words if w["start"] < max_sec]


def transcribe(mp4, max_sec):
    cache = mp4.with_name(mp4.stem + f".words_{SELECT_MODEL}.json")
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    import numpy as np
    raw = subprocess.run([FF, "-v", "error", "-t", str(max_sec), "-i", str(mp4), "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    segs, _ = whisper().transcribe(audio, language="ko", word_timestamps=True, vad_filter=True, beam_size=1)
    segs = list(segs)
    words = [{"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3),
              "p": round(w.probability, 3)} for s in segs for w in (s.words or []) if w.word.strip()]
    cache.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    return words


# ───────────── ③ 구간 고르기 ─────────────
def sentences(words, clip_max):
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        nxt = words[i + 1] if i + 1 < len(words) else None
        gap = (nxt["start"] - w["end"]) if nxt else 9
        dur = w["end"] - words[cur[0]]["start"]
        if re.search(r"[.?!]$", w["text"]) or gap > 0.7 or dur > clip_max:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    res = []
    for idx in out:
        ws = [words[i] for i in idx]
        text = " ".join(w["text"] for w in ws)
        n = len(re.sub(r"\s", "", text))
        d = ws[-1]["end"] - ws[0]["start"]
        res.append({"i0": idx[0], "i1": idx[-1], "s": ws[0]["start"], "e": ws[-1]["end"], "text": text, "n": n,
                    "dur": d, "p": sum(w["p"] for w in ws) / len(ws)})
    return res


def title_keys(title):
    toks = re.findall(r"[가-힣A-Za-z0-9]{2,}", plain(title))
    return {t[:2] for t in toks} | {t for t in toks}


def score(sn, keys):
    cps = sn["n"] / max(sn["dur"], 0.1)
    sc = min(cps, 8) / 8 * 2
    sc += 1.0 if re.search(r"[.?!]$", sn["text"]) else 0
    sc += 0.6 if re.search(r"[?!]$", sn["text"]) else 0
    sc += 1.5 * sum(1 for k in keys if len(k) >= 2 and k in sn["text"])
    return sc


def ok_sentence(sn, a):
    if not (a["clip_min"] <= sn["dur"] <= a["clip_max"]):
        return False
    if sn["n"] < 6 or sn["p"] < 0.55:
        return False
    cps = sn["n"] / max(sn["dur"], 0.1)
    if cps < 2.5 or cps > 12:
        return False
    if any(x in sn["text"] for x in NOISE):
        return False
    t = re.sub(r"\s", "", sn["text"])
    if len(set(t)) < len(t) * 0.3:  # 같은 글자 반복(받아쓰기 헛소리)
        return False
    return True


def pick(words, a, keys, target):
    sn = [s for s in sentences(words, a["clip_max"]) if ok_sentence(s, a)]
    ranked = sorted(sn, key=lambda s: -score(s, keys))
    chosen, tot = [], 0.0
    for s in ranked:
        if tot >= target or len(chosen) >= a["max_clips"]:
            break
        if any(not (s["e"] + 0.3 < c["s"] or s["s"] > c["e"] + 0.3) for c in chosen):
            continue
        if any(similar(s["text"], c["text"]) for c in chosen):  # 뉴스 앵커 멘트·리포트 반복 같은 중복 문장
            continue
        chosen.append(s)
        tot += s["dur"]
    best = ranked[0] if ranked else None
    return sorted(chosen, key=lambda s: s["s"]), best


def similar(a, b):
    import difflib
    a, b = re.sub(r"\s", "", a), re.sub(r"\s", "", b)
    return difflib.SequenceMatcher(None, a, b).ratio() > 0.6 or (len(a) > 8 and (a in b or b in a))


def padded(words, s):
    """말 끊김 방지(메모리 voice-no-cutoff): 앞 0.12 · 뒤 0.18초 여유, 단 옆 말에 닿지 않게."""
    prev_end = words[s["i0"] - 1]["end"] if s["i0"] > 0 else 0.0
    next_start = words[s["i1"] + 1]["start"] if s["i1"] + 1 < len(words) else s["e"] + 1
    a = max(prev_end + 0.03, s["s"] - 0.12, 0.0)
    b = min(next_start - 0.03, s["e"] + 0.18)
    return round(a, 2), round(max(b, s["e"] + 0.02), 2)


def cache_key(*parts):  # ss_tts._cache_key 와 같은 식
    return hashlib.sha1(json.dumps(parts, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def prefill_orig_cache(work, sc, words):
    """스킬이 장면마다 다시 받아쓰지 않도록, 이미 받아쓴 단어를 스킬 캐시 형식으로 넣어 둔다."""
    src = Path(work) / sc["media"]
    start = float(sc.get("start", 0))
    dur = float(sc["end"]) - start
    key = cache_key("orig", str(src), start, dur, sc.get("vol", 1.0))
    d = Path(work) / "cache" / "tts"
    d.mkdir(parents=True, exist_ok=True)
    rel = [{"text": w["text"], "start": max(0.0, w["start"] - start), "end": max(0.0, w["end"] - start)}
           for w in words if w["start"] >= start - 0.05 and w["end"] <= start + dur + 0.05]
    (d / f"{key}_orig.json").write_text(json.dumps(rel, ensure_ascii=False), encoding="utf-8")


# ───────────── ④ plan 만들기 ─────────────
def build_plan(preset, item, srcs, work):
    a = preset["auto"]
    plan = json.loads(json.dumps(preset["base_plan"]))
    lines = split_title(item["title"], a.get("title_lines", 2))
    plan["title"] = lines
    plan["output"] = item["slug"]
    keys = title_keys(item["title"])
    scenes, used = [], []
    n = len(srcs)
    if a.get("equal_per_source") and n > 1:
        per = a["target_orig_sec"] / n
        picks = []
        for s in srcs:
            ch, _ = pick(s["words"], a, keys, per)
            picks.append(ch)
        k = min(len(p) for p in picks)
        if k == 0:
            raise RuntimeError("한쪽 원본에서 쓸 만한 발언을 못 찾음(양측 같은 수 규칙)")
        groups = [(s, p[:k]) for s, p in zip(srcs, picks)]
    else:
        per = a["target_orig_sec"] / n
        groups = []
        for s in srcs:
            ch, _ = pick(s["words"], a, keys, per)
            groups.append((s, ch))
    if not any(g[1] for g in groups):
        raise RuntimeError("받아쓰기에서 쓸 만한 구간을 못 찾음")
    # 첫 장면(훅)
    first_src = groups[0][0]
    allc = [(s, c) for s, cs in groups for c in cs]
    best_s, best_c = max(allc, key=lambda x: score(x[1], keys))
    if a.get("hook") == "narr":
        # 첫 장면 3초 안(qc 기준): 제목 줄마다 장면 하나씩(벤치마킹 '상황 + 이름' 첫 문장)
        hs, _ = padded(best_s["words"], best_c)
        for j, ln in enumerate(lines):
            scenes.append(dict(say=plain(ln).rstrip(". "), media=f"media/{best_s['file'].name}", start=round(hs + 2.0 * j, 2),
                               **media_opts(a, best_s)))
    elif a.get("hook") == "silent":
        c0 = groups[0][1][0]
        hs, _ = padded(first_src["words"], c0)
        scenes.append(dict(mode="silent", dur=a.get("hook_dur", 1.4), media=f"media/{first_src['file'].name}",
                           start=hs, captions=False, **media_opts(a, first_src)))
        plan["title_until"] = a.get("title_until", 1.4)
    for s, cs in groups:
        for c in cs:
            st, en = padded(s["words"], c)
            sc = dict(mode="orig", media=f"media/{s['file'].name}", start=st, end=en, **media_opts(a, s))
            if a.get("note"):
                sc["note"] = a["note"].format(uploader=s["info"].get("uploader") or s["info"].get("channel") or "원본")
            scenes.append(sc)
            if s.get("prefill"):  # 유튜브 자막 단어를 스킬 캐시에 → make 안에서 large-v3-turbo 받아쓰기(모델 올리기 3분+)를 건너뜀
                prefill_orig_cache(work, sc, s["words"])
            used.append({"src": s["file"].name, "start": st, "end": en, "text": c["text"]})
    plan["scenes"] = scenes
    if a.get("footer"):
        up = srcs[0]["info"].get("uploader") or srcs[0]["info"].get("channel") or ""
        plan["footer"] = a["footer"].format(uploader=up)
    plan["_sources"] = [{"file": s["file"].name, "url": s["url"], "title": s["info"].get("title"),
                         "uploader": s["info"].get("uploader"), "upload_date": s["info"].get("upload_date")}
                        for s in srcs]
    plan["_auto_used"] = used
    return plan


def media_opts(a, s):
    o = {"focus": a.get("focus", [0.5, 0.5])}
    if a.get("crop") and s["w"] > s["h"]:
        o["crop"] = a["crop"]
    return o


# ───────────── ⑤ 후처리 ─────────────
def post_waveform(out, wf):
    tmp = out.with_name(out.stem + "_wf.mp4")
    col = wf["color"].replace("#", "0x")
    # showwaves 색을 바로 쓰면 초록으로 틀어짐(12-29 확인) → 흰 파형을 투명도로 써서 금색 판에 입힘
    fc = (f"[0:a]showwaves=s={wf['w']}x{wf['h']}:mode=cline:rate=30:colors=white,format=gray[m];"
          f"color=c={col}:s={wf['w']}x{wf['h']}:r=30[c];[c][m]alphamerge,format=yuva420p[w];"
          f"[0:v][w]overlay={wf['x']}:{wf['y']}:shortest=1[v]")
    r = sh([FF, "-y", "-v", "error", "-i", out, "-filter_complex", fc, "-map", "[v]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", tmp])
    if r.returncode or not tmp.exists():
        raise RuntimeError("파형 얹기 실패: " + r.stderr[-300:])
    os.replace(tmp, out)


def find_logo(src, work):
    """원본 위 모서리에 늘 떠 있는 방송사 로고를 원본에서 떼어 냄(지우지 않고 세로 화면에도 남기려고)."""
    import numpy as np
    from PIL import Image
    info = probe(src)
    W, H, dur = info["w"], info["h"], info["dur"]
    if not W or W <= H:
        return None
    best = None
    for side in ("right", "left"):
        w, h = int(W * 0.22), int(H * 0.17)
        x = W - w if side == "right" else 0
        frames = []
        for k in range(16):
            t = min(dur * (k + 0.5) / 16, max(0, dur - 0.5))
            raw = subprocess.run([FF, "-v", "error", "-ss", f"{t:.2f}", "-i", str(src), "-frames:v", "1", "-vf",
                                  f"crop={w}:{h}:{x}:0", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                                 capture_output=True).stdout
            if len(raw) == w * h:
                frames.append(np.frombuffer(raw, np.uint8).reshape(h, w))
        if len(frames) < 8:
            continue
        m = np.min(np.stack(frames), axis=0).astype(float)
        a = np.clip((m - 170) / 65, 0, 1)
        mass = float(a.mean())
        if 0.004 < mass < 0.25 and (best is None or mass > best[0]):
            best = (mass, side, a)
    if not best:
        return None
    a = best[2]
    rgba = np.zeros((*a.shape, 4), np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = (a * 255 * 0.9).astype(np.uint8)
    im = Image.fromarray(rgba)
    bb = im.getbbox()
    if not bb or (bb[2] - bb[0]) < 20:
        return None
    im = im.crop(bb)
    if im.width > 170:
        im = im.resize((170, max(1, int(im.height * 170 / im.width))))
    p = Path(work) / "media" / "logo_keep.png"
    im.save(p)
    return p


def post_logo(out, logo):
    tmp = out.with_name(out.stem + "_lg.mp4")
    r = sh([FF, "-y", "-v", "error", "-i", out, "-i", logo, "-filter_complex",
            "[0:v][1:v]overlay=W-w-40:60[v]", "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-preset",
            "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", tmp])
    if r.returncode or not tmp.exists():
        raise RuntimeError("로고 얹기 실패: " + r.stderr[-300:])
    os.replace(tmp, out)


# ───────────── ⑥ 검사 ─────────────
def qc(work, preset, plan):
    r = sh([VPY, SHORTS, "qc", work])
    txt = r.stdout + r.stderr
    (Path(work) / "out" / "qc.txt").write_text(txt, encoding="utf-8")
    q = preset["qc"]
    bad = []
    m = re.search(r"영상: (\d+)x(\d+), ([\d.]+)초", txt)
    if not m:
        return False, ["qc 실행 실패: " + txt[-300:]], txt, 0.0, None
    w, h, d = int(m.group(1)), int(m.group(2)), float(m.group(3))
    if (w, h) != (1080, 1920):
        bad.append(f"해상도 {w}x{h}")
    if not (q["dur_min"] <= d <= q["dur_max"]):
        bad.append(f"길이 {d:.1f}초 (기준 {q['dur_min']}~{q['dur_max']})")
    lm = re.search(r"음량: (-?[\d.]+) LUFS", txt)
    lufs = float(lm.group(1)) if lm else None
    if lufs is None or not (q["lufs_min"] <= lufs <= q["lufs_max"]):
        bad.append(f"음량 {lufs} LUFS (기준 {q['lufs_min']}~{q['lufs_max']})")
    warns = [l.strip()[2:] for l in txt.splitlines() if l.strip().startswith("- ")]
    for wline in warns:
        if wline.startswith("자막이 깁니다") or wline.startswith("자막이 너무 빨리") or wline.startswith("60초"):
            bad.append(wline)
    # 재사용 판정 피하기: 우리 편집(제목·자막) 필수, 출처 표기 필수
    caps = re.search(r"자막: (\d+)개", txt)
    if not caps or int(caps.group(1)) < 4:
        bad.append("자막이 너무 적음(우리 편집 부족)")
    if not plan.get("title"):
        bad.append("화면 제목 없음")
    if not plan.get("_sources"):
        bad.append("출처 없음")
    return not bad, bad + [f"(참고) {x}" for x in warns if x not in bad], txt, d, lufs


# ───────────── ⑦ 올릴 글 ─────────────
def upload_text(preset, item, plan, srcs):
    u = preset["upload"]
    title_flat = " ".join(plain(x) for x in plan["title"]).replace("..", "..").strip()
    s0 = srcs[0]["info"]
    ud = s0.get("upload_date") or ""
    ud = f"{ud[:4]}.{ud[4:6]}.{ud[6:]}" if len(ud) == 8 else ud
    src_lines = "\n".join(f"출처(영상): {s['info'].get('uploader') or ''} | {s['info'].get('title') or ''} {s['url']}"
                          for s in srcs)
    desc = u["desc"].format(uploader=s0.get("uploader") or "", src_title=s0.get("title") or "", upload_date=ud,
                            url=srcs[0]["url"], src_lines=src_lines)
    if "{src_lines}" not in u["desc"] and len(srcs) > 1:
        desc += "\n" + "\n".join(f"{s['url']}" for s in srcs[1:])
    tags = item.get("tags") or []
    if not tags:
        for s in srcs:
            for t in (s["info"].get("tags") or [])[:3]:
                t = "#" + re.sub(r"\s", "", t)
                if t not in tags and len(t) <= 15:
                    tags.append(t)
    tags = (tags + [t for t in u.get("hashtags_default", []) if t not in tags])[:5]
    return {"title": u["title"].format(title_flat=title_flat)[:100], "description": desc + "\n" + " ".join(tags)}


# ───────────── 한 편 ─────────────
def make_one(item, preset, date, idx, outroot):
    T = {}
    t0 = time.time()
    ch = preset["channel"]
    item["slug"] = f"{ch}_{date.replace('-', '')}_{idx:02d}"
    work = ROOT / "work" / date / ch / item["slug"]
    (work / "media").mkdir(parents=True, exist_ok=True)
    (work / "out").mkdir(exist_ok=True)
    a = preset["auto"]
    srcs = []
    t = time.time()
    for k, url in enumerate(item["links"], 1):
        mp4, info = download(url, work / "media", k, a.get("transcribe_max_sec", 600))
        pi = probe(mp4)
        srcs.append({"url": url, "file": mp4, "info": info, "w": pi["w"], "h": pi["h"], "dur": pi["dur"]})
    T["받기"] = time.time() - t
    t = time.time()
    for k, s in enumerate(srcs, 1):
        sub = fetch_subs(s["url"], work / "media", k)
        s["words"] = subs_words(sub, a.get("transcribe_max_sec", 600)) if sub else []
        s["words_from"] = sub.name if sub else f"whisper-{SELECT_MODEL}"
        s["prefill"] = bool(sub)
        if len(s["words"]) < 20:
            s["words"] = transcribe(s["file"], a.get("transcribe_max_sec", 600))
            s["words_from"] = f"whisper-{SELECT_MODEL}"
            s["prefill"] = False
    T["받아쓰기"] = time.time() - t
    t = time.time()
    plan = build_plan(preset, item, srcs, work)
    (work / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    T["plan"] = time.time() - t
    t = time.time()
    r = sh([VPY, ROOT / "make_fast.py", work])  # 스킬 make 를 NVENC 인코딩으로 부르는 래퍼
    (work / "out" / "make.log").write_text(r.stdout + r.stderr, encoding="utf-8")
    T["make"] = time.time() - t
    out = work / "out" / f"{item['slug']}.mp4"
    if r.returncode or not out.exists():
        raise RuntimeError("make 실패: " + (r.stdout + r.stderr)[-500:])
    t = time.time()
    if a.get("waveform"):
        post_waveform(out, a["waveform"])
    if a.get("logo_keep") and any("crop" in sc for sc in plan["scenes"]):
        lg = find_logo(srcs[0]["file"], work)
        if lg:
            post_logo(out, lg)
    T["후처리"] = time.time() - t
    t = time.time()
    ok, reasons, txt, dur, lufs = qc(work, preset, plan)
    T["검사"] = time.time() - t
    T["합계"] = time.time() - t0
    up = upload_text(preset, item, plan, srcs)
    rec = {"slug": item["slug"], "channel": ch, "title_line": item["title"], "links": item["links"], "pass": ok,
           "reasons": reasons, "duration": dur, "lufs": lufs, "time": {k: round(v, 1) for k, v in T.items()},
           "upload": up, "work": str(work), "words_from": [s.get("words_from") for s in srcs]}
    dst = outroot / date / (ch if ok else "_불합격")
    dst.mkdir(parents=True, exist_ok=True)
    if ok:
        for f in (out, out.with_suffix(".srt"), work / "out" / "qc_sheet.jpg", work / "out" / "qc_scenes.jpg"):
            if f.exists():
                shutil.copy2(f, dst / (f.name if f.suffix in (".mp4", ".srt") else f"{item['slug']}_{f.name}"))
        md = [f"# {item['slug']}", "", f"- 파일: `{dst / out.name}`", f"- 길이 {dur:.1f}초 · 음량 {lufs} LUFS",
              f"- 걸린 시간(초): " + ", ".join(f"{k} {v:.0f}" for k, v in T.items()), "",
              "## 업로드 제목", up["title"], "", "## 설명란", "```", up["description"], "```", "",
              "## 쓴 원본 구간(받아쓰기 그대로)"] + [f"- {u['src']} {u['start']}~{u['end']}초: {u['text']}"
                                             for u in plan["_auto_used"]]
        if reasons:
            md += ["", "## qc 참고"] + [f"- {x}" for x in reasons]
        (dst / f"{item['slug']}_올릴글.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    else:
        (dst / f"{item['slug']}_불합격사유.txt").write_text("\n".join(reasons) + "\n\n" + txt, encoding="utf-8")
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("queue")
    ap.add_argument("--date", default=time.strftime("%Y-%m-%d"))
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default=str(ROOT / "out"))
    a = ap.parse_args()
    presets = load_presets()
    items = parse_queue(a.queue)
    only = {int(x) for x in a.only.split(",") if x}
    outroot = Path(a.out)
    recs = []
    tb = time.time()
    counters = {}
    for n, it in enumerate(items, 1):
        p = presets.get(it.get("channel", ""))
        ch = p["channel"] if p else it.get("channel")
        counters[ch] = counters.get(ch, 0) + 1
        if only and n not in only:
            continue
        print(f"\n=== {n}/{len(items)} [{it.get('channel')}] {it.get('title')}", flush=True)
        if not p:
            recs.append({"slug": f"#{n}", "channel": it.get("channel"), "pass": False, "reasons": ["프리셋 없음"]})
            continue
        t = time.time()
        try:
            rec = make_one(it, p, a.date, counters[ch], outroot)
        except Exception as e:
            rec = {"slug": f"{ch}_{counters[ch]:02d}", "channel": ch, "title_line": it.get("title"), "pass": False,
                   "reasons": [f"오류: {e}"], "time": {"합계": round(time.time() - t, 1)}}
            d = outroot / a.date / "_불합격"
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{rec['slug']}_불합격사유.txt").write_text(str(e), encoding="utf-8")
        recs.append(rec)
        print(("  통과" if rec["pass"] else "  불합격"), rec.get("time"), rec["reasons"][:3], flush=True)
    total = time.time() - tb
    rep = outroot / a.date / "batch_report.json"
    rep.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(rep.read_text(encoding="utf-8")) if rep.exists() else {"runs": []}
    old["runs"].append({"queue": a.queue, "started": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(tb)),
                        "total_sec": round(total, 1), "whisper_device": _MODEL.get("dev"), "items": recs})
    rep.write_text(json.dumps(old, ensure_ascii=False, indent=1), encoding="utf-8")
    ok = sum(r["pass"] for r in recs)
    print(f"\n끝: {ok}/{len(recs)} 통과, 전체 {total / 60:.1f}분 → {rep}")


if __name__ == "__main__":
    main()
