#!/usr/bin/env python3
"""한국바라기 썸네일 고정 틀 도구 v2 (12-24, 리야)

사장님 원문(12-24): "리아야, 한국바라기 요즘 최근 영상 보니까 썸네일이 맨 윗칸에 글씨가 너무 작고 그리고 후킹이 너무 약하다니까. 뭔가 영상 30초 안에 나오는 문구로 좀 강한 후킹 좀 넣어봐. 썸네일. 그리고 썸네일 템플릿하고 프리셋 적용시키려니까 뭐 글씨도 계속 틀리고 글씨 크기도 틀리고."

왜 v2인가
- v1(kjb_style.py)은 글자가 길면 글씨를 '줄여서' 넣었다 → 윗줄이 작아짐. 픽셀링 프리셋도 편마다 글꼴·크기가 달랐다.
- v2는 글씨를 절대 줄이지 않는다. 크기는 고정, 대신 글자 수를 제한한다. 넘치면 만들지 않고 오류를 낸다(문구를 줄여야 함).
- 윗줄은 영상 첫 30초 안에 실제로 나오는 말이어야 한다(--first30 파일로 검사).
- 그림에는 글자를 넣지 않고(픽셀링·제미나이 그림은 글자 없는 배경만), 글자는 항상 이 도구로만 얹는다.

고정 규격 (1280x720, 글꼴 검은고딕 Black Han Sans 하나)
- 윗줄: 연두 #64F555, 테두리 검정 10px, 글씨 높이 약 125~150px, 폭 1180~1240px로 꽉 채움. 따옴표 포함, 따옴표·문장부호 뺀 글자 4~11자.
- 아래 검정 띠(높이 170px, 불투명 85%): 1줄 흰색 60px(최대 16자), 2줄 노랑 #FFFF1E 72px(최대 14자). 공백 포함 아님(공백 빼고 셈).
- 말풍선 최대 2개(흰 타원, 34px), 오른쪽 아래 재생시간 자리(가로 1100~1280, 세로 640~720)는 띠 위 글자만 허용.

사용
  python kjb_fixed.py 배경.png 결과.jpg --top '"이제 이거 없인 못 타요!"' --l1 '테슬라 몰던 독일 유튜버' --l2 '기아차 타보더니 태세전환' \
      [--first30 첫30초_자막.txt] [--bubble '?!' 60 230] [--bubble '이게 한국차라고?!' 860 180] [--font 글꼴.ttf]
  한국찐반응 틀(12-24 밤): --ref (아래 두 줄 각 22자까지 가로 꽉 차게, 흰 60~74px·노랑 64~80px, 띠 대신 그늘)
      [--circle X Y 반지름] [--mark '?!!' X Y] [--shift 60]
"""
import argparse, difflib, os, re, sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
K = (0, 0, 0)
GREEN, WHITE, YELLOW = (100, 245, 85), (255, 255, 255), (255, 255, 30)
DEFAULT_FONTS = [
    os.path.expanduser("~/.fonts/BlackHanSans-Regular.ttf"),
    "C:/Windows/Fonts/BlackHanSans-Regular.ttf",
    "D:/롱폼생성기/fonts/BlackHanSans-Regular.ttf",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "BlackHanSans-Regular.ttf"),
]


def core(t):
    return re.sub(r"[\s\"'“”‘’!?.,…~·]", "", t)


