from pathlib import Path
import json,re,html,subprocess
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).resolve().parent
m=json.loads((p/'NPCqFX-o51s.info.json').read_text(encoding='utf-8'))
safe={k:m.get(k) for k in ['id','title','channel','channel_url','webpage_url','upload_date','duration','view_count','like_count','description','chapters','language','license','tags']}
(p/'NPCqFX-o51s.info.json').write_text(json.dumps(safe,ensure_ascii=False,indent=2),encoding='utf-8')
v=(p/'NPCqFX-o51s.ko.vtt').read_text(encoding='utf-8')
rows=[]
for block in re.split(r'\n\s*\n',v):
    ls=block.splitlines()
    timing=next((s for s in ls if '-->' in s),None)
    if not timing: continue
    body=ls[ls.index(timing)+1:]
    # Rolling captions repeat the previous line; timed inline text is the new line.
    chosen=[x for x in body if re.search(r'<\d\d:',x)]
    if not chosen: continue
    text=html.unescape(re.sub(r'<[^>]*>','',' '.join(chosen))).strip()
    if text: rows.append({'time':timing.split(' --> ')[0],'text':text})
(p/'analysis').mkdir(exist_ok=True)
(p/'analysis'/'caption_reading.txt').write_text('\n'.join(x['time']+' '+x['text'] for x in rows),encoding='utf-8')
(p/'analysis'/'caption_rows.json').write_text(json.dumps(rows,ensure_ascii=False),encoding='utf-8')
frames=p/'analysis'/'frames'; frames.mkdir(exist_ok=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(p/'NPCqFX-o51s.mp4'),'-vf','fps=1/10,scale=480:-1','-q:v','3',str(frames/'sample_%04d.jpg')],check=True)
files=sorted(frames.glob('sample_*.jpg'))
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
for page in range((len(files)+19)//20):
    im=Image.new('RGB',(1920,5*304),(25,25,25)); d=ImageDraw.Draw(im)
    for j,f in enumerate(files[page*20:(page+1)*20]):
        idx=page*20+j; x=(j%4)*480; y=(j//4)*304
        im.paste(Image.open(f),(x,y+30))
        sec=idx*10+5
        d.text((x+8,y+3),f'{sec//60:02}:{sec%60:02}',font=font,fill='white')
    im.save(p/'analysis'/f'overview_{page+1:02}.jpg',quality=90)
print(f'{len(rows)} subtitle lines; {len(files)} frames; {(len(files)+19)//20} sheets')
