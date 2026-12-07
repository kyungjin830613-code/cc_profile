"""1화 배경음악·효과음 섞기. render_long.py와 같은 타이밍 계산을 써서 장면 시작 시각을 구한다.
사용: python mix_audio.py --video ep01.mp4 --voice voice --bgm bgm --sfx sfx --out ep01_mix.mp4
"""
import argparse, json, os, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
GAP, PRE, TAIL, CARD = 0.5, 0.5, 0.8, 1.8
NOCARD = ('S01', 'S02', 'S24', 'S25', 'S26')
# 구간별 배경음악 (시작 장면, 끝 장면 포함, 트랙)
SECTIONS = [('S01', 'S02', 'tense'), ('S03', 'S03', 'comedy'), ('S04', 'S07', 'tense'),
            ('S08', 'S22', 'comedy'), ('S23', 'S24', 'tense'), ('S25', 'S26', 'warm'),
            ('S27', 'S28', 'eerie'), ('S29', 'S29', 'warm')]
TARGET = -33.0  # 배경음악 평균 음량(dB)
# 효과음: (장면, 장면 시작 뒤 초, 파일, 음량dB, 최대 길이초)
SFX = [('S01', 0.0, 'knock.mp3', -4, 4), ('S24', 0.0, 'knock.mp3', -4, 4),
       ('S04', 2.5, 'hum.mp3', -12, 3), ('S07', 0.0, 'radio.mp3', -16, 3),
       ('S08', 3.5, 'faucet.mp3', -8, 4), ('S06', 0.5, 'stairs.mp3', -14, 10),
       ('S17', 0.3, 'stairs.mp3', -12, 12), ('S15', 0.6, 'boing.mp3', -10, 2),
       ('S12', 9.0, 'boing.mp3', -12, 2), ('S27', 0.0, 'generator.mp3', -16, 30)]


def dur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p],
                                capture_output=True, text=True).stdout)


def meanvol(p):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(out.split('mean_volume:')[1].split('dB')[0])


def main():
    ap = argparse.ArgumentParser()
    for k in ('video', 'voice', 'bgm', 'sfx', 'out'):
        ap.add_argument('--' + k, required=True)
    a = ap.parse_args()
    sc = json.load(open(os.path.join(HERE, 'script.json')))
    start, end, sec0 = {}, {}, {}
    t = 0.0; last = None
    for s in sc['shots']:
        cs = t
        if s['day'] != last and s['id'] not in NOCARD:
            t += CARD
        sec0[s['id']] = cs
        last = s['day']
        lt = PRE
        for i, _ in enumerate(s['lines'], 1):
            lt += dur(os.path.join(a.voice, f"{s['id']}_{i:02d}.mp3")) + GAP
        start[s['id']] = t; t += lt - GAP + TAIL; end[s['id']] = t
    total = dur(a.video)
    ins = ['-i', a.video]; fl = []; labels = []; n = 1
    for s0, s1, tr in SECTIONS:
        t0, t1 = sec0[s0], end[s1]  # 날짜 카드가 있으면 카드부터 음악 시작
        p = os.path.join(a.bgm, tr + '.mp3'); g = TARGET - meanvol(p); d = t1 - t0
        ins += ['-stream_loop', '-1', '-i', p]
        fl.append(f"[{n}]atrim=0:{d:.3f},asetpts=PTS-STARTPTS,volume={g:.1f}dB,afade=in:0:d=1.5,"
                  f"afade=out:st={max(0, d-2):.3f}:d=2,adelay={int(t0*1000)}|{int(t0*1000)}[m{n}]")
        labels.append(f'[m{n}]'); n += 1
    for sid, off, f, vol, mx in SFX:
        p = os.path.join(a.sfx, f); t0 = start[sid] + off
        ins += ['-i', p]
        fl.append(f"[{n}]atrim=0:{mx},asetpts=PTS-STARTPTS,volume={vol}dB,afade=out:st={max(0, mx-0.8)}:d=0.8,"
                  f"adelay={int(t0*1000)}|{int(t0*1000)}[x{n}]")
        labels.append(f'[x{n}]'); n += 1
    # 비 소리(S22): 효과음 대신 필터로 만든 빗소리
    t0, d = start['S22'], end['S22'] - start['S22']
    ins += ['-f', 'lavfi', '-t', f'{d:.3f}', '-i', 'anoisesrc=color=pink:amplitude=0.5:r=44100']
    fl.append(f"[{n}]highpass=f=400,lowpass=f=7000,volume=-24dB,afade=in:0:d=1,afade=out:st={max(0,d-1.5):.3f}:d=1.5,"
              f"aformat=channel_layouts=stereo,adelay={int(t0*1000)}|{int(t0*1000)}[x{n}]")
    labels.append(f'[x{n}]'); n += 1
    fl.append(f"[0:a]aformat=channel_layouts=stereo:sample_rates=44100,volume=3dB[v]")
    fl.append('[v]' + ''.join(labels) + f'amix=inputs={len(labels)+1}:normalize=0:duration=first,alimiter=limit=0.95:level=disabled[aout]')
    fc = os.path.join(os.path.dirname(os.path.abspath(a.out)), 'mix_fc.txt'); open(fc, 'w').write(';'.join(fl))
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ins + ['-filter_complex_script', fc, '-map', '0:v', '-map', '[aout]',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', f'{total:.3f}', a.out], check=True)
    for k in ('S01', 'S04', 'S22', 'S27', 'S29'):
        print(k, f'{start[k]:.1f}s')
    print('done', a.out)


if __name__ == '__main__':
    main()
