from PIL import Image, ImageDraw, ImageFont
F='/root/.fonts/Pretendard-Bold.otf'
def f(s): return ImageFont.truetype(F,s)
def txt(d,xy,s,size,fill,anchor='mm',sw=10,sc='black'):
    d.text(xy,s,font=f(size),fill=fill,anchor=anchor,stroke_width=sw,stroke_fill=sc)
def label(d,cx,cy,s,bg,size=50):
    fo=f(size); b=d.textbbox((cx,cy),s,font=fo,anchor='mm'); p=16
    d.rounded_rectangle((b[0]-p,b[1]-p,b[2]+p,b[3]+p),14,fill=bg,outline='white',width=5)
    d.text((cx,cy),s,font=fo,fill='white',anchor='mm')
for n,light in [('A',False),('B',False),('C',True)]:
    im=Image.open(n+'.png').convert('RGB').resize((1280,716)).crop((0,0,1280,716))
    im=im.resize((1280,720)); d=ImageDraw.Draw(im)
    # top dark band for legibility
    ov=Image.new('RGBA',(1280,720),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for y in range(150): od.line((0,y,1280,y),fill=(0,0,0,int(170*(1-y/150))))
    for y in range(520,720): od.line((0,y,1280,y),fill=(0,0,0,int(190*((y-520)/200))))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB'); d=ImageDraw.Draw(im)
    txt(d,(640,72),'똑같이 7시간 잤는데',84,'white')
    label(d,320,175,'밤 10시 취침 아내','#1f6fd1',44)
    label(d,960,175,'새벽 1시 취침 남편','#d12a1f',44)
    txt(d,(640,360),'VS',96,'#ffe14d',sw=10)
    txt(d,(80,625),'심장 차이는?',120,'#ffe14d',anchor='lm',sw=12)
    im.save(f'thumb_{n}.jpg',quality=92)
    im.resize((360,203)).save(f'phone_{n}.jpg')
