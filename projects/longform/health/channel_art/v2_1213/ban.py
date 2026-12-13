from PIL import Image, ImageDraw, ImageFont, ImageFilter
F='/root/.fonts/Pretendard-Bold.otf'
W,H=2560,1440; SX,SY,SW,SH=507,508,1546,423
def font(s): return ImageFont.truetype(F,s)
def texts(d,cx):
    d.text((cx,620),'부부 몸 성적표',font=font(124),fill='white',anchor='mm',stroke_width=6,stroke_fill='#0a0a1a')
    d.text((cx,742),'60대부터 알아야 할 몸 이야기',font=font(56),fill='#ffe14d',anchor='mm',stroke_width=4,stroke_fill='#0a0a1a')
    d.text((cx,830),'매주 화·금 저녁 7시',font=font(48),fill='white',anchor='mm',stroke_width=4,stroke_fill='#0a0a1a')
def feather(sz,r=40):
    m=Image.new('L',sz,0); ImageDraw.Draw(m).rectangle((r,r,sz[0]-r,sz[1]),fill=255)
    return m.filter(ImageFilter.GaussianBlur(r/2))
# Version 1: couple
b=Image.open('B1.png').convert('RGB')  # 1344x752
row=b.crop((0,10,1344,40)).resize((1344,1)).resize((W,H))
can=row.copy()
wom=b.crop((0,220,240,620)); man=b.crop((1104,220,1344,620))
s=SH/400*1.0
wom=wom.resize((int(240*s),int(400*s))); man=man.resize((int(240*s),int(400*s)))
can.paste(wom,(SX,SY+SH-wom.size[1]),feather(wom.size))
can.paste(man,(SX+SW-man.size[0],SY+SH-man.size[1]),feather(man.size))
d=ImageDraw.Draw(can); texts(d,W//2); can.save('banner_v1_couple.jpg',quality=92)
# Version 2: abstract + logo icon
b2=Image.open('B2.png').convert('RGB').resize((W,H))
lg=Image.open('L1.png').convert('RGB'); lg=lg.crop((60,60,lg.size[0]-60,lg.size[1]-60)).resize((380,380))
m=Image.new('L',lg.size,0); ImageDraw.Draw(m).ellipse((0,0,380,380),fill=255); m=m.filter(ImageFilter.GaussianBlur(8))
b2.paste(lg,(SX+40,SY+22),m)
d=ImageDraw.Draw(b2); texts(d,SX+40+380+(SW-460)//2); b2.save('banner_v2_icon.jpg',quality=92)
# phone preview: safe area crop at 360 wide + desktop strip
for n in ['banner_v1_couple','banner_v2_icon']:
    im=Image.open(n+'.jpg'); im.crop((SX,SY,SX+SW,SY+SH)).resize((720,197)).save(n+'_phone.jpg')
    im.crop((0,(H-423)//2,W,(H+423)//2)).resize((1280,212)).save(n+'_pc.jpg')
# logos with circle preview
sheet=Image.new('RGB',(1500,700),'#f2f2f2'); d=ImageDraw.Draw(sheet)
for i,n in enumerate(['L1','L2','L3']):
    lg=Image.open(n+'.png').convert('RGB').resize((800,800)); lg.save(f'logo_{n}_800.jpg',quality=92)
    big=lg.resize((400,400)); m=Image.new('L',(400,400),0); ImageDraw.Draw(m).ellipse((0,0,400,400),fill=255)
    sheet.paste(big,(i*500+50,40),m)
    for j,sz in enumerate([96,48]):
        sm=lg.resize((sz,sz)); mm=Image.new('L',(sz,sz),0); ImageDraw.Draw(mm).ellipse((0,0,sz,sz),fill=255)
        sheet.paste(sm,(i*500+120+j*160,500),mm)
sheet.save('logo_sheet.jpg',quality=90)
