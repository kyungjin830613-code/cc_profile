import json,re,urllib.parse,subprocess
def get(url):
    return subprocess.run(["curl","-s","-m","25","-H","Accept-Language: ko-KR",url],capture_output=True,text=True).stdout
def yid(h):
    m=re.search(r'var ytInitialData = (\{.*?\});</script>',h,re.S); return json.loads(m.group(1)) if m else {}
def search(q,sp=""):
    d=yid(get("https://www.youtube.com/results?search_query="+urllib.parse.quote(q)+("&sp="+sp if sp else "")+"&hl=ko&gl=KR"));out=[]
    def walk(o):
        if isinstance(o,dict):
            if 'videoRenderer' in o:
                v=o['videoRenderer'];g=lambda k:''.join(r.get('text','') for r in v.get(k,{}).get('runs',[])) or v.get(k,{}).get('simpleText','')
                ch=v.get('ownerText',{}).get('runs',[{}])[0].get('navigationEndpoint',{}).get('browseEndpoint',{}).get('browseId')
                out.append(dict(id=v.get('videoId'),title=g('title'),ch=g('ownerText'),cid=ch,views=v.get('viewCountText',{}).get('simpleText',''),age=v.get('publishedTimeText',{}).get('simpleText',''),len=v.get('lengthText',{}).get('simpleText','')))
            for x in o.values(): walk(x)
        elif isinstance(o,list):
            for x in o: walk(x)
    walk(d);return out
def n(s):
    s=s.replace('조회수','').replace('구독자','').replace('회','').replace('명','').replace(',','').strip();m=re.match(r'([\d.]+)\s*(만|천|억)?',s)
    return 0 if not m else float(m.group(1))*{'만':1e4,'천':1e3,'억':1e8}.get(m.group(2),1)
subs={}
def sub(cid):
    if cid in subs: return subs[cid]
    h=get(f"https://www.youtube.com/channel/{cid}?hl=ko&gl=KR")
    m=re.search(r'구독자\s*([\d.,]+\s*(?:만|천|억)?)\s*명',h)
    subs[cid]=n(m.group(1)) if m else 0;return subs[cid]
qs=["해외반응 한국","외국인 반응 한국","한국 처음 온 외국인","외국인 한국 여행 반응","해외반응 한국 음식","외국인 한국 편의점 반응","외국인 한국 지하철 반응","해외반응 현대차","외국인 한국 찜질방"]
allv={}
for q in qs:
    for sp in ["","EgIIBA%253D%253D"]:  # default, this month? keep default + 
        for v in search(q,sp): allv.setdefault(v['id'],v)
rows=[]
for v in allv.values():
    if not v['cid'] or not re.search(r'(일|주|[1-6]개월) 전',v['age']): continue
    vw=n(v['views']);
    if vw<10000: continue
    s=sub(v['cid'])
    if s<=0: continue
    v['subs']=s;v['vw']=vw;v['ratio']=vw/s;rows.append(v)
rows.sort(key=lambda r:-r['ratio'])
json.dump(rows,open('ovs/rows.json','w'),ensure_ascii=False,indent=1)
for r in rows[:30]: print(f"{r['ratio']:7.1f} | {int(r['vw']):>8} / {int(r['subs']):>7} | {r['age']:>6} | {r['len']:>6} | {r['ch'][:14]} | {r['title'][:50]} | {r['id']}")
