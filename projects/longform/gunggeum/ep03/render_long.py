"""궁금해서 큰일 롱폼 렌더러 (16:9, 1920x1080, 30fps)
사용: python render_long.py --img <S01.png..> --voice <S01_01.mp3..> --out ep03.mp4 [--work dir]
- 장면 그림에 천천히 줌(켄 번즈), 위에 DAY·시각·실내온도·배터리·현금 표시판, 아래 화자 이름표+자막.
- DAY가 바뀔 때 1.6초 검은 화면 'DAY n' 카드.
- 목소리 파일이 없으면 글자 수로 길이를 어림해 무음으로 만든다(미리보기용).
"""
import argparse, json, os, subprocess, math
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', 'test01', 'font', 'Pretendard-Bold.otf')
W, H, FPS = 1920, 1080, 30
GAP, PRE, TAIL, CARD = 0.5, 0.5, 0.8, 1.8
NAMES = {'nar': None, 'gung': ('궁금이', (40, 40, 40)), 'keun': ('큰일이', (150, 110, 70)),
         'man': ('옆집 아저씨', (70, 90, 120)), 'radio': ('라디오', (170, 40, 40)),
         'office': ('관리실', (60, 110, 80)), 'grandpa': ('1층 할아버지', (110, 80, 50)),
         'aj': ('아주머니', (140, 70, 110)),
         'seller': ('발전기 아저씨', (90, 100, 60)), 'son': ('1층 아들', (60, 80, 110)),
         'mom': ('엄마', (180, 90, 90)),
         'youngmom': ('20층 아기 엄마', (170, 100, 120)), 'halmeoni': ('20층 할머니', (120, 90, 70))}


def font(s):
    return ImageFont.truetype(FONT, s)


def run(cmd):
    subprocess.run(cmd, check=True)


def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True).stdout.strip()
    return float(out)


def wrap(d, text, fo, maxw):
    lines, cur = [], ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if d.textlength(t, font=fo) <= maxw:
            cur = t
        else:
            lines.append(cur); cur = word
    lines.append(cur)
    return lines


