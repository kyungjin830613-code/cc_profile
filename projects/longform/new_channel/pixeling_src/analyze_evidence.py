import json, re, pathlib, statistics
import numpy as np
from PIL import Image
P=pathlib.Path(__file__).parent
raw=(P/'ref_xG7hF6c3WM8.ko-orig.vtt').read_text(encoding='utf-8')
acc=''; rows=[]
for block in raw.split('\n\n'):
    lines=block.splitlines()
    ts=next((x for x in lines if '-->' in x),None)
    if not ts: continue
    tx=re.sub(r'<[^>]*>','',' '.join(lines[lines.index(ts)+1:])).strip()
    if not tx: continue
    overlap=0
    for n in range(min(len(acc),len(tx)),0,-1):
        if acc.endswith(tx[:n]): overlap=n; break
    new=tx[overlap:].strip()
    if new:
        acc=(acc+' '+new).strip()
        rows.append({'at':ts.split(' -->')[0],'text':new})
(P/'transcript_clean.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
(P/'transcript_readable.txt').write_text('\n'.join(x['at']+' '+x['text'] for x in rows),encoding='utf-8')
log=(P/'analysis/scene_detection.log').read_text(encoding='utf-16',errors='replace')
times=[float(x) for x in re.findall(r'pts_time:([0-9.]+)',log)]
times=sorted(set(times))
intervals=np.diff([0]+times+[1007.414])
a=np.array(Image.open(P/'analysis/detail_2s.png').convert('RGB'))
region=a[620:675,390:890]
y,x=np.where(np.min(region,axis=2)>220)
stats={'asr_characters_no_spaces':len(re.sub(r'\s','',acc)), 'asr_characters_per_minute':round(len(re.sub(r'\s','',acc))/(1007.414/60),1),'asr_tokens':len(acc.split()),'scene_threshold':0.25,'scene_candidates':len(times),'scene_interval_median_s':round(float(np.median(intervals)),2),'scene_interval_mean_s':round(float(np.mean(intervals)),2),'scene_first_minute_s':[t for t in times if t<60],'subtitle_white_bbox_2s_720p':[int(x.min()+390),int(y.min()+620),int(x.max()+391),int(y.max()+621)]}
playlist=json.loads((P/'channel_videos.json').read_text(encoding='utf-16'))
entries=playlist['entries']; views=[e['view_count'] for e in entries]
stats['channel_sample']={'n':len(entries),'median_views_rounded':statistics.median(views),'median_duration_s':statistics.median(e['duration'] for e in entries),'total_views_rounded':sum(views),'top3_share':round(sum(sorted(views,reverse=True)[:3])/sum(views),4)}
(P/'analysis/measurements.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(stats,ensure_ascii=False,indent=2))
