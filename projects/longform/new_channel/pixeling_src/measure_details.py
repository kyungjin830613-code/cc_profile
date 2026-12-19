from pathlib import Path
import json,re,subprocess,statistics,hashlib
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).resolve().parent
a=p/'analysis'
v=(p/'NPCqFX-o51s.ko.vtt').read_text(encoding='utf-8')
rows=[]
for b in re.split(r'\n\s*\n',v):
    ls=b.splitlines(); tim=next((s for s in ls if '-->' in s),None)
    if not tim:continue
    body=[re.sub(r'<[^>]*>','',s).strip() for s in ls[ls.index(tim)+1:]]
    body=[s for s in body if s]
    if not body:continue
    txt=body[-1]
    if rows and txt==rows[-1]['text']:continue
    ts=tim.split(' --> ')[0]; h,m,s=map(float,ts.split(':')); sec=h*3600+m*60+s
    rows.append({'time':ts,'s':sec,'text':txt})
(a/'caption_rows.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
(a/'caption_reading.txt').write_text('\n'.join(x['time']+' '+x['text'] for x in rows),encoding='utf-8')
stats={'subtitle_units':len(rows),'characters_without_spaces':sum(len(re.sub(r'\s|\[.*?\]','',x['text'])) for x in rows),'duration':1152.394,'chapter_stats':[]}
for lo,hi in [(0,108),(108,355),(355,714),(714,1037),(1037,1152.394)]:
    rr=[x for x in rows if lo<=x['s']<hi]; chars=sum(len(re.sub(r'\s|\[.*?\]','',x['text'])) for x in rr)
    stats['chapter_stats'].append({'start':lo,'end':hi,'units':len(rr),'chars':chars,'chars_per_min':round(chars/(hi-lo)*60,1)})
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
groups={'opening':[0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,36,40,44,48,52,56,60], 'details':[27,78,138,245,282,320,408,745,905,1027,1089,1150]}
for key,times in groups.items():
    sheet=Image.new('RGB',(1920,304*((len(times)+3)//4)),(25,25,25)); d=ImageDraw.Draw(sheet)
    for i,t in enumerate(times):
        out=a/f'{key}_{t:04}.jpg'
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(t),'-i',str(p/'NPCqFX-o51s.mp4'),'-frames:v','1','-q:v','2',str(out)],check=True)
        fr=Image.open(out); fr.thumbnail((480,270)); x=i%4*480; y=i//4*304
        sheet.paste(fr,(x,y+30)); d.text((x+8,y+3),f'{t//60:02}:{t%60:02}',font=font,fill='white')
    sheet.save(a/f'{key}_sheet.jpg',quality=90)
print(json.dumps(stats,ensure_ascii=False))
(a/'metrics.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf-8')
cmd=['ffmpeg','-hide_banner','-nostats','-i',str(p/'NPCqFX-o51s.mp4'),'-an','-vf',"fps=4,scale=320:-1,select='gt(scene,0.20)',showinfo",'-f','null','-']
r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
(a/'scene_detection.log').write_text(r.stderr,encoding='utf-8')
cuts=[float(x) for x in re.findall(r'pts_time:([\d.]+)',r.stderr)]
stats['scene_detection_returncode']=r.returncode; stats['scene_candidates']=cuts
intervals=[b-a for a,b in zip([0]+cuts,cuts+[1152.394])]
stats['candidate_intervals_median']=statistics.median(intervals)
stats['candidate_intervals_mean']=statistics.mean(intervals)
stats['sha256']=hashlib.sha256((p/'NPCqFX-o51s.mp4').read_bytes()).hexdigest()
(a/'metrics.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf-8')
print('Scene analysis:',r.returncode,len(cuts),'candidates')
