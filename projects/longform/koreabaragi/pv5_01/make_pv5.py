import sys; sys.path.insert(0,'ioniq6n')
exec(open('make_1218.py').read().split("build('history01")[0])

PB='/root/.fonts/Pretendard-Bold.otf'
def t2(t,size,col,st,sx=0.9,track=-0.03,sp=0.55):
    f=ImageFont.truetype(BHS,size); g=ImageFont.truetype(PB,int(size*1.2))
    dr=ImageDraw.Draw(Image.new('RGB',(1,1)))
    W_=int(size*len(t)*1.2)+4*st; H_=int(size*1.6)+4*st
    im=Image.new('RGBA',(W_,H_),(0,0,0,0)); d=ImageDraw.Draw(im); pos=[]; x=2*st
    for ch in t:
        if ch==' ': x+=int(size*0.25); continue
        ff=g if ch.isdigit() else f
        pos.append((x,ch,ff)); x+=int(dr.textlength(ch,font=ff)+size*track)
    for x,ch,ff in pos:
        dy=st+int(size*0.15)-(int(size*0.26) if ff is g else 0)
        d.text((x,dy),ch,font=ff,fill=K,stroke_width=st,stroke_fill=K)
    for x,ch,ff in pos:
        dy=st+int(size*0.15)-(int(size*0.26) if ff is g else 0)
        d.text((x,dy),ch,font=ff,fill=col)
    im=im.crop(im.getbbox())
    return im.resize((int(im.width*sx),im.height),Image.LANCZOS)
def dp(im,mid):
    oval(im,"이게\n귀요미라고?!",620,215,215,105,(460,300))
    oval(im,"플라스틱\n천지라며?!",1110,205,215,105,(1000,280))
    circle_inset(im,mid,(985,200,1105,440),(1170,400),78)
    qmark(im,830,185)
build('pv5_01/ai_base.png',"“엄청난 귀요미라고?!”","폴란드와 영국 자동차 유튜버가 기아 PV5 타 보더니","‘플라스틱 천지’라던 밴을 결국 인정한 이유","pv5_01/thumb_P1.jpg",dp,yoff=25)
