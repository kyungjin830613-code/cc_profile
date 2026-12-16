from PIL import Image,ImageDraw,ImageFont
F='/tmp/claude-0/-home-user-cc-profile/4a82aa08-5055-5e15-9a07-1d1ba3ac8536/scratchpad/fonts2/Pretendard-Black.otf'
f=lambda s: ImageFont.truetype(F,s)
Y=(255,206,0);W=(255,255,255);K=(0,0,0)
def bg(p,dark=None):
    im=Image.open(p).convert('RGB').resize((1280,720),Image.LANCZOS)
    if dark:
        ov=Image.new('RGBA',(1280,720),(0,0,0,0));od=ImageDraw.Draw(ov)
        x0,x1,a=dark
        for x in range(1280):
            al=int(a*max(0,min(1,(x1-x)/(x1-x0)))) if x<x1 else 0
            od.line([(x,0),(x,720)],fill=(0,0,0,al))
        im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB')
    return im
def fit(d,t,s,maxw):
    while d.textlength(t,font=f(s))>maxw: s-=2
    return s
def txt(d,xy,t,s,col,maxw=1180,st=12):
    s=fit(d,t,s,maxw);d.text(xy,t,font=f(s),fill=col,stroke_width=st,stroke_fill=K);return s
def pill(d,xy,t,s=40):
    x,y=xy;w=d.textlength(t,font=f(s))
    d.rounded_rectangle([x,y,x+w+44,y+s+28],radius=16,fill=(225,30,30));d.text((x+22,y+10),t,font=f(s),fill=W)
def mark(d):
    d.text((1262,700),'AI 연출 이미지',font=f(20),fill=(235,235,235),anchor='rd',stroke_width=2,stroke_fill=K)
def save(im,n):
    im.save(n,quality=92);im.resize((360,203),Image.LANCZOS).save(n.replace('.jpg','_phone.jpg'),quality=90)
# A
im=bg('src/k1.png');d=ImageDraw.Draw(im)
txt(d,(40,30),'KTX 유리창 깬 범인',100,W,760)
txt(d,(40,150),'기차 밑 얼음이었다',112,Y,760,14)
pill(d,(44,300),'5년간 1,021장 파손');mark(d);save(im,'thumb_A_culprit.jpg')
# B
im=bg('src/k2.png',(0,760,170));d=ImageDraw.Draw(im)
txt(d,(40,40),'금 간 유리창',104,W,640)
txt(d,(40,170),'그대로 달린다?',112,Y,660,14)
pill(d,(44,330),'한 장 455만 원');mark(d);save(im,'thumb_B_crack.jpg')
# C
im=bg('src/k3.png');d=ImageDraw.Draw(im)
ov=Image.new('RGBA',(1280,720),(0,0,0,0));od=ImageDraw.Draw(ov)
for y in range(0,330): od.line([(0,y),(1280,y)],fill=(0,0,0,int(170*(1-y/330))))
im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB');d=ImageDraw.Draw(im)
txt(d,(40,24),'이 얼음이',100,W,700)
txt(d,(40,140),'유리창을 깬다',112,Y,760,14)
pill(d,(860,40),'겨울 파손 51%')
cx,cy,r=330,470,140
for w_,c in [(22,K),(13,(255,40,40))]: d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=c,width=w_)
mark(d);save(im,'thumb_C_ice.jpg')
