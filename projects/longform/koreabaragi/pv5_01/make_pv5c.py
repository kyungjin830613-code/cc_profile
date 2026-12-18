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
        ff=g if (ch.isdigit() or ch==',') else f
        pos.append((x,ch,ff)); x+=int(dr.textlength(ch,font=ff)+size*track)
    for x,ch,ff in pos:
        dy=st+int(size*0.15)-(int(size*0.26) if ff is g else 0)
        d.text((x,dy),ch,font=ff,fill=K,stroke_width=st,stroke_fill=K)
    for x,ch,ff in pos:
        dy=st+int(size*0.15)-(int(size*0.26) if ff is g else 0)
        d.text((x,dy),ch,font=ff,fill=col)
    im=im.crop(im.getbbox())
    return im.resize((int(im.width*sx),im.height),Image.LANCZOS)


def badge(im,txt,x,y):
    f=ImageFont.truetype(BHS,50); d=ImageDraw.Draw(im)
    w=int(d.textlength(txt,font=f))+36
    d.rounded_rectangle((x,y,x+w,y+74),radius=12,fill=(225,30,40),outline=(255,255,255),width=4)
    d.text((x+18,y+8),txt,font=f,fill=(255,255,255))
def d3(im,mid):
    oval(im,"한국 밴이\n1위라고?!",560,250,210,105,(450,330))
    oval(im,"트렁크가\n동굴이네?!",1095,255,210,105,(990,330))
    circle_inset(im,mid,(670,300,990,560),(1180,440),78)
    qmark(im,800,205)
    badge(im,"2026 세계 올해의 밴",30,160)
build('pv5_01/ai_base2.png',"“유럽이 난리 난 한국 밴?!”","덴마크 63%, 영국 54% 전기밴 1위 찍은 기아 PV5","‘장난감 같다’던 유럽 사람들이 결국 인정한 이유","pv5_01/thumb_P4.jpg",d3,yoff=25)
