from PIL import Image, ImageDraw, ImageFont
F='/home/user/cc_profile/projects/longform/gunggeum/test01/font/Pretendard-Bold.otf'
def font(s): return ImageFont.truetype(F,s)
def txt(d,xy,t,s,fill,stroke=10):
    d.text(xy,t,font=font(s),fill=fill,stroke_width=stroke,stroke_fill=(0,0,0))
def make(bg,out,l1,l2,badge,badgecol,sub):
    im=Image.open(bg).convert('RGB').resize((1280,720),Image.LANCZOS)
    ov=Image.new('RGBA',im.size,(0,0,0,0)); od=ImageDraw.Draw(ov)
    for x in range(700):
        od.line([(x,0),(x,720)],fill=(0,0,0,int(170*(1-x/700))))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB')
    d=ImageDraw.Draw(im)
    txt(d,(48,60),l1,92,(255,255,255))
    txt(d,(48,175),l2,112,(255,214,0),12)
    f=font(64); w=d.textlength(badge,font=f)
    d.rounded_rectangle([40,345,40+w+56,455],22,fill=badgecol,outline=(255,255,255),width=5)
    d.text((68,358),badge,font=f,fill=(255,255,255))
    txt(d,(48,490),sub,52,(255,255,255),8)
    im.save(out,quality=92)
make('bg1.png','byeol_ep01_an1.jpg','멀쩡한 날개를','일부러 꺾는다','150% 버텨야 합격',(214,30,30),'안 부러지면 더 문제?')
make('bg2.png','byeol_ep01_an2.jpg','새 구명보트를','일부러 뒤집는다','혼자 일어나야 합격',(214,30,30),'못 일어나면 불합격')
