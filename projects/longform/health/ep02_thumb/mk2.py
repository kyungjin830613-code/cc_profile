from PIL import Image, ImageDraw, ImageFont
F='/root/.fonts/Pretendard-Bold.otf'
def f(s): return ImageFont.truetype(F,s)
def txt(d,xy,s,size,fill,anchor='mm',sw=10):
    d.text(xy,s,font=f(size),fill=fill,anchor=anchor,stroke_width=sw,stroke_fill='black')
def label(d,cx,cy,s,bg,size):
    fo=f(size); b=d.textbbox((cx,cy),s,font=fo,anchor='mm'); p=18
    d.rounded_rectangle((b[0]-p,b[1]-p+4,b[2]+p,b[3]+p),16,fill=bg,outline='white',width=6)
    d.text((cx,cy),s,font=fo,fill='white',anchor='mm')
for n in 'BAC':
    im=Image.open(n+'.png').convert('RGB').resize((1280,720))
    ov=Image.new('RGBA',(1280,720),(0,0,0,0)); od=ImageDraw.Draw(ov)
    for y in range(240): od.line((0,y,1280,y),fill=(0,0,0,int(200*(1-y/240)**0.8)))
    for y in range(540,720): od.line((0,y,1280,y),fill=(0,0,0,int(210*((y-540)/180)**0.8)))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB'); d=ImageDraw.Draw(im)
    txt(d,(640,70),'영국 8만 명, 6년 추적 결과',80,'white')
    label(d,315,182,'밤 10시 취침',('#1565d8'),60)
    label(d,965,182,'새벽 1시 취침','#d62418',60)
    d.ellipse((568,288,712,432),fill='#ffd21f',outline='black',width=6)
    d.text((640,360),'VS',font=f(72),fill='black',anchor='mm')
    txt(d,(70,632),'심장병 위험 ',108,'white',anchor='lm',sw=12)
    w=d.textlength('심장병 위험 ',font=f(108))
    txt(d,(70+w,632),'차이는?',108,'#ffe14d',anchor='lm',sw=12)
    im.save(f'thumb2_{n}.jpg',quality=93); im.resize((360,203)).save(f'phone2_{n}.jpg')
s=Image.new('RGB',(1920,600),'white')
for i,n in enumerate('BAC'):
    s.paste(Image.open(f'thumb2_{n}.jpg').resize((640,360)),(i*640,0)); s.paste(Image.open(f'phone2_{n}.jpg'),(i*640+140,380))
s.save('sheet2.jpg',quality=90)
