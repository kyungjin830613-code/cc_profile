#!/usr/bin/env python3
"""인스타 캐러셀 고정 틀 렌더러 (이슈랩 · 한장너머).

사용법:
    python3 render.py spec.json outdir

spec.json 한 개 = 게시물 한 개. 형식은 TEMPLATE_SPEC.md 참고.
출력: outdir/01.png ... outdir/NN.png, outdir/contact_sheet.png, outdir/caption.txt
글자 수 규칙(제목 20자, 본문 80자)이나 안전 여백(60px)을 넘으면 오류로 멈춘다.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT_BOLD = os.path.join(HERE, "fonts", "Pretendard-Bold.otf")
FONT_REG = os.path.join(HERE, "fonts", "Pretendard-Regular.otf")

W, H = 1080, 1350
SAFE = 60          # 최소 안전 여백 (이 안쪽에만 글자)
M = 84             # 실제 좌우 여백
TITLE_MAX = 20
BODY_MAX = 80

THEMES = {
    "issuelab": {
        "name": "이슈랩",
        "slides": 8,
        "bg": "#14213D",
        "text": "#FFFFFF",
        "sub": "#B9C0CF",      # 흰색을 낮춘 회색(보조 글자)
        "accent": "#FFC300",   # 강조색은 이것 하나만
        "card": "#2F3747",     # 양쪽 입장 회색 칸
        "card_line": "#4A5366",
        "logo_pos": "top-left",
        "order": ["cover", "text", "text", "number", "side", "side", "text", "sources"],
    },
    "hanjang": {
        "name": "한장너머",
        "slides": 7,
        "bg": "#FFF8EC",
        "text": "#3B2F2F",
        "sub": "#7A6A5F",
        "accent": "#2E9E5B",
        "card": "#FFFFFF",
        "card_line": "#E8DCC8",
        "logo_pos": "bottom-right",
        "order": ["cover", "text", "method", "method", "method", "compare", "cta"],
    },
}

_font_cache = {}


def font(bold, size):
    key = (bold, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)
    return _font_cache[key]


# ---------- 글자 처리 ----------

def plain(s):
    return s.replace("*", "")


def parse_marked(s):
    """'*강조*' 표시를 (글자, 강조여부) 목록으로."""
    out, acc = [], False
    for ch in s:
        if ch == "*":
            acc = not acc
            continue
        out.append((ch, acc))
    return out


def wrap(chars, fnt, maxw):
    """띄어쓰기 단위로 줄바꿈, 한 단어가 너무 길면 글자 단위로 자름."""
    words, cur = [], []
    for c in chars:
        if c[0] == "\n":
            if cur:
                words.append(cur)
            words.append("\n")
            cur = []
        elif c[0] == " ":
            if cur:
                words.append(cur)
            cur = []
        else:
            cur.append(c)
    if cur:
        words.append(cur)

    def width(seq):
        return fnt.getlength("".join(ch for ch, _ in seq))

    lines, line = [], []
    for w in words:
        if w == "\n":
            lines.append(line)
            line = []
            continue
        cand = line + ([(" ", False)] if line else []) + w
        if width(cand) <= maxw:
            line = cand
            continue
        if line:
            lines.append(line)
            line = []
        while width(w) > maxw:  # 긴 단어 자르기
            cut = len(w)
            while cut > 1 and width(w[:cut]) > maxw:
                cut -= 1
            lines.append(w[:cut])
            w = w[cut:]
        line = w
    if line:
        lines.append(line)
    return lines


def draw_lines(d, lines, x, y, fnt, color, accent, lh, align="left", maxw=None):
    for ln in lines:
        lx = x
        if align == "center" and maxw:
            lx = x + (maxw - fnt.getlength("".join(c for c, _ in ln))) / 2
        # 같은 색 글자끼리 묶어서 그림
        run, run_acc = "", None
        for ch, a in ln + [(None, None)]:
            if ch is None or (run and a != run_acc):
                if run:
                    d.text((lx, y), run, font=fnt, fill=accent if run_acc else color)
                    lx += fnt.getlength(run)
                run = ""
            if ch is not None:
                run += ch
                run_acc = a
        y += lh
    return y


def text_block(d, s, x, y, maxw, size, bold, color, accent, lh_ratio=1.42,
               max_h=None, min_size=None, align="left", dry=False):
    """글자 상자. max_h를 넘으면 min_size까지 줄이고, 그래도 넘으면 오류.
    dry=True면 그리지 않고 (끝 y, 높이)만 돌려준다."""
    chars = parse_marked(s)
    size_now = size
    while True:
        fnt = font(bold, size_now)
        lines = wrap(chars, fnt, maxw)
        lh = int(size_now * lh_ratio)
        h = lh * len(lines)
        if max_h is None or h <= max_h:
            break
        if min_size is None or size_now <= min_size:
            raise ValueError(f"글자가 상자를 넘침: '{plain(s)[:20]}…' ({h}px > {max_h}px)")
        size_now -= 2
    for ln in lines:
        lw = fnt.getlength("".join(c for c, _ in ln))
        lx = x + ((maxw - lw) / 2 if align == "center" else 0)
        if lx < SAFE or lx + lw > W - SAFE:
            raise ValueError(f"안전 여백 침범: '{plain(s)[:20]}…'")
    if dry:
        return y + h, h
    if y + h > H - SAFE:
        raise ValueError(f"아래 안전 여백 침범: '{plain(s)[:20]}…'")
    return draw_lines(d, lines, x, y, fnt, color, accent, lh, align, maxw), h


def rrect(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


# ---------- 공통 머리·꼬리 ----------

def chrome(d, th, idx, total):
    if th["logo_pos"] == "top-left":
        # 이슈랩: 왼쪽 위 로고, 오른쪽 위 장 번호
        d.rectangle((M, 74, M + 12, 106), fill=th["accent"])
        d.text((M + 24, 70), th["name"], font=font(True, 32), fill=th["text"])
        num = f"{idx}/{total}"
        f = font(False, 30)
        d.text((W - M - f.getlength(num), 72), num, font=f, fill=th["sub"])
    else:
        # 한장너머: 오른쪽 아래 로고(작게), 오른쪽 위 장 번호(옅게)
        f = font(True, 28)
        name = th["name"]
        lw = f.getlength(name)
        x = W - M - lw
        y = H - 64 - 30
        d.ellipse((x - 26, y + 9, x - 12, y + 23), fill=th["accent"])
        d.text((x, y), name, font=f, fill=th["text"])
        num = f"{idx}/{total}"
        f2 = font(False, 28)
        d.text((W - M - f2.getlength(num), 70), num, font=f2, fill=th["sub"])


def label(d, th, s, y=170):
    f = font(True, 34)
    d.text((M, y), s, font=f, fill=th["accent"])
    return y + 56


# ---------- 장 종류별 그리기 ----------

def check_len(sl, field, limit, idx):
    v = sl.get(field)
    if v is None:
        return
    if isinstance(v, list):
        n = sum(len(plain(x)) for x in v)
    else:
        n = len(plain(v).replace("\n", ""))
    if n > limit:
        raise ValueError(f"{idx}장 {field} {n}자 > {limit}자")


def body_block(d, th, sl, x, y, maxw, size, max_h, min_size=38, dry=False, align="left"):
    """본문: 글이면 한 덩어리, 목록이면 항목마다 강조색 표시 + 간격."""
    b = sl.get("body", "")
    if not b:
        return y, 0
    if not isinstance(b, list):
        return text_block(d, b, x, y, maxw, size, False, th["text"], th["accent"],
                          lh_ratio=1.55, max_h=max_h, min_size=min_size, align=align, dry=dry)
    gap = int(size * 0.75)
    for sz in range(size, min_size - 1, -2):
        tot = 0
        for it in b:
            _, h = text_block(d, it, x + 40, 0, maxw - 40, sz, False, th["text"], th["accent"],
                              lh_ratio=1.45, dry=True)
            tot += h + gap
        tot -= gap
        if tot <= max_h or sz <= min_size:
            break
    if tot > max_h:
        raise ValueError(f"본문 목록이 상자를 넘침 ({tot}px > {max_h}px)")
    if dry:
        return y + tot, tot
    y0 = y
    for it in b:
        d.rectangle((x, y + int(sz * 0.45), x + 14, y + int(sz * 0.45) + 14), fill=th["accent"])
        y, _ = text_block(d, it, x + 40, y, maxw - 40, sz, False, th["text"], th["accent"],
                          lh_ratio=1.45)
        y += gap
    return y - gap, y - gap - y0


def body_text(sl):
    b = sl.get("body", "")
    if isinstance(b, list):
        return "\n".join("· " + x for x in b)
    return b


def s_cover(d, th, sl, acct):
    maxw = W - 2 * M
    if acct == "issuelab":
        y = 400
        if sl.get("date"):
            d.text((M, y), sl["date"], font=font(True, 40), fill=th["accent"])
            y += 84
        y, _ = text_block(d, sl["title"], M, y, maxw, 124, True, th["text"], th["accent"],
                          lh_ratio=1.25, max_h=520, min_size=90)
        y += 40
        d.rectangle((M, y, M + 120, y + 8), fill=th["accent"])
        y += 50
        if sl.get("body"):
            text_block(d, body_text(sl), M, y, maxw, 46, False, th["sub"], th["accent"],
                       max_h=H - 200 - y, min_size=38)
        f = font(True, 34)
        s = sl.get("swipe", "넘겨서 1분 정리  →")
        d.text((W - M - f.getlength(s), H - 140), s, font=f, fill=th["text"])
    else:
        y = 330
        if sl.get("kicker"):
            f = font(True, 36)
            kw = f.getlength(sl["kicker"])
            rrect(d, (M, y, M + kw + 48, y + 66), 33, fill=th["accent"])
            d.text((M + 24, y + 11), sl["kicker"], font=f, fill="#FFFFFF")
            y += 120
        big = sl.get("big", "")
        fb = font(True, 190)
        while fb.getlength(big) > maxw and fb.size > 100:
            fb = font(True, fb.size - 6)
        d.text((M - 6, y), big, font=fb, fill=th["accent"])
        y += int(fb.size * 1.25)
        y, _ = text_block(d, sl["title"], M, y, maxw, 92, True, th["text"], th["accent"],
                          lh_ratio=1.3, max_h=340, min_size=66)
        y += 44
        if sl.get("body"):
            text_block(d, body_text(sl), M, y, maxw, 46, False, th["sub"], th["accent"],
                       max_h=H - 190 - y, min_size=36)


def s_text(d, th, sl, acct):
    maxw = W - 2 * M
    top, bottom = 150, H - (210 if acct == "hanjang" else 170)
    if sl.get("note"):
        bottom -= 60
    # 먼저 높이를 재서 세로 가운데에 놓는다(위쪽으로 살짝 치우침)
    _, th_h = text_block(d, sl["title"], M, 0, maxw, 80, True, th["text"], th["accent"],
                         lh_ratio=1.28, max_h=300, min_size=64, dry=True)
    _, bh = body_block(d, th, sl, M, 0, maxw, 54, max_h=600, dry=True)
    total = 56 + 10 + th_h + 30 + 6 + 60 + bh
    y = top + max(0, int((bottom - top - total) * 0.4))
    y = label(d, th, sl.get("label", ""), y)
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 80, True, th["text"], th["accent"],
                      lh_ratio=1.28, max_h=300, min_size=64)
    y += 30
    d.rectangle((M, y, M + 80, y + 6), fill=th["accent"])
    y += 60
    body_block(d, th, sl, M, y, maxw, 54, max_h=bottom - y)
    if sl.get("note"):
        text_block(d, sl["note"], M, H - 130 - (60 if acct == "hanjang" else 0), maxw, 28, False,
                   th["sub"], th["accent"], max_h=80, min_size=24)


def s_number(d, th, sl, acct):
    maxw = W - 2 * M
    y = label(d, th, sl.get("label", ""))
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 64, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=260, min_size=54)
    big, unit = sl["big"], sl.get("unit", "")
    fb, fu = font(True, 250), font(True, 80)
    while fb.getlength(big) + fu.getlength(unit) + 20 > maxw:
        fb = font(True, fb.size - 10)
    by = 540
    d.text((M - 8, by), big, font=fb, fill=th["accent"])
    bx = M - 8 + fb.getlength(big) + 16
    asc_b = fb.getmetrics()[0]
    asc_u = fu.getmetrics()[0]
    d.text((bx, by + asc_b - asc_u), unit, font=fu, fill=th["accent"])
    y = by + int(fb.size * 1.2) + 30
    text_block(d, body_text(sl), M, y, maxw, 50, False, th["text"], th["accent"],
               lh_ratio=1.5, max_h=H - 170 - y, min_size=38)
    if sl.get("note"):
        text_block(d, sl["note"], M, H - 130, maxw, 28, False, th["sub"], th["accent"],
                   max_h=70, min_size=24)


def s_side(d, th, sl, acct):
    """찬성/반대 장: 두 장 모두 같은 위치·같은 크기의 회색 칸."""
    maxw = W - 2 * M
    # 위쪽 두 칸 표시(같은 크기). 지금 장만 밝게.
    side = sl.get("side", "for")
    names = sl.get("side_names", ["찬성 쪽", "반대 쪽"])
    pw = (maxw - 20) / 2
    for i, nm in enumerate(names):
        x0 = M + i * (pw + 20)
        on = (i == 0 and side == "for") or (i == 1 and side == "against")
        rrect(d, (x0, 160, x0 + pw, 236), 38,
              fill=th["card"] if on else None, outline=th["card_line"], width=3)
        f = font(True, 34)
        d.text((x0 + (pw - f.getlength(nm)) / 2, 176), nm, font=f,
               fill=th["text"] if on else th["sub"])
    # 큰 회색 칸 (고정 좌표)
    box = (M, 290, W - M, 1150)
    rrect(d, box, 28, fill=th["card"], outline=th["card_line"], width=2)
    ix, iw = M + 56, maxw - 112
    _, t_h = text_block(d, sl["title"], ix, 0, iw, 66, True, th["text"], th["accent"],
                        lh_ratio=1.3, max_h=260, min_size=54, dry=True)
    _, b_h = body_block(d, th, sl, ix, 0, iw, 50, max_h=520, dry=True)
    total = (70 if sl.get("who") else 0) + t_h + 50 + b_h
    y = box[1] + max(60, int((box[3] - box[1] - total) * 0.42))
    if sl.get("who"):
        d.text((ix, y), sl["who"], font=font(True, 34), fill=th["sub"])
        y += 70
    y, _ = text_block(d, sl["title"], ix, y, iw, 66, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=260, min_size=54)
    y += 50
    body_block(d, th, sl, ix, y, iw, 50, max_h=box[3] - 40 - y)
    if sl.get("note"):
        text_block(d, sl["note"], M, 1210, maxw, 28, False, th["sub"], th["accent"],
                   max_h=70, min_size=24)


def s_sources(d, th, sl, acct):
    maxw = W - 2 * M
    y = label(d, th, sl.get("label", "출처"))
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 64, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=200, min_size=54)
    y += 40
    for it in sl["items"]:
        d.rectangle((M, y + 14, M + 8, y + 42), fill=th["accent"])
        y, _ = text_block(d, it, M + 30, y, maxw - 30, 36, False, th["text"], th["accent"],
                          lh_ratio=1.45, max_h=200, min_size=28)
        y += 34
    if sl.get("question"):
        y += 50
        y, _ = text_block(d, sl["question"], M, y, maxw, 44, True, th["text"], th["accent"],
                          lh_ratio=1.4, max_h=140, min_size=34)
    # CTA 상자
    cta = sl.get("cta", "")
    if cta:
        box = (M, H - 250, W - M, H - 120)
        if y > box[1] - 20:
            raise ValueError("출처 장: 목록이 CTA 상자와 겹침")
        rrect(d, box, 24, outline=th["accent"], width=4)
        text_block(d, cta, M + 40, box[1] + 38, maxw - 80, 38, True, th["text"], th["accent"],
                   max_h=90, min_size=30, align="center")


def s_method(d, th, sl, acct):
    maxw = W - 2 * M
    card_h = 560
    _, t_h = text_block(d, sl["title"], M, 0, maxw, 76, True, th["text"], th["accent"],
                        lh_ratio=1.3, max_h=200, min_size=58, dry=True)
    _, b_h = body_block(d, th, sl, M, 0, maxw, 52, max_h=200, dry=True)
    total = 56 + 10 + t_h + 50 + card_h + 60 + b_h
    y = 150 + max(0, int((H - 220 - 150 - total) * 0.45))
    y = label(d, th, sl.get("label", ""), y)
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 76, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=200, min_size=58)
    y += 50
    card = (M, y, W - M, y + card_h)
    rrect(d, card, 32, fill=th["card"], outline=th["card_line"], width=3)
    if sl.get("image"):
        img = Image.open(sl["image"]).convert("RGB")
        cw, ch = card[2] - card[0] - 40, card[3] - card[1] - 40
        img.thumbnail((cw, ch))
        d._image.paste(img, (int(card[0] + 20 + (cw - img.width) / 2),
                             int(card[1] + 20 + (ch - img.height) / 2)))
    else:
        # 직접 만든 그래픽: 숫자 배지
        cx0, cy0 = card[0], card[1]
        if sl.get("stat_label"):
            f = font(True, 42)
            s_ = sl["stat_label"]
            d.text((cx0 + (maxw - f.getlength(s_)) / 2, cy0 + 100), s_, font=f, fill=th["sub"])
        big = sl.get("stat", "")
        fb = font(True, 170)
        while fb.getlength(big) > maxw - 80:
            fb = font(True, fb.size - 6)
        d.text((cx0 + (maxw - fb.getlength(big)) / 2, cy0 + 180), big, font=fb, fill=th["accent"])
        if sl.get("stat_note"):
            text_block(d, sl["stat_note"], cx0 + 40, cy0 + 440, maxw - 80, 34, False,
                       th["sub"], th["accent"], max_h=90, min_size=26, align="center")
    y = card[3] + 60
    body_block(d, th, sl, M, y, maxw, 52, max_h=H - 170 - y)


def s_compare(d, th, sl, acct):
    maxw = W - 2 * M
    y = label(d, th, sl.get("label", ""), 230)
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 76, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=200, min_size=58)
    y += 90
    bars = sl["bars"]
    vmax = max(b["value"] for b in bars)
    for b in bars:
        d.text((M, y), b["name"], font=font(True, 44), fill=th["text"])
        y += 76
        w = max(40, int(maxw * b["value"] / vmax))
        col = th["accent"] if b.get("accent") else "#CDBFA8"
        rrect(d, (M, y, M + w, y + 100), 18, fill=col)
        vt = b["label"]
        f = font(True, 46)
        if w - f.getlength(vt) - 48 > 0:
            d.text((M + w - f.getlength(vt) - 30, y + 22), vt, font=f,
                   fill="#FFFFFF" if b.get("accent") else th["text"])
        else:
            d.text((M + w + 24, y + 22), vt, font=f, fill=th["text"])
        y += 160
    y += 20
    body_block(d, th, sl, M, y, maxw, 48, max_h=H - 230 - y)
    if sl.get("note"):
        text_block(d, sl["note"], M, H - 170, maxw - 220, 26, False, th["sub"], th["accent"],
                   max_h=70, min_size=22)


def s_cta(d, th, sl, acct):
    maxw = W - 2 * M
    y = label(d, th, sl.get("label", ""), 230)
    y, _ = text_block(d, sl["title"], M, y + 10, maxw, 72, True, th["text"], th["accent"],
                      lh_ratio=1.3, max_h=220, min_size=60)
    y += 70
    # 댓글 말풍선
    kw = sl["keyword"]
    f = font(True, 110)
    bw = f.getlength(kw) + 160
    bx0 = (W - bw) / 2
    bubble = (bx0, y, bx0 + bw, y + 210)
    rrect(d, bubble, 105, fill=th["accent"])
    d.polygon([(bx0 + 90, bubble[3] - 4), (bx0 + 150, bubble[3] - 4), (bx0 + 80, bubble[3] + 50)],
              fill=th["accent"])
    d.text((bx0 + 80, y + 38), kw, font=f, fill="#FFFFFF")
    y = bubble[3] + 110
    y, _ = text_block(d, body_text(sl), M, y, maxw, 50, False, th["text"], th["accent"],
                      lh_ratio=1.5, max_h=320, min_size=38, align="center")
    if sl.get("save"):
        y += 30
        text_block(d, sl["save"], M, y, maxw, 40, True, th["accent"], th["accent"],
                   max_h=120, min_size=32, align="center")
    if sl.get("note"):
        text_block(d, sl["note"], M, H - 170, maxw - 220, 26, False, th["sub"], th["accent"],
                   max_h=70, min_size=22)


DRAW = {"cover": s_cover, "text": s_text, "number": s_number, "side": s_side,
        "sources": s_sources, "method": s_method, "compare": s_compare, "cta": s_cta}


def contact_sheet(paths, out, cols=4):
    tw = 360
    th_ = int(tw * H / W)
    gap = 20
    rows = (len(paths) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * gap, rows * th_ + (rows + 1) * gap), "#DDDDDD")
    for i, p in enumerate(paths):
        im = Image.open(p).resize((tw, th_), Image.LANCZOS)
        r, c = divmod(i, cols)
        sheet.paste(im, (gap + c * (tw + gap), gap + r * (th_ + gap)))
    sheet.save(out)


def render(spec_path, outdir):
    with open(spec_path, encoding="utf-8") as f:
        spec = json.load(f)
    acct = spec["account"]
    th = THEMES[acct]
    slides = spec["slides"]
    if len(slides) != th["slides"]:
        raise ValueError(f"{th['name']}은 {th['slides']}장 고정 (지금 {len(slides)}장)")
    for i, (sl, want) in enumerate(zip(slides, th["order"]), 1):
        if sl["kind"] != want:
            raise ValueError(f"{i}장 종류는 '{want}'여야 함 (지금 '{sl['kind']}')")
        check_len(sl, "title", TITLE_MAX, i)
        check_len(sl, "body", BODY_MAX, i)
    os.makedirs(outdir, exist_ok=True)
    paths = []
    for i, sl in enumerate(slides, 1):
        im = Image.new("RGB", (W, H), th["bg"])
        d = ImageDraw.Draw(im)
        chrome(d, th, i, len(slides))
        DRAW[sl["kind"]](d, th, sl, acct)
        p = os.path.join(outdir, f"{i:02d}.png")
        im.save(p)
        paths.append(p)
    contact_sheet(paths, os.path.join(outdir, "contact_sheet.png"))
    if spec.get("caption"):
        with open(os.path.join(outdir, "caption.txt"), "w", encoding="utf-8") as f:
            f.write(spec["caption"].rstrip() + "\n")
    print(f"완료: {outdir} ({len(paths)}장 + contact_sheet.png)")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("사용법: python3 render.py spec.json outdir")
        sys.exit(1)
    try:
        render(sys.argv[1], sys.argv[2])
    except ValueError as e:
        print("오류:", e)
        sys.exit(2)
