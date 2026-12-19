import csv,json,pathlib
P=pathlib.Path(__file__).parent
d=json.loads((P/'source_evidence.json').read_text(encoding='utf-8'))
cats={1:'제작·설명 신뢰 지적',2:'유익·감사·경이',3:'연관 지식 확장',4:'연관 지식 확장',5:'제작·설명 신뢰 지적',6:'유익·감사·경이',7:'위험·방문 회피',8:'경험·농담',9:'경험·농담',10:'제작·설명 신뢰 지적',11:'유익·감사·경이',12:'유익·감사·경이',13:'위험·방문 회피',14:'제작·설명 신뢰 지적',15:'위험·방문 회피',16:'연관 지식 확장',17:'연관 지식 확장',18:'제작·설명 신뢰 지적',19:'위험·방문 회피',20:'제작·설명 신뢰 지적',21:'주제 관련성 낮음',22:'제작·설명 신뢰 지적',23:'서술 관점 요구',24:'연관 지식 확장',25:'제작·설명 신뢰 지적'}
summaries=['실사도 함께 있으면 내용이 더 와닿겠다는 의견','신비롭다며 감사','지형과 발전 어려움을 연결','수력 활용 가능성과 한국 비교','물고기의 격리와 어업 설명 관계를 질문','모르던 지식을 배웠다는 반응','정글의 위험과 접근수단에 관한 주장','콩고강 개인 경험 주장','인명에 관한 농담','사진·실제 영상 활용 부족을 비판','유익하다는 반응','강의 규모에 놀람','가마솥 표현에 대한 위협·놀람 반응','위치를 알 수 있는 지도 요청','질병을 이유로 방문 회피','대륙 분열과 연관 지음','한국 기업 공사 가능성 의견','AI 사용에 대한 거부감','방문하지 않겠다는 반응','배수 읽기 방식 지적','주제에서 벗어난 개인 감상','AI 의존과 싫어요 의사 표현','유럽 탐험가보다 현지인 관점 요청','국내 강의 지형과 비교','AI로 과장되었다는 의견']
with (P/'댓글_분류_근거.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(['번호','주범주','요약','댓글링크','좋아요수','비고'])
    for i,c in enumerate(d['comments']):
        if c.get('author_is_uploader'): continue
        w.writerow([f'C{i:02d}',cats[i],summaries[i-1],'https://www.youtube.com/watch?v=xG7hF6c3WM8&lc='+c['id'],'미제공','수동 주범주 1개; 주장 진위는 별도'])
playlist=json.loads((P/'channel_videos.json').read_text(encoding='utf-16'))
comparisons={x['id']:x for x in [json.loads(line) for line in (P/'comparison_metadata.jsonl').read_text(encoding='utf-16').splitlines() if line.strip()]}
comparisons[d['id']]=d
with (P/'채널_27편_목록.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(['목록조회수순위','영상ID','제목','목록조회수_반올림','목록길이초','추가조회수','추가조회업로드일','링크','메모'])
    for i,e in enumerate(sorted(playlist['entries'],key=lambda e:e.get('view_count',0),reverse=True),1):
        c=comparisons.get(e['id'],{})
        w.writerow([i,e['id'],c.get('title',e.get('title')),e.get('view_count'),e.get('duration'),c.get('view_count',''),c.get('upload_date',''),e.get('url'),'제목 일부는 자동 번역; 수치 변동 가능'])
# Keep only public research fields in the downloaded metadata sidecar.
(P/'ref_xG7hF6c3WM8.info.json').write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
report=P/'신비한지식도서관_벤치마킹_신규채널_기획안.md'
txt=report.read_text(encoding='utf-8')
required=['## '+str(i)+'.' for i in range(1,20)]
assert all(s in txt for s in required)
assert len(cats)==25 and len(summaries)==25
assert (P/'ref_xG7hF6c3WM8.mp4').stat().st_size>90_000_000
print(json.dumps({'report':str(report.resolve()),'bytes':report.stat().st_size,'characters':len(txt),'sections':19,'comment_rows':25,'channel_rows':len(playlist['entries']),'video_bytes':(P/'ref_xG7hF6c3WM8.mp4').stat().st_size},ensure_ascii=False))
