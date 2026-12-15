from PIL import Image,ImageDraw,ImageFont
BH='/root/.fonts/BlackHanSans-Regular.ttf'; PR='/root/.fonts/Pretendard-Bold.otf'
def txt(d,xy,s,f,col,o=7):
    x,y=xy
    for dx in range(-o,o+1,2):
        for dy in range(-o,o+1,2): d.text((x+dx,y+dy),s,font=f,fill='black')
    d.text((x,y),s,font=f,fill=col)
def badge(d,x,y,s,bg,sz=40):
    f=ImageFont.truetype(PR,sz); w=d.textlength(s,font=f)
    d.rounded_rectangle((x,y,x+w+36,y+sz+22),14,fill=bg); d.text((x+18,y+6),s,font=f,fill='white')
def foot(d): d.text((40,680),'AI 연출 이미지',font=ImageFont.truetype(PR,20),fill=(170,170,170))
# B1 split
im=Image.open('v2_a.png').convert('RGB').resize((1280,720)); d=ImageDraw.Draw(im)
f=ImageFont.truetype(BH,104)
s1,s2='엉덩이 꺼지면 ','넘어집니다'
w1=d.textlength(s1,font=f); w2=d.textlength(s2,font=f); x=(1280-w1-w2)/2
txt(d,(x,40),s1,f,'white'); txt(d,(x+w1,40),s2,f,(255,70,60))
badge(d,150,560,'꺼진 엉덩이',(220,40,40),44); badge(d,860,560,'살아난 엉덩이',(30,160,70),44)
foot(d); im.save('B1.jpg',quality=92)
# B2 fall
im=Image.open('v2_b.png').convert('RGB').resize((1280,720)); d=ImageDraw.Draw(im)
badge(d,66,90,'60대 필수',(230,40,40))
txt(d,(66,180),'엉덩이 꺼지면',ImageFont.truetype(BH,124),'white')
txt(d,(66,330),'넘어집니다',ImageFont.truetype(BH,150),(255,70,60))
foot(d); im.save('B2.jpg',quality=92)
# B3 red->green
im=Image.open('v2_c.png').convert('RGB').resize((1280,720)); d=ImageDraw.Draw(im)
badge(d,66,90,'60대 필수',(230,40,40))
txt(d,(66,180),'엉덩이 꺼지면',ImageFont.truetype(BH,112),'white')
txt(d,(66,320),'넘어집니다',ImageFont.truetype(BH,136),(255,70,60))
foot(d); im.save('B3.jpg',quality=92)
ims=[Image.open(f) for f in ['A.jpg','B1.jpg','B2.jpg','B3.jpg']]
o=Image.new('RGB',(1280*2+20,720*2+20),'white')
for i,x in enumerate(ims): o.paste(x,((i%2)*1300,(i//2)*740))
o.resize((1290,730)).save('board_v2.jpg',quality=88)
m=Image.new('RGB',(360*4+30,203),'white')
for i,x in enumerate(ims): m.paste(x.resize((360,203)),(i*370,0))
m.save('board_v2_phone.jpg',quality=90)
