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

def d2(im,mid):
    oval(im,"트렁크가\n동굴이네?!",1095,250,210,105,(990,330))
    oval(im,"플라스틱\n천지라며?!",560,245,210,105,(450,330))
    circle_inset(im,mid,(670,300,990,560),(1180,440),78)
    qmark(im,800,200)
build('pv5_01/ai_base2.png',"“이 작은 밴에 1,330리터?!”","장난감 같다던 기아 PV5 트렁크 열어 보더니","‘플라스틱 천지’라던 유튜버들이 결국 인정한 이유","pv5_01/thumb_P2.jpg",d2,yoff=25)
build('pv5_01/ai_base2.png',"“플라스틱 천지잖아?!”","폴란드와 영국 유튜버가 기아 PV5 타 보더니","비웃다가 트렁크 열고 말을 잃은 이유","pv5_01/thumb_P3.jpg",d2,yoff=25)
