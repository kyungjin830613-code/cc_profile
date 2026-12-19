from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
W,H=1280,720
BH='D:/롱폼생성기/fonts/BlackHanSans-Regular.ttf'
def F(s): return ImageFont.truetype(BH,s)
f16=Image.open('f16_full.png').convert('RGB')  # 1920x1080, content y~150-860
f16=f16.crop((200,150,1720,860)).filter(ImageFilter.UnsharpMask(3,160,2))
fa=Image.open('fa50_src.jpg').convert('RGB')     # 1920x1371
fa=fa.crop((150,250,1750,1150))
def fit(im,w,h):
    r=max(w/im.width,h/im.height); im=im.resize((int(im.width*r),int(im.height*r)),Image.LANCZOS)
    x=(im.width-w)//2; y=(im.height-h)//2; return im.crop((x,y,x+w,y+h))
L=fit(f16,700,H); R=fit(fa,760,H)
L=ImageEnhance.Contrast(L).enhance(1.15); R=ImageEnhance.Contrast(R).enhance(1.15); R=ImageEnhance.Color(R).enhance(1.1)
L=ImageEnhance.Brightness(ImageEnhance.Contrast(L).enhance(1.25)).enhance(0.85)
bg=Image.new('RGB',(W,H)); bg.paste(R,(W-760,0))
mask=Image.new('L',(W,H),0); md=ImageDraw.Draw(mask); md.polygon([(0,0),(690,0),(560,H),(0,H)],fill=255)
Lc=Image.new('RGB',(W,H)); Lc.paste(L,(0,0)); bg.paste(Lc,(0,0),mask)
d=ImageDraw.Draw(bg)
d.line([(690,0),(560,H)],fill=(255,214,0),width=10)
# bottom dark gradient
g=Image.new('L',(1,H)); 
for y in range(H): g.putpixel((0,y), int(max(0,min(235,(y-400)*0.9))))
bg.paste(Image.new('RGB',(W,H),(8,12,24)),(0,0),g.resize((W,H)))
d=ImageDraw.Draw(bg)
def tag(x,y,t,fill,fg=(255,255,255),s=34,pad=14):
    f=F(s); b=d.textbbox((0,0),t,font=f); w=b[2]-b[0]; h=b[3]-b[1]
    d.polygon([(x,y),(x+w+pad*2+14,y),(x+w+pad*2,y+h+pad*2),(x,y+h+pad*2)],fill=fill)
    d.text((x+pad,y+pad-b[1]),t,font=f,fill=fg)
tag(0,24,'페루의 선택',(220,20,40))
# 반한세계 badge
f=F(34); t='반한세계'; b=d.textbbox((0,0),t,font=f)
d.rectangle([(1090,22),(1258,22+60)],fill=(255,255,255)); d.polygon([(1100,30),(1112,30),(1102,74),(1090,74)],fill=(220,20,40))
d.text((1120,22+30-(b[1]+b[3])//2),t,font=f,fill=(15,15,25))
# labels
tag(30,300,'미국 F-16 24대 계약',(20,40,110),s=36)
tag(860,300,'한국 FA-50',(220,20,40),s=36)
# peru flag small center-top
fx,fy=560,110; d.rectangle([(fx-4,fy-4),(fx+150+4,fy+100+4)],fill=(255,255,255))
d.rectangle([(fx,fy),(fx+50,fy+100)],fill=(217,16,35)); d.rectangle([(fx+50,fy),(fx+100,fy+100)],fill=(255,255,255)); d.rectangle([(fx+100,fy),(fx+150,fy+100)],fill=(217,16,35))
# VS
f=F(110); d.text((585,330),'VS',font=f,fill=(255,214,0),stroke_width=8,stroke_fill=(0,0,0))
def line(y,t,col,s):
    f=F(s); d.text((40,y),t,font=f,fill=col,stroke_width=9,stroke_fill=(0,0,0))
    return d.textbbox((40,y),t,font=f,stroke_width=9)
b1=line(470,'F-16 24대 사 놓고',(255,255,255),104)
b2=line(585,'한국 전투기 부품 만든다?!',(255,226,0),104)
print(b1,b2)
bg.save('thumb_peru_v2.jpg',quality=93)
bg.resize((360,203),Image.LANCZOS).save('phone360.png')
