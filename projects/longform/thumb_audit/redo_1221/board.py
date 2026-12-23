import sys, os, shutil
from PIL import Image, ImageDraw, ImageFont
F = 'D:/riya/썸네일교체/tools/Pretendard-Black.otf'
def board(title, items, out):
    cw, ch = 720, 405; cols = 3; rows = (len(items) + cols - 1) // cols
    sw, sh = 360, 203; W = max(cols * cw, len(items) * sw)
    H = 70 + rows * (ch + 50) + 60 + sh + 50
    S = Image.new('RGB', (W, H), (245, 245, 245)); d = ImageDraw.Draw(S)
    d.text((16, 14), title, font=ImageFont.truetype(F, 36), fill=(20, 20, 20))
    f = ImageFont.truetype(F, 26)
    for i, (lab, p) in enumerate(items):
        x, y = (i % cols) * cw, 70 + (i // cols) * (ch + 50)
        S.paste(Image.open(p).convert('RGB').resize((cw - 10, ch - 6), Image.LANCZOS), (x + 5, y))
        d.text((x + 8, y + ch - 2), lab, font=f, fill=(200, 30, 30) if lab.startswith('새') else (30, 30, 30))
    y = 70 + rows * (ch + 50) + 10
    d.text((16, y), '휴대폰 크기(360px) 한 줄', font=f, fill=(30, 30, 30)); y += 44
    for i, (lab, p) in enumerate(items):
        S.paste(Image.open(p).convert('RGB').resize((sw - 6, sh), Image.LANCZOS), (i * sw + 3, y))
    S.save(out, quality=82); print(out, os.path.getsize(out))
R = 'D:/riya/썸네일점검/'; N = 'D:/riya/썸네일교체/'
board('세계가 고른 한국 — 썸네일 통일 (기준 1·2편 / 새 6~9편, 12-21)', [
 ('기준 1편 김치', R + '세계가고른한국/2026-12-09_slVs9kv3jJI.jpg'), ('기준 2편 K드라마', R + '세계가고른한국/2026-12-13_9GWBrXaBcCY.jpg'),
 ('새 6편 천 년 종이', N + '세계가고른한국/6편_한지_썸네일_통일.jpg'), ('새 7편 박물관 (12-21 19:00)', N + '세계가고른한국/7편_박물관_썸네일_통일.jpg'),
 ('새 8편 아시아나 (12-22)', N + '세계가고른한국/8편_아시아나_썸네일_통일.jpg'), ('새 9편 K에브리싱 (12-23)', N + '세계가고른한국/9편_K에브리싱_썸네일_통일.jpg')],
 N + '세계가고른한국/비교판_세계가고른한국.jpg')
board('반한세계 — 썸네일 통일 (기준 11-30 장갑차·12-01 헬기 / 새 12-21·12-23)', [
 ('기준 11-30 장갑차 548회', R + '반한세계/2026-11-30_XX7dthz5MzI.jpg'), ('기준 12-01 헬기 618회', R + '반한세계/2026-12-01_2A_MIPS1Bm4.jpg'),
 ('새 12-21 페루 FA-50', N + '반한세계/12-21_페루_FA-50_썸네일_통일.jpg'), ('새 12-23 핀란드 S4', N + '반한세계/12-23_핀란드_S4_썸네일_통일.jpg')],
 N + '반한세계/비교판_반한세계.jpg')
# 저장소 사본 (400KB 이하)
D = 'D:/riya/cc_profile/projects/longform/thumb_audit/redo_1221/'; os.makedirs(D, exist_ok=True)
def small(src, dst):
    im = Image.open(src).convert('RGB'); q = 88
    while True:
        im.save(dst, quality=q)
        if os.path.getsize(dst) <= 400_000 or q < 40: break
        q -= 6
        if q < 60: im = im.resize((int(im.width * 0.85), int(im.height * 0.85)), Image.LANCZOS)
    print(dst, os.path.getsize(dst))
for ch in ['세계가고른한국', '반한세계']:
    for fn in os.listdir(N + ch):
        if fn.endswith('.jpg'): small(N + ch + '/' + fn, D + ch + '_' + fn)
for p in ['make_segye.py', 'segye_cfg.json', 'make_banhan.py', 'tpl_s12.py', 'sheet.py', 'board.py']:
    shutil.copy(N + 'tools/' + p, D + p)
