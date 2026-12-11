from PIL import Image, ImageDraw, ImageFont
F='/home/user/cc_profile/projects/longform/gunggeum/test01/font/Pretendard-Bold.otf'
def font(s): return ImageFont.truetype(F,s)
def txt(d,xy,t,s,fill,stroke=12):
    d.text(xy,t,font=font(s),fill=fill,stroke_width=stroke,stroke_fill=(0,0,0))
def make(bg,out,l1,l2,badge,sub=None):
    im=Image.open(bg).convert('RGB').resize((1280,720),Image.LANCZOS)
    d=ImageDraw.Draw(im)
    txt(d,(44,40),l1,96,(255,255,255))
    txt(d,(44,160),l2,112,(255,214,0),14)
    f=font(84); w=d.textlength(badge,font=f)
    d.rounded_rectangle([44,330,44+w+60,460],24,fill=(214,30,30),outline=(255,255,255),width=6)
    d.text((74,346),badge,font=f,fill=(255,255,255))
    if sub: txt(d,(44,500),sub,64,(255,255,255),10)
    im.save(out,quality=92)
make('ep02_bg2.png','byeol_ep02_an1.jpg','빌딩 꼭대기에','쇠공을 매단 이유','660톤','태풍이 오면 움직인다')
make('ep02_bg1.png','byeol_ep02_an2.jpg','101층 꼭대기','660톤 쇠공의 정체','태풍·지진 대비')
make('ep02_bg2.png','byeol_ep02_an3.jpg','이 쇠공이 없으면','빌딩이 흔들린다','660톤','일부러 매달았다')
