from PIL import Image, ImageDraw, ImageFont, ImageEnhance
PB='/tmp/claude-0/-home-user-cc-profile/4a82aa08-5055-5e15-9a07-1d1ba3ac8536/scratchpad/fonts2/Pretendard-Black.otf'
G=(82,255,0);Y=(255,232,0);W=(255,255,255);K=(0,0,0)
SX=0.88
def timg(t,size,col,st):
    f=ImageFont.truetype(PB,size); b=ImageDraw.Draw(Image.new('RGB',(1,1))).textbbox((0,0),t,font=f,stroke_width=st)
    im=Image.new('RGBA',(b[2]-b[0]+4,b[3]-b[1]+4),(0,0,0,0))
    ImageDraw.Draw(im).text((2-b[0],2-b[1]),t,font=f,fill=col,stroke_width=st,stroke_fill=K)
    return im.resize((int(im.width*SX),im.height),Image.LANCZOS)
def band(im,t,cy,col,size,maxw=1256,st=None):
    while True:
        s=st if st else max(5,size//10)
        ti=timg(t,size,col,s)
        if ti.width<=maxw or size<30: break
        size-=2
    im.paste(ti,((1280-ti.width)//2,int(cy-ti.height/2)),ti)
def oval(im,t,cx,cy,w,h,tail):
    d=ImageDraw.Draw(im)
    d.polygon([(cx-18,cy+h//2-10),(cx+18,cy+h//2-10),tail],fill=W,outline=K)
    d.ellipse((cx-w//2,cy-h//2,cx+w//2,cy+h//2),fill=W,outline=K,width=4)
    d.polygon([(cx-15,cy+h//2-8),(cx+15,cy+h//2-8),(tail[0]+(2 if tail[0]>cx else -2),tail[1]-6)],fill=W)
    lines=t.split('\n')
    for i,l in enumerate(lines):
        ti=timg(l,34,K,0); im.paste(ti,(cx-ti.width//2,int(cy+(i-(len(lines)-1)/2)*38-ti.height/2)),ti)
def qmark(im,x,y,s=62):
    ti=timg("?!!",s,Y,6); im.paste(ti,(x-ti.width//2,y-ti.height//2),ti)
def circle_inset(im,src,box,center,r):
    c=src.crop(box).resize((2*r,2*r)); m=Image.new('L',(2*r,2*r),0); ImageDraw.Draw(m).ellipse((0,0,2*r,2*r),fill=255)
    im.paste(c,(center[0]-r,center[1]-r),m); d=ImageDraw.Draw(im)
    d.ellipse((center[0]-r,center[1]-r,center[0]+r,center[1]+r),outline=(230,20,20),width=7)
def label(im,t,cx,cy,size=40):
    ti=timg(t,size,K,0); w,h=ti.width+44,ti.height+26; d=ImageDraw.Draw(im)
    d.rounded_rectangle((cx-w//2,cy-h//2,cx+w//2,cy+h//2),20,fill=W,outline=K,width=5); im.paste(ti,(cx-w//2+22,cy-h//2+13),ti)
def bubble(im,t,cx,cy,size=46,tail_up=True):
    ti=timg(t,size,K,0); w,h=ti.width+60,ti.height+34; d=ImageDraw.Draw(im); x0,y0=cx-w//2,cy-h//2
    if tail_up: d.polygon([(cx-20,y0+4),(cx+6,y0-34),(cx+18,y0+4)],fill=Y,outline=K,width=5)
    d.rounded_rectangle((x0,y0,x0+w,y0+h),22,fill=Y,outline=K,width=5)
    if tail_up: d.polygon([(cx-17,y0+6),(cx+6,y0-27),(cx+15,y0+6)],fill=Y)
    im.paste(ti,(x0+30,y0+17),ti)
def build(src,top,l1,l2,out,deco,ai=True):
    im=Image.new('RGB',(1280,720),K)
    s=Image.open(src).convert('RGB'); s=ImageEnhance.Color(s).enhance(1.15)
    mid=s.resize((1280,int(1280*s.size[1]/s.size[0])))
    top_h,bot_h=92,150; area=720-top_h-bot_h
    off=deco.get('yoff',(mid.size[1]-area)//2); off=max(0,min(off,mid.size[1]-area))
    im.paste(mid.crop((0,off,1280,off+area)),(0,top_h))
    band(im,top,top_h//2+1,G,86)
    deco['fn'](im,mid,off,top_h)
    if deco.get('big'):
        g=Image.new('L',(1280,720),0); gd=ImageDraw.Draw(g)
        for y in range(top_h+area-120,top_h+area): gd.line((0,y,1280,y),fill=int(220*(y-(top_h+area-120))/120))
        im.paste(Image.new('RGB',(1280,720),K),(0,0),g)
        band(im,l1,top_h+area+12,W,104,st=9); band(im,l2,top_h+area+104,Y,80,maxw=deco.get('l2w',1256),st=8)
    else:
        band(im,l1,top_h+area+38,W,70); band(im,l2,top_h+area+110,Y,70,maxw=deco.get('l2w',1256))
    if ai:
        d=ImageDraw.Draw(im); f=ImageFont.truetype('/root/.fonts/Pretendard-Bold.otf',15)
        d.text((1268,top_h+24),"AI 연출 이미지",font=f,fill=(235,235,235),anchor='rb',stroke_width=2,stroke_fill=K)
    im.save(out,quality=93)
