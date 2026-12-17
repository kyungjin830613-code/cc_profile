import tpl2
from tpl2 import *
BHS='/root/.fonts/BlackHanSans-Regular.ttf'
LIME=(188,242,72)
def t2(t,size,col,st,sx=0.9,track=-0.03,sp=0.55):
    f=ImageFont.truetype(BHS,size); dr=ImageDraw.Draw(Image.new('RGB',(1,1)))
    W_=int(size*len(t)*1.2)+4*st; H_=int(size*1.6)+4*st
    im=Image.new('RGBA',(W_,H_),(0,0),) if False else Image.new('RGBA',(W_,H_),(0,0,0,0))
    d=ImageDraw.Draw(im); pos=[]; x=2*st
    for ch in t:
        if ch==' ': x+=int(size*0.25); continue
        pos.append((x,ch)); x+=int(dr.textlength(ch,font=f)+size*track)
    for x,ch in pos: d.text((x,st+int(size*0.15)),ch,font=f,fill=K,stroke_width=st,stroke_fill=K)
    for x,ch in pos: d.text((x,st+int(size*0.15)),ch,font=f,fill=col)
    im=im.crop(im.getbbox())
    return im.resize((int(im.width*sx),im.height),Image.LANCZOS)
def line(im,t,y,col,size,st,maxw=1250):
    while True:
        ti=t2(t,size,col,st)
        if ti.width<=maxw: break
        size-=2
    im.paste(ti,((1280-ti.width)//2,y),ti); return ti.height
def build2(src,top,l1,l2,out,yoff):
    s=Image.open(src).convert('RGB'); s=ImageEnhance.Color(s).enhance(1.2)
    mid=s.resize((1280,int(1280*s.size[1]/s.size[0])))
    im=Image.new('RGB',(1280,720),K)
    from PIL import ImageFilter
    im.paste(mid.crop((0,0,1280,90)).resize((1280,90)).filter(ImageFilter.GaussianBlur(6)),(0,0))
    im.paste(mid.crop((0,0,1280,720-yoff)),(0,yoff))
    # bottom shade
    g=Image.new('L',(1280,720),0); gd=ImageDraw.Draw(g)
    for y in range(470,720): gd.line((0,y,1280,y),fill=min(235,int(235*(y-470)/140)))
    im.paste(Image.new('RGB',(1280,720),K),(0,0),g)
    line(im,top,8,LIME,132,12)
    oval(im,"이게\n현대라고?!",120,250,200,105,(215,345))
    oval(im,"못생겼는데\n예쁘다고?!",1060,255,230,105,(970,345))
    qmark(im,730,240); qmark(im,1060,410,54)
    circle_inset(im,mid,(580,310,840,570),(1175,425),70)
    line(im,l1,520,W,86,8)
    line(im,l2,618,Y,86,8)
    d=ImageDraw.Draw(im); f=ImageFont.truetype('/root/.fonts/Pretendard-Bold.otf',15)
    d.text((1268,205),"AI 연출 이미지",font=f,fill=(235,235,235),anchor='rb',stroke_width=2,stroke_fill=K)
    im.save(out,quality=93)
build2('b.png',"“너무 못생겨서 예쁘다고?!”","폴란드와 영국 자동차 유튜버가 아이오닉3 타 보더니","‘못생겨서 예쁘다’며 평가가 정반대로 갈린 상황","I3b.jpg",70)
