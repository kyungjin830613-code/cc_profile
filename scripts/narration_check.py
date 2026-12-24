#!/usr/bin/env python3
"""내레이션 귀 검사 (12-24, 리야)

영상/음성을 Whisper로 다시 받아 적어서, 사람이 듣는 문제를 숫자로 잡는다.
  1. 늘어짐: 문장 안 단어 사이 쉼이 0.7초 넘음, 문장 사이 쉼이 1.5초 넘음
  2. 속도 들쭉날쭉: 문장별 말 속도(공백 뺀 글자/초)가 전체 중앙값의 ±15% 밖
  3. 발음: 대본 문장과 받아 적은 문장의 글자 차이율(CER)이 15% 넘음
     (TTS가 숫자·영어·어려운 낱말을 잘못 읽으면 Whisper도 다르게 적는다)
  4. 자막 싱크(SRT가 있을 때): 자막 시작이 실제 말 시작보다 0.1초 넘게 빠르거나 0.2초 넘게 늦음

사용:
  python narration_check.py 영상.mp4 --script 대본.txt [--srt 자막.srt] [--model small] [--out 결과.md]
대본.txt: 내레이션 문장만, 한 줄에 한 문장(장면 표시·괄호 없이).
"""
import argparse, difflib, json, re, statistics, subprocess, sys, tempfile, os


def nospace(s):
    return re.sub(r"[\s\.,!?…·'\"“”‘’()\-:;~]", "", s)


def cer(a, b):
    a, b = nospace(a), nospace(b)
    if not a:
        return 0.0
    sm = difflib.SequenceMatcher(None, a, b)
    same = sum(m.size for m in sm.get_matching_blocks())
    return 1 - same / max(len(a), len(b))


def worddiff(script, heard):
    """대본과 받아 적은 글에서 뜻이 달라진 낱말(띄어쓰기·숫자 표기 차이는 무시)"""
    a = re.findall(r"[가-힣A-Za-z0-9]+", script)
    b = re.findall(r"[가-힣A-Za-z0-9]+", heard)
    out = []
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            continue
        x, y = "".join(a[i1:i2]), "".join(b[j1:j2])
        if x == y or not x:
            continue
        if re.search(r"\d", x + y):  # 70만 ↔ 칠십만, 3 ↔ 세 같은 표기 차이는 넘김
            continue
        if difflib.SequenceMatcher(None, x, y).ratio() >= 0.85 and len(x) > 4:
            continue
        out.append(f"{x}→{y or '(없음)'}")
    return out


