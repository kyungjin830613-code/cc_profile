from PIL import Image,ImageDraw,ImageFont
BH='/root/.fonts/BlackHanSans-Regular.ttf'; PR='/root/.fonts/Pretendard-Bold.otf'
def build(src,lines,out,badge=None):
    im=Image.open(src).convert('RGB').resize((1280,720)); d=ImageDraw.Draw(im)
    y=150
    for txt,col,sz in lines:
        f=ImageFont.truetype(BH,sz)
        for dx in range(-6,7,2):
            for dy in range(-6,7,2): d.text((70+dx,y+dy),txt,font=f,fill='black')
        d.text((70,y),txt,font=f,fill=col); y+=sz+25
    if badge:
        f=ImageFont.truetype(PR,40); w=d.textlength(badge,font=f)
        d.rounded_rectangle((66,70,66+w+36,132),14,fill=(230,40,40)); d.text((84,76),badge,font=f,fill='white')
    d.text((70,650),'AI 연출 이미지',font=ImageFont.truetype(PR,22),fill=(200,200,200))
    im.save(out,quality=92)
build('a.png',[('엉덩이 꺼지면',"white",118),('넘어집니다',(255,70,60),130)],'A.jpg','60대 필수')
build('b.png',[('새벽 3시',"white",130),('깨는 진짜 범인',(255,215,0),104)],'B.jpg','수면제 말고')
build('c.png',[('손힘이',"white",130),('수명입니다',(255,70,60),130)],'C.jpg','악력 검사')
ims=[Image.open(f) for f in ['A.jpg','B.jpg','C.jpg']]
o=Image.new('RGB',(1280,2160+40),'white')
for i,x in enumerate(ims): o.paste(x,(0,i*740))
o.resize((640,1100)).save('board.jpg',quality=88)
# phone size check
for f in ['A','B','C']: Image.open(f+'.jpg').resize((360,203)).save(f+'_m.jpg')
