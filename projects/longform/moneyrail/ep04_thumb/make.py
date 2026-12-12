from PIL import Image, ImageDraw, ImageFont
F='/home/user/cc_profile/projects/longform/gunggeum/test01/font/Pretendard-Black.otf'
import os
if not os.path.exists(F): F=F.replace('Black','Bold')
def font(s): return ImageFont.truetype(F,s)
W,H=1280,720
def center(d,y,parts,size,stroke=14,maxw=1080):
    # parts: [(text,color)]
    f=font(size)
    while sum(d.textlength(t,font=f) for t,_ in parts)>maxw: size-=4; f=font(size)
    x=(W-sum(d.textlength(t,font=f) for t,_ in parts))/2
    for t,c in parts:
        d.text((x,y),t,font=f,fill=c,stroke_width=stroke,stroke_fill=(0,0,0)); x+=d.textlength(t,font=f)
def box(d,xy,t,col,anchor='l'):
    f=font(46); w=d.textlength(t,font=f); x,y=xy
    if anchor=='r': x=x-w-40
    d.rounded_rectangle([x,y,x+w+40,y+76],18,fill=(255,255,255),outline=col,width=6)
    d.text((x+20,y+10),t,font=f,fill=col)
G,R,Y,Wh=(30,130,60),(220,30,30),(255,214,0),(255,255,255)
def make(out,l1,l2,b1,b2):
    im=Image.open('raw2.png').convert('RGB').resize((W,H),Image.LANCZOS)
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for y in range(380,H): od.line([(0,y),(W,y)],fill=(0,0,0,int(150*(y-380)/(H-380))))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB'); d=ImageDraw.Draw(im)
    box(d,(40,30),b1,G); box(d,(W-40,30),b2,R,'r')
    center(d,420,l1,96); center(d,540,l2,124,16,maxw=1040)
    im.save(out,quality=92)
make('mr4_A.jpg',[('간소화만 믿으면',Wh)],[('최대 ',Y),('170만 원',R),(' 날립니다',Y)],'서류 챙김','간소화만 누름')
make('mr4_B.jpg',[('같은 월급인데',Wh)],[('나만 ',Y),('덜',R),(' 돌려받았다',Y)],'안 뜨는 공제 7개','12/31 마감')
make('mr4_C.jpg',[('간소화에 안 뜹니다',Wh)],[('모르면 그냥 ',Y),('손해',R)],'안경 50만','월세 170만')
ims=[Image.open(f'mr4_{k}.jpg') for k in 'ABC']
c=Image.new('RGB',(W,H*3+40),'white')
for i,im in enumerate(ims): c.paste(im,(0,i*740))
c.save('mr4_ABC.jpg',quality=85)
p=Image.new('RGB',(360*3+20,203),'white')
for i,im in enumerate(ims): p.paste(im.resize((360,203)),(i*370,0))
p.save('phone4.jpg',quality=90)
make('mr4_D.jpg',[('똑같이 연말정산 했는데',Wh)],[('환급 ',Y),('170만 원',R),(' 차이',Y)],'서류 챙김 +170만','간소화만 0원')
im=Image.open('mr4_D.jpg'); im.resize((360,203)).save('phone4_D.jpg',quality=90)
