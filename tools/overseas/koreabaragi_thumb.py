from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
import math
F='/root/.fonts/Pretendard-Bold.otf'
GREEN=(70,235,40); YEL=(255,222,0); WHITE=(255,255,255)
def fit(t,maxw,start):
    s=start
    while True:
        f=ImageFont.truetype(F,s); w=f.getbbox(t,stroke_width=8)[2]
        if w<=maxw or s<30: return f
        s-=2
def base(path,crop=None,shift=0):
    im=Image.open(path).convert('RGB')
    if crop: im=im.crop(crop)
    im=im.resize((1280,720),Image.LANCZOS)
    if shift:
        c=im.resize((1280,720)).filter(ImageFilter.GaussianBlur(25)); c.paste(im,(0,shift)); im=c
    im=ImageEnhance.Color(im).enhance(1.35); im=ImageEnhance.Contrast(im).enhance(1.12); im=ImageEnhance.Brightness(im).enhance(1.05)
    # dark gradients top/bottom
    g=Image.new('L',(1,720))
    for y in range(720):
        a=0
        if y<130: a=int(200*(1-y/130))
        if y>470: a=int(235*((y-470)/250))
        g.putpixel((0,y),a)
    g=g.resize((1280,720)); im.paste(Image.new('RGB',(1280,720),(0,0,0)),(0,0),g)
    return im
def text(d,t,y,col,size,sw=9):
    f=fit(t,1250,size); d.text((640,y),t,font=f,fill=col,anchor='mm',stroke_width=sw,stroke_fill=(0,0,0))
def bubble(im,t,cx,cy,rot=-6,size=34):
    f=ImageFont.truetype(F,size); w=f.getbbox(t)[2]+36; h=size+28
    b=Image.new('RGBA',(w+12,h+12),(0,0,0,0)); bd=ImageDraw.Draw(b)
    bd.rounded_rectangle((6,6,w+6,h+6),radius=16,fill=YEL,outline=(0,0,0),width=4)
    bd.text(((w+12)/2,(h+12)/2),t,font=f,fill=(0,0,0),anchor='mm')
    b=b.rotate(rot,expand=True,resample=Image.BICUBIC)
    im.paste(b,(int(cx-b.width/2),int(cy-b.height/2)),b)
def arrow(d,p0,p1,bend=60):
    (x0,y0),(x1,y1)=p0,p1; mx,my=(x0+x1)/2,(y0+y1)/2
    dx,dy=x1-x0,y1-y0; L=math.hypot(dx,dy); nx,ny=-dy/L,dx/L
    cx,cy=mx+nx*bend,my+ny*bend
    pts=[((1-t)**2*x0+2*(1-t)*t*cx+t*t*x1,(1-t)**2*y0+2*(1-t)*t*cy+t*t*y1) for t in [i/30 for i in range(31)]]
    d.line(pts,fill=(255,255,255),width=22,joint='curve'); d.line(pts,fill=(230,20,20),width=14,joint='curve')
    ax,ay=pts[-1]; bx,by=pts[-4]; ang=math.atan2(ay-by,ax-bx)
    tip=[(ax+12*math.cos(ang),ay+12*math.sin(ang)),(ax+34*math.cos(ang+2.5),ay+34*math.sin(ang+2.5)),(ax+34*math.cos(ang-2.5),ay+34*math.sin(ang-2.5))]
    d.polygon(tip,fill=(230,20,20),outline=(255,255,255),width=4)
def circle(d,box):
    d.ellipse(box,outline=(255,255,255),width=12); d.ellipse(box,outline=(230,20,20),width=7)
def badge(im):
    d=ImageDraw.Draw(im); f=ImageFont.truetype(F,22)
    d.rounded_rectangle((1110,92,1262,128),radius=8,fill=WHITE); d.text((1186,110),"한국바라기",font=f,fill=(220,20,20),anchor='mm')
def finish(im,top,l1,l2,name):
    d=ImageDraw.Draw(im)
    text(d,top,50,GREEN,76)
    text(d,l1,600,WHITE,58); text(d,l2,672,YEL,62)
    badge(im); im.save(name,quality=93)

# F: 문 앞 리뷰어
im=base('fr/M58BmQ4TVlE_maxres1.jpg',shift=95); d=ImageDraw.Draw(im)
arrow(d,(300,420),(580,345),bend=-70)
bubble(im,"반값 포르쉐!",250,395,rot=-8,size=40)
bubble(im,"이게 현대차?!",1010,470,rot=6,size=32)
finish(im,"“포르쉐를 반값에 판다고?!”","폴란드 자동차 유튜버가 처음 타 본 현대 아이오닉 6N","650마력 밟아 보더니… 반값 포르쉐라 부른 이유","F.jpg")

# G: 파란 차 + 키
im=base('fr/M58BmQ4TVlE_maxresdefault.jpg'); d=ImageDraw.Draw(im)
circle(d,(150,330,430,610))
arrow(d,(760,250),(900,380),bend=-50)
bubble(im,"이게 현대차?!",640,215,rot=-6,size=36)
bubble(im,"N 키!",130,300,rot=-8,size=32)
finish(im,"“650마력이 현대차라고?!”","포르쉐와 비교하던 폴란드 자동차 유튜버","직접 몰아 보고… 결국 ‘반값 포르쉐’라 부른 상황","G.jpg")

# H: 운전대 버튼
im=base('fr/M58BmQ4TVlE_maxres2.jpg'); d=ImageDraw.Draw(im)
circle(d,(715,395,830,490))
arrow(d,(1060,250),(830,420),bend=60)
bubble(im,"이 빨간 버튼?!",1060,215,rot=6,size=34)
finish(im,"“버튼 하나에 650마력?!”","폴란드 리뷰어가 몰아 본 현대 아이오닉 6N","부스트 누르자… 반값 포르쉐 소리 나온 이유","H.jpg")