def hud_png(shot, path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    fo = font(40); fs = font(32)
    # 왼쪽 위: DAY + 시각
    x, y = 40, 34
    t = shot['day']; w = d.textlength(t, font=fo)
    d.rounded_rectangle([x, y, x + w + 44, y + 64], 32, fill=(210, 40, 40, 235))
    d.text((x + 22, y + 32), t, font=fo, fill='white', anchor='lm')
    x2 = x + w + 60
    t2 = shot['time']; w2 = d.textlength(t2, font=fo)
    d.rounded_rectangle([x2, y, x2 + w2 + 40, y + 64], 32, fill=(0, 0, 0, 170))
    d.text((x2 + 20, y + 32), t2, font=fo, fill='white', anchor='lm')
    # 오른쪽 위: 실내온도·배터리·현금
    items = [('실내', shot['temp']), ('배터리', shot['battery']), ('현금', shot['cash'])]
    txt = '   '.join(f'{a} {b}' for a, b in items)
    w3 = d.textlength(txt, font=fs)
    d.rounded_rectangle([W - 40 - w3 - 48, y + 4, W - 40, y + 60], 28, fill=(0, 0, 0, 170))
    d.text((W - 40 - w3 - 24, y + 32), txt, font=fs, fill='white', anchor='lm')
    im.save(path)


def sub_png(line, path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    fo = font(50)
    rows = wrap(d, line['text'], fo, 1500)
    lh = 66; bh = lh * len(rows) + 40
    top = H - 60 - bh
    d.rounded_rectangle([W / 2 - 820, top, W / 2 + 820, top + bh], 26, fill=(0, 0, 0, 165))
    for i, r in enumerate(rows):
        col = (255, 236, 150) if line['who'] == 'nar' else 'white'
        d.text((W / 2, top + 20 + lh * i + lh / 2), r, font=fo, fill=col, anchor='mm')
    nm = NAMES.get(line['who'])
    if nm:
        f2 = font(36); w = d.textlength(nm[0], font=f2)
        d.rounded_rectangle([W / 2 - 800, top - 58, W / 2 - 800 + w + 44, top - 6], 26, fill=nm[1] + (240,),
                            outline='white', width=3)
        d.text((W / 2 - 800 + 22, top - 32), nm[0], font=f2, fill='white', anchor='lm')
    im.save(path)


def card_png(text, path):
    im = Image.new('RGB', (W, H), (8, 8, 12)); d = ImageDraw.Draw(im)
    d.text((W / 2, H / 2 - 20), text, font=font(150), fill='white', anchor='mm')
    d.text((W / 2, H / 2 + 110), '정전 생존 기록', font=font(44), fill=(210, 60, 60), anchor='mm')
    im.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--script', default=os.path.join(HERE, 'script.json'))
    ap.add_argument('--img', required=True)
    ap.add_argument('--voice', default='')
    ap.add_argument('--out', required=True)
    ap.add_argument('--work', default='work')
    ap.add_argument('--only', default='')  # 예: S01,S02 미리보기
    a = ap.parse_args()
    sc = json.load(open(a.script))
    os.makedirs(a.work, exist_ok=True)
    segs, audio = [], []  # audio: (path or None, start_sec, dur)
    t = 0.0; lastday = None; k = 0
    shots = [s for s in sc['shots'] if not a.only or s['id'] in a.only.split(',')]
    for s in shots:
        if s['day'] != lastday and s['id'] not in ('S01', 'S02'):
            cp = os.path.join(a.work, f'card_{s["id"]}.png'); card_png(s['day'], cp)
            sp = os.path.join(a.work, f'seg{k:03d}.mp4'); k += 1
            run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', str(CARD), '-i', cp, '-vf',
                 f'fade=in:0:8,fade=out:st={CARD-0.27}:d=0.27,format=yuv420p', '-r', str(FPS),
                 '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', sp])
            segs.append(sp); t += CARD
        lastday = s['day']
        hp = os.path.join(a.work, f'hud_{s["id"]}.png'); hud_png(s, hp)
        lt = PRE; subs = []
        for i, ln in enumerate(s['lines'], 1):
            vp = os.path.join(a.voice, f'{s["id"]}_{i:02d}.mp3') if a.voice else ''
            dd = dur(vp) if vp and os.path.exists(vp) else max(1.2, len(ln['text'].replace(' ', '')) / 5.5)
            pp = os.path.join(a.work, f'sub_{s["id"]}_{i:02d}.png'); sub_png(ln, pp)
            subs.append((pp, lt, lt + dd))
            audio.append((vp if vp and os.path.exists(vp) else None, t + lt, dd))
            lt += dd + GAP
        sd = lt - GAP + TAIL
        frames = int(math.ceil(sd * FPS))
        img = os.path.join(a.img, f'{s["id"]}.png')
        zin = (len(segs) % 2 == 0)
        z = f"'min(1+0.08*on/{frames},1.08)'" if zin else f"'max(1.08-0.08*on/{frames},1.0)'"
        inputs = ['-loop', '1', '-t', f'{sd:.3f}', '-i', img, '-i', hp]
        fc = (f"[0]scale=3840:2160,zoompan=z={z}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS}[bg];"
              f"[bg][1]overlay=0:0[v0]")
        for j, (pp, st, en) in enumerate(subs):
            inputs += ['-i', pp]
            fc += f";[v{j}][{j+2}]overlay=0:0:enable='between(t,{st:.3f},{en:.3f})'[v{j+1}]"
        fc += f";[v{len(subs)}]fade=in:0:6,fade=out:st={sd-0.2:.3f}:d=0.2,format=yuv420p[out]"
        sp = os.path.join(a.work, f'seg{k:03d}.mp4'); k += 1
        run(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', fc, '-map', '[out]', '-t', f'{sd:.3f}',
             '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', sp])
        segs.append(sp); t += sd
        print(s['id'], f'{sd:.1f}s total {t/60:.2f}min', flush=True)
    lst = os.path.join(a.work, 'list.txt')
    open(lst, 'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in segs))
    vid = os.path.join(a.work, 'video.mp4')
    run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vid])
    real = [x for x in audio if x[0]]
    if real:
        ins, fl = [], []
        for n, (p, st, dd) in enumerate(real):
            ins += ['-i', p]; ms = int(st * 1000)
            fl.append(f'[{n+1}]adelay={ms}|{ms},aresample=44100[a{n}]')
        fc = ';'.join(fl) + ';' + ''.join(f'[a{n}]' for n in range(len(real))) + f'amix=inputs={len(real)}:normalize=0[aout]'
        script = os.path.join(a.work, 'amix.txt'); open(script, 'w').write(fc)
        run(['ffmpeg', '-v', 'error', '-y', '-i', vid] + ins + ['-filter_complex_script', script, '-map', '0:v',
             '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', a.out])
    else:
        run(['ffmpeg', '-v', 'error', '-y', '-i', vid, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
             '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-shortest', a.out])
    print('done', a.out, f'{t/60:.2f}min')


if __name__ == '__main__':
    main()
