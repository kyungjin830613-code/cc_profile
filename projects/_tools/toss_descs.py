import json,re,sys,pathlib
order="salary-net recycle-helper sunrise-alarm reading-log char-counter cook-measure plant-water metronome scoreboard screen-ruler hangul-trace seat-chart led-board unit-price fuel-log parking-memo moving-checklist chore-rotation home-replace baby-log ladder-team snowball-card newyear-bingo-2027 yearend-check".split()
out=[]
for f in order:
    t=pathlib.Path(f,'docs','LAUNCH.md').read_text(encoding='utf-8')
    def grab(pat):
        m=re.search(pat+r'[^\n]*\n((?:\s*\n)*(?:>.*\n?)+)',t)
        return ' '.join(l.lstrip('> ').strip() for l in m.group(1).splitlines() if l.strip()) if m else None
    pre=grab(r'###\s*1-1\.\s*정책 사전 검사용 설명')
    store=grab(r'###\s*(?:1-3\.\s*)?설명')
    desc=pre or store
    nm=re.search(r'\|\s*앱 이름[^|]*\|\s*\**([^*|(]+)',t); an=re.search(r'\|\s*appName\s*\|\s*`([^`]+)`',t)
    rel=sorted(pathlib.Path(f,'release').glob('*.ait'))
    def row(label):
        m=re.search(r'^\|\s*'+label+r'[^|]*\|\s*(.+?)\s*\|\s*$',t,re.M)
        return m.group(1).strip() if m else None
    extra=dict(sub=row(r'(?:한 줄 소개|부제)'),cat=row('카테고리'),kw=row('검색 키워드'),feat=row('기능 이름'),en=row('영(?:어|문)'))
    out.append(dict(**extra,folder=f,name=nm.group(1).strip() if nm else None,appName=an.group(1) if an else None,ait=[r.name for r in rel],desc=desc,store=store,pre=bool(pre)))
json.dump(out,open('_tools/toss_descs.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
for o in out: print(o['folder'],'|',o['name'],'|',o['appName'],'|',o['ait'],'|',(o['desc'] or 'NONE')[:30], len(o['desc'] or ''), o['pre'], len(o['store'] or ''))
