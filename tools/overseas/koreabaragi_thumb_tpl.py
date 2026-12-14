from PIL import Image, ImageDraw, ImageFont, ImageEnhance
import math,sys
BH='/root/.fonts/BlackHanSans-Regular.ttf'
G=(60,235,40);Y=(255,225,0);W=(255,255,255);K=(0,0,0)
def fit(t,maxw,s):
    while True:
        f=ImageFont.truetype(BH,s)
        if f.getbbox(t,stroke_width=6)[2]<=maxw or s<30: return f
        s-=2
def band_text(d,t,cy,col,size,maxw=1260):
    f=fit(t,maxw,size); d.text((640,cy),t,font=f,fill=col,anchor='mm',stroke_width=6,stroke_fill=K)
def oval(im,t,cx,cy,w,h,tail):
    d=ImageDraw.Draw(im)
    d.polygon([(cx-18,cy+h//2-10),(cx+18,cy+h//2-10),tail],fill=W,outline=K)
    d.ellipse((cx-w//2,cy-h//2,cx+w//2,cy+h//2),fill=W,outline=K,width=4)
    d.polygon([(cx-15,cy+h//2-8),(cx+15,cy+h//2-8),(tail[0]+(2 if tail[0]>cx else -2),tail[1]-6)],fill=W)
    lines=t.split('\n'); f=ImageFont.truetype(BH,32)
    for i,l in enumerate(lines):
        d.text((cx,cy+(i-(len(lines)-1)/2)*36),l,font=f,fill=K,anchor='mm')
def qmark(d,x,y,s=58):
    f=ImageFont.truetype(BH,s); d.text((x,y),"?!!",font=f,fill=Y,anchor='mm',stroke_width=5,stroke_fill=K)
def circle_inset(im,src,box,center,r):
    c=src.crop(box).resize((2*r,2*r)); m=Image.new('L',(2*r,2*r),0); ImageDraw.Draw(m).ellipse((0,0,2*r,2*r),fill=255)
    im.paste(c,(center[0]-r,center[1]-r),m); d=ImageDraw.Draw(im)
    d.ellipse((center[0]-r,center[1]-r,center[0]+r,center[1]+r),outline=(230,20,20),width=7)
def build(src,top,l1,l2,out,deco):
    im=Image.new('RGB',(1280,720),K)
    s=Image.open(src).convert('RGB'); s=ImageEnhance.Color(s).enhance(1.15)
    mid=s.resize((1280,int(1280*s.size[1]/s.size[0])))
    top_h,bot_h=92,150; area=720-top_h-bot_h
    off=deco.get('yoff',(mid.size[1]-area)//2)
    im.paste(mid.crop((0,off,1280,off+area)),(0,top_h))
    d=ImageDraw.Draw(im)
    band_text(d,top,top_h//2+2,G,84)
    band_text(d,l1,top_h+area+40,W,68); band_text(d,l2,top_h+area+110,Y,68)
    deco['fn'](im,mid,off,top_h)
    d=ImageDraw.Draw(im); f=ImageFont.truetype('/root/.fonts/Pretendard-Bold.otf',15)
    d.text((1268,top_h+area-8),"AI 연출 이미지",font=f,fill=(235,235,235),anchor='rb',stroke_width=2,stroke_fill=K)
    im.save(out,quality=93)
def decoA(im,mid,off,t):
    d=ImageDraw.Draw(im)
    oval(im,"이게\n현대라고?!",470,t+70,190,105,(430,t+150))
    oval(im,"포르쉐가\n반값이라고?!",1010,t+80,220,105,(930,t+165))
    qmark(d,640,t+40); qmark(d,1210,t+190,50)
    circle_inset(im,mid,(860,180,1160,440),(1170,t+330),78)
build('ai0.png',"“포르쉐를 반값에 판다고?!”","폴란드 자동차 유튜버가 650마력 아이오닉 6N 시승","첫마디부터 ‘반값 포르쉐’라며 난리 난 상황","T1.jpg",{'fn':decoA,'yoff':40})
