from PIL import Image, ImageDraw, ImageFont
# 배경: Higgsfield job A=c82ca5ff, B=4dc98e85, C=4ef4dceb (bgA/B/C.png로 받아서 실행)
F='/home/user/cc_profile/projects/longform/gunggeum/test01/font/Pretendard-Bold.otf'
f=lambda s: ImageFont.truetype(F,s)
Y=(255,206,0); W=(255,255,255); K=(0,0,0)
def t(d,xy,s,size,fill,stroke=12,anchor='la'):
    d.text(xy,s,font=f(size),fill=fill,stroke_width=stroke,stroke_fill=K,anchor=anchor)
def bg(p): return Image.open(p).convert('RGB').resize((1280,720),Image.LANCZOS)
# A
im=bg('bgA.png'); d=ImageDraw.Draw(im)
t(d,(44,40),'멀쩡한 날개',88,W)
t(d,(44,150),'일부러 꺾는다',118,Y,14)
t(d,(1240,690),'150% 시험',104,W,13,'rd')
im.save('byeol_ep01_A.jpg',quality=92)
# B
im=bg('bgB.png'); d=ImageDraw.Draw(im)
def check(cx,cy,r):
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(30,170,70),outline=W,width=6)
    d.line([(cx-r*.5,cy),(cx-r*.1,cy+r*.4),(cx+r*.5,cy-r*.4)],fill=W,width=int(r*.28),joint='curve')
def cross(cx,cy,r):
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(220,30,30),outline=W,width=6)
    for a,b in [((-1,-1),(1,1)),((-1,1),(1,-1))]:
        d.line([(cx+a[0]*r*.45,cy+a[1]*r*.45),(cx+b[0]*r*.45,cy+b[1]*r*.45)],fill=W,width=int(r*.28))
t(d,(30,30),'7.6m 휘어도',84,W)
t(d,(30,130),'멀쩡',110,Y,14)
check(330,200,58)
t(d,(670,30),'1.45배에서',84,W)
t(d,(670,130),'뚝',110,Y,14)
cross(860,200,58)
im.save('byeol_ep01_B.jpg',quality=92)
# C
im=bg('bgC.png'); d=ImageDraw.Draw(im)
t(d,(44,36),'멀쩡한 날개를',80,W,11)
t(d,(40,130),'왜 부러뜨려?',130,Y,15)
cx,cy,r=1095,555,105
for w_,c in [(22,K),(14,Y)]:
    d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=c,width=w_)
im.save('byeol_ep01_C.jpg',quality=92)