def srt_starts(path):
    txt = open(path, encoding="utf-8-sig").read()
    out = []
    for m in re.finditer(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n(.+?)(?:\n\n|\Z)", txt, re.S):
        h, mi, s, ms = map(int, m.group(1, 2, 3, 4))
        out.append((h * 3600 + mi * 60 + s + ms / 1000, m.group(9).replace("\n", " ").strip()))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("media")
    ap.add_argument("--script")
    ap.add_argument("--srt")
    ap.add_argument("--model", default="small")
    ap.add_argument("--out")
    ap.add_argument("--alias", help="같은 소리 목록 파일: 줄마다 '받아쓰기=대본' (예: 고란이=고라니). 받아 적은 글을 비교 전에 바꾼다")
    a = ap.parse_args()
    aliases = []
    if a.alias:
        for l in open(a.alias, encoding="utf-8-sig"):
            if "=" in l and not l.lstrip().startswith("#"):
                x, y = l.strip().split("=", 1)
                aliases.append((x.strip(), y.strip()))

    from faster_whisper import WhisperModel
    wav = os.path.join(tempfile.mkdtemp(), "a.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.media, "-ac", "1", "-ar", "16000", wav], check=True)
    import wave, numpy as np
    with wave.open(wav) as wf:
        audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    segs, _ = model.transcribe(audio, language="ko", word_timestamps=True, vad_filter=False, beam_size=5)
    words = [w for s in segs for w in (s.words or [])]
    for w in words:
        for x, y in aliases:
            if x in w.word:
                w.word = w.word.replace(x, y)
    if not words:
        sys.exit("받아 적은 말이 없습니다")
    total_dur = words[-1].end - words[0].start
    heard = "".join(w.word for w in words)
    total_rate = len(nospace(heard)) / total_dur * 60

    # 대본 문장에 단어 묶기: 글자 누적 길이로 정렬
    lines = []
    if a.script:
        lines = [l.strip() for l in open(a.script, encoding="utf-8-sig") if l.strip()]
    sents = []
    if lines:
        script_all = "".join(nospace(l) for l in lines)
        heard_all = "".join(nospace(w.word) for w in words)
        sm = difflib.SequenceMatcher(None, script_all, heard_all, autojunk=False)
        # 대본 글자 위치 -> 받아적기 글자 위치
        mapping = {}
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                mapping[blk.a + k] = blk.b + k
        # 받아적기 글자 위치 -> 단어 번호
        char2word = []
        for i, w in enumerate(words):
            char2word += [i] * len(nospace(w.word))
        pos = 0
        for l in lines:
            n = len(nospace(l))
            idx = [mapping[p] for p in range(pos, pos + n) if p in mapping]
            pos += n
            if not idx:
                sents.append((l, None, None, ""))
                continue
            w0, w1 = char2word[min(idx[0], len(char2word) - 1)], char2word[min(idx[-1], len(char2word) - 1)]
            sents.append((l, w0, w1, "".join(words[k].word for k in range(w0, w1 + 1)).strip()))

    rates, rows, problems = [], [], {"늘어짐": 0, "속도": 0, "발음": 0, "싱크": 0, "빠짐": 0}
    for l, w0, w1, h in sents:
        if w0 is None:
            rows.append((l, "-", "-", "-", "-", "대본 문장이 소리에 없음"))
            problems["빠짐"] += 1
            continue
        st, en = words[w0].start, words[w1].end
        dur = max(en - st, 0.01)
        r = len(nospace(l)) / dur
        rates.append(r)
        gaps = [words[k + 1].start - words[k].end for k in range(w0, w1)]
        rows.append([l, st, en, r, max(gaps) if gaps else 0, h])
    med = statistics.median(rates) if rates else 0
    report = []
    prev_end = None
    for row in rows:
        if row[1] == "-":
            report.append(f"| - | {row[0][:30]} | - | - | - | ❌ 빠짐 |")
            continue
        l, st, en, r, maxgap, h = row
        flags = []
        if maxgap > 0.7:
            flags.append(f"늘어짐(문장 안 쉼 {maxgap:.1f}초)"); problems["늘어짐"] += 1
        if prev_end is not None and st - prev_end > 1.5:
            flags.append(f"늘어짐(문장 사이 {st - prev_end:.1f}초)"); problems["늘어짐"] += 1
        if med and abs(r - med) / med > 0.15:
            flags.append("빠름" if r > med else "느림"); problems["속도"] += 1
        c = cer(l, h)
        diffs = worddiff(l, h)
        if c > 0.15 or diffs:
            flags.append(f"발음 확인({', '.join(diffs[:4]) or h[:30]})"); problems["발음"] += 1
        prev_end = en
        report.append(f"| {st:6.1f} | {l[:30]} | {r * 60:.0f} | {maxgap:.2f} | {c:.0%} | {'❌ ' + ', '.join(flags) if flags else '✅'} |")

    sync = []
    if a.srt:
        for t, text in srt_starts(a.srt):
            # 가장 가까운 단어 시작
            near = min(words, key=lambda w: abs(w.start - t))
            d = t - near.start
            if d < -0.1 or d > 0.2:
                sync.append(f"| {t:6.1f} | {text[:24]} | {d:+.2f}초 |")
                problems["싱크"] += 1

    ok = all(v == 0 for v in problems.values())
    md = [f"# 내레이션 귀 검사: {os.path.basename(a.media)}", "",
          f"- 판정: **{'통과' if ok else '불합격'}**",
          f"- 전체 말 속도: {total_rate:.0f}자/분 (문장별 중앙 {med * 60:.0f}자/분)",
          f"- 문제 수: " + ", ".join(f"{k} {v}" for k, v in problems.items()), "",
          "| 시각 | 문장 | 자/분 | 최대 쉼 | 글자 차이 | 판정 |", "|---|---|---|---|---|---|", *report]
    if a.srt:
        md += ["", "## 자막 싱크 어긋남", "| 자막 시각 | 자막 | 말 시작과 차이 |", "|---|---|---|", *(sync or ["| - | 없음 | - |"])]
    md += ["", "## 받아 적은 전체 글", heard.strip()]
    text = "\n".join(md)
    if a.out:
        open(a.out, "w", encoding="utf-8").write(text)
    sys.stdout.buffer.write((text + "\n").encode("utf-8", "replace"))  # Windows cp949 콘솔에서 ❌ 때문에 죽지 않게


if __name__ == "__main__":
    main()
