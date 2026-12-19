# 머니레일 썸네일 휴대폰 잘림 수정 (12-19). 큰 글 2줄을 위로 올리고 폭을 줄여
# 오른쪽 아래 재생시간 표시(x>1000, y>600)와 좌우 가장자리(각 150px)에 글자가 닿지 않게 한다.
from PIL import Image, ImageDraw, ImageFont
import os
B='/home/user/cc_profile/projects/longform/moneyrail/'
F='/home/user/cc_profile/projects/longform/gunggeum/test01/font/Pretendard-Black.otf'
if not os.path.exists(F): F=F.replace('Black','Bold')
font=lambda s: ImageFont.truetype(F,s)
W,H=1280,720
G,R,Y,Wh=(30,130,60),(220,30,30),(255,214,0),(255,255,255)
def center(d,y,parts,size,stroke,maxw):
    f=font(size)
    while sum(d.textlength(t,font=f) for t,_ in parts)>maxw: size-=2; f=font(size)
    x=(W-sum(d.textlength(t,font=f) for t,_ in parts))/2
    for t,c in parts:
        d.text((x,y),t,font=f,fill=c,stroke_width=stroke,stroke_fill=(0,0,0)); x+=d.textlength(t,font=f)
    return d.textbbox(((W-sum(d.textlength(t,font=f) for t,_ in parts))/2,y),''.join(t for t,_ in parts),font=f,stroke_width=stroke)
def box(d,xy,t,col,anchor='l'):
    f=font(46); w=d.textlength(t,font=f); x,y=xy
    if anchor=='r': x=x-w-40
    d.rounded_rectangle([x,y,x+w+40,y+76],18,fill=(255,255,255),outline=col,width=6)
    d.text((x+20,y+10),t,font=f,fill=col)
def make(raw,out,l1,l2,b1,b2):
    im=Image.open(B+raw).convert('RGB').resize((W,H),Image.LANCZOS)
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for y in range(250,H): od.line([(0,y),(W,y)],fill=(0,0,0,int(170*min(1,(y-250)/250))))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB'); d=ImageDraw.Draw(im)
    box(d,(40,30),b1,G); box(d,(W-40,30),b2,R,'r')
    a=center(d,345,l1,84,12,900); b=center(d,450,l2,112,14,960)
    assert b[3]<=600 and a[0]>=150 and b[0]>=150, (out,a,b)
    im.save(B+'mobile_fix_1219/'+out,quality=92); return im
ims=[
 make('ep02_thumb_redo/raw_A.png','mr2_mobile.jpg',[('신용카드만 긁으면',Wh)],[('13월에 ',Y),('웁니다',R)],'+16만 원','16만 원 놓침'),
 make('ep03_thumb_redo/raw.png','mr3_mobile.jpg',[('똑같이 900만 원 넣었는데',Wh)],[('환급 ',Y),('4배',R),(' 차이',Y)],'148만 원 환급','33만 원뿐'),
 make('ep04_thumb/raw2.png','mr4_mobile.jpg',[('간소화만 믿으면',Wh)],[('최대 ',Y),('170만 원',R),(' 날립니다',Y)],'서류 챙김','간소화만 누름'),
]
# 휴대폰 목록 모양 확인판: 가로 360px + 오른쪽 아래 재생시간 표시 흉내
p=Image.new('RGB',(370*3,215),'white')
for i,im in enumerate(ims):
    s=im.resize((360,203)); d=ImageDraw.Draw(s)
    d.rounded_rectangle([290,172,354,197],5,fill=(0,0,0)); d.text((296,174),'14:07',font=font(18),fill='white')
    p.paste(s,(i*370,6))
p.save(B+'mobile_fix_1219/phone_check.jpg',quality=90)

# 1편: 원본 그림이 없어 기존 썸네일 위쪽 장면(0~430px)을 살리고, 아래 옛 글자는 바로 위 철로·풀밭 띠를 늘려 흐리게 덮은 뒤 새 글자를 올린다.
from PIL import ImageFilter, ImageOps
im=Image.open(B+'ep01_thumbnail_v2.jpg').convert('RGB')
strip=im.crop((0,405,W,430)).resize((W,330)).filter(ImageFilter.GaussianBlur(18))
m=Image.new('L',(W,330),255); md=ImageDraw.Draw(m)
for y in range(50): md.line([(0,y),(W,y)],fill=int(255*y/50))
im.paste(strip,(0,390),m)
ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
for y in range(250,H): od.line([(0,y),(W,y)],fill=(0,0,0,int(200*min(1,(y-250)/220))))
im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB'); d=ImageDraw.Draw(im)
a=center(d,345,[('같은 연봉인데',Wh)],88,12,900); b=center(d,450,[('13월의 ',Y),('벌금',R)],120,15,960)
assert b[3]<=600
im.save(B+'mobile_fix_1219/mr1_mobile.jpg',quality=92)
s=im.resize((360,203)); d=ImageDraw.Draw(s); d.rounded_rectangle([290,172,354,197],5,fill=(0,0,0)); d.text((296,174),'14:22',font=font(18),fill='white'); s.save(B+'mobile_fix_1219/phone_check_ep01.jpg',quality=90)