def die(msg):
    sys.exit("만들지 않음: " + msg)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("bg"); ap.add_argument("out")
    ap.add_argument("--top", required=True); ap.add_argument("--l1", required=True); ap.add_argument("--l2", required=True)
    ap.add_argument("--first30"); ap.add_argument("--font")
    ap.add_argument("--bubble", nargs=3, action="append", default=[])
    # (12-24 밤) 한국찐반응 틀: 아래 두 줄을 가로 꽉 차게(띠 대신 아래 그늘), 빨간 동그라미, '?!' 표시
    ap.add_argument("--ref", action="store_true")
    ap.add_argument("--circle", nargs=3, type=int, action="append", default=[])  # x y 반지름
    ap.add_argument("--mark", nargs=3, action="append", default=[])  # 글자 x y (노랑 외곽선 글자)
    ap.add_argument("--shift", type=int, default=0)  # 그림을 아래로 내림(얼굴이 윗줄에 덜 가리게)
    a = ap.parse_args()
    # 검은고딕에 없는 글자(가운뎃점 등)는 바꿔 넣는다(빈칸으로 찍히는 문제)
    for k in ("top", "l1", "l2"):
        setattr(a, k, getattr(a, k).replace("·", ", ").replace("ㆍ", ", "))

    font = a.font or next((f for f in DEFAULT_FONTS if os.path.exists(f)), None)
    if not font:
        die("검은고딕 글꼴 파일이 없습니다 (--font)")

    n_top, n1, n2 = len(core(a.top)), len(core(a.l1)), len(core(a.l2))
    if not 4 <= n_top <= 11:
        die(f"윗줄 글자 {n_top}자 (4~11자만). 더 짧고 센 말로 바꾸세요")
    lim1, lim2 = (22, 22) if a.ref else (16, 14)
    if n1 > lim1:
        die(f"흰 줄 {n1}자 ({lim1}자 이하)")
    if n2 > lim2:
        die(f"노랑 줄 {n2}자 ({lim2}자 이하)")
    if a.first30:
        said = core(open(a.first30, encoding="utf-8-sig").read())
        t = core(a.top)
        best = max((difflib.SequenceMatcher(None, t, said[i:i + len(t)]).ratio()
                    for i in range(max(1, len(said) - len(t) + 1))), default=0)
        if best < 0.8:
            die(f"윗줄이 첫 30초 자막에 없습니다(일치 {best:.0%}). 첫 30초에 실제로 나오는 말로 바꾸세요")

    im = Image.open(a.bg).convert("RGB")
    r = max(W / im.width, H / im.height)
    im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1))
    x, y = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((x, y, x + W, y + H))
    if a.shift:
        from PIL import ImageFilter
        top = im.crop((0, 0, W, a.shift)).resize((W, a.shift)).filter(ImageFilter.GaussianBlur(12))
        im2 = Image.new("RGB", (W, H)); im2.paste(im, (0, a.shift)); im2.paste(top, (0, 0)); im = im2

    band_h = 170
    if a.ref:
        # 위·아래 그늘(글자 읽힘), 띠는 쓰지 않음
        g = Image.new("L", (1, H))
        for yy in range(H):
            t = max(0.0, (yy - (H - 230)) / 230) if yy > H - 230 else 0.0
            u_ = max(0.0, (180 - yy) / 180) if yy < 180 else 0.0
            g.putpixel((0, yy), int(255 * min(1.0, max(t * 1.15, u_ * 0.75))))
        im.paste(Image.new("RGB", (W, H), K), (0, 0), g.resize((W, H)))
    else:
        band = Image.new("RGBA", (W, band_h), (0, 0, 0, 217))
        im.paste(band, (0, H - band_h), band)
    d = ImageDraw.Draw(im)
    for cx_, cy_, rr in a.circle[:1]:
        d.ellipse((cx_ - rr, cy_ - rr, cx_ + rr, cy_ + rr), outline=(235, 20, 20), width=9)

    def draw(t, cx, cy, f, col, st):
        b = d.textbbox((0, 0), t, font=f, stroke_width=st)
        w, h = b[2] - b[0], b[3] - b[1]
        xy = (cx - w // 2 - b[0], cy - h // 2 - b[1])
        d.text(xy, t, font=f, fill=K, stroke_width=st, stroke_fill=K)
        d.text(xy, t, font=f, fill=col)
        return w, h

    # 윗줄: 폭 1180~1240 안에서 가장 크게(글씨 높이 상한 150px)
    size = 200
    while size > 100:
        f = ImageFont.truetype(font, size)
        b = d.textbbox((0, 0), a.top, font=f, stroke_width=10)
        if b[2] - b[0] <= 1240 and b[3] - b[1] <= 150:
            break
        size -= 2
    tw, th = draw(a.top, W // 2, 14 + 75, f, GREEN, 10)
    if th < 110:
        die(f"윗줄 글씨 높이가 {th}px로 작습니다(110px 이상). 문구를 줄이세요")

    if a.ref:
        def fit(t, mx, mn):
            sz = mx
            while sz > mn:
                ff = ImageFont.truetype(font, sz)
                b = d.textbbox((0, 0), t, font=ff, stroke_width=7)
                if b[2] - b[0] <= 1240:
                    return ff, sz
                sz -= 1
            die(f"'{t}' 글씨가 {mn}px 아래로 작아집니다. 글자를 줄이세요")
        f1, s1 = fit(a.l1, 74, 60); f2, s2 = fit(a.l2, 80, 64)
        draw(a.l1, W // 2, H - 128, f1, WHITE, 7)
        draw(a.l2, W // 2, H - 48, f2, YELLOW, 7)
        print(f"아래 줄 글씨 크기: 흰 {s1}px / 노랑 {s2}px")
    else:
        draw(a.l1, W // 2, H - band_h + 48, ImageFont.truetype(font, 60), WHITE, 5)
        w2, _ = draw(a.l2, W // 2, H - 50, ImageFont.truetype(font, 72), YELLOW, 5)
        if w2 > 1240:
            die("노랑 줄이 화면 폭을 넘습니다. 글자를 줄이세요")
    for t, mx_, my_ in a.mark[:3]:
        d.text((int(mx_), int(my_)), t, font=ImageFont.truetype(font, 46), fill=YELLOW, stroke_width=5, stroke_fill=K)

    for t, bx, by in a.bubble[:2]:
        bx, by = int(bx), int(by)
        f = ImageFont.truetype(font, 34)
        b = d.textbbox((0, 0), t, font=f)
        tw_, th_ = b[2] - b[0], b[3] - b[1]
        # (12-25) 예전엔 타원 폭=글자 폭+36이라 첫 글자·느낌표가 타원 테두리에 닿아 '동'이 '롱'처럼 보였다.
        # 글자 상자가 타원 안에 완전히 들어가도록 (0.5/1.22)^2+(0.5/1.85)^2 < 1 비율로 키운다.
        w, h = int(tw_ * 1.22) + 40, int(th_ * 1.85) + 28
        d.ellipse((bx, by, bx + w, by + h), fill="white", outline="black", width=3)
        d.polygon([(bx + w * .35, by + h - 3), (bx + w * .25, by + h + 18), (bx + w * .5, by + h - 5)], fill="white")
        d.line([(bx + w * .35, by + h - 2), (bx + w * .25, by + h + 18), (bx + w * .5, by + h - 4)], fill="black", width=3)
        d.text((bx + (w - tw_) // 2 - b[0], by + (h - th_) // 2 - b[1]), t, font=f, fill="black")
        if bx < 0 or by < 0 or bx + w > W or by + h + 18 > H:
            die(f"말풍선 '{t}'이 화면 밖으로 나갑니다(x {bx}~{bx + w}, y {by}~{by + h})")

    im.save(a.out, quality=92)
    print(f"완료: {a.out} (윗줄 {n_top}자·글씨 높이 {th}px·폭 {tw}px / 흰 줄 {n1}자 / 노랑 줄 {n2}자)")


if __name__ == "__main__":
    main()
