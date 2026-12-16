from PIL import Image,ImageDraw,ImageFont
F='/tmp/claude-0/-home-user-cc-profile/4a82aa08-5055-5e15-9a07-1d1ba3ac8536/scratchpad/fonts2/Pretendard-Black.otf'
def f(s): return ImageFont.truetype(F,s)
def fit(d,t,size,maxw):
    while d.textlength(t,font=f(size))>maxw: size-=2
    return size
def make(src,out,pill,l1,l2,l3):
    im=Image.open(src).convert('RGB').resize((1280,720))
    ov=Image.new('RGBA',(1280,720),(0,0,0,0));od=ImageDraw.Draw(ov)
    for x in range(560,1280):
        a=int(min(1,(x-560)/260)*150);od.line([(x,0),(x,720)],fill=(0,0,0,a))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB');d=ImageDraw.Draw(im)
    cx=930;maxw=600
    # pill
    s=44;w=d.textlength(pill,font=f(s));x0=cx-w/2-30
    d.rounded_rectangle([x0,120,x0+w+60,190],radius=35,fill=(225,30,30))
    d.text((cx,155),pill,font=f(s),fill='white',anchor='mm')
    y=270
    for t,col,base in [(l1,'white',96),(l2,'white',96)]:
        sz=fit(d,t,base,maxw);d.text((cx,y),t,font=f(sz),fill=col,anchor='mm',stroke_width=8,stroke_fill='black');y+=sz+18
    sz=fit(d,l3,64,maxw);d.text((cx,y+20),l3,font=f(sz),fill=(255,226,0),anchor='mm',stroke_width=7,stroke_fill='black')
    d.text((1262,18),'AI 연출 이미지',font=f(22),fill=(235,235,235),anchor='ra',stroke_width=2,stroke_fill='black')
    im.save(out,quality=92);im.resize((360,203)).save(out.replace('.jpg','_phone.jpg'),quality=90)
make('src/s1.png','S1.jpg','1972년 · 기네스 기록','1만 미터에서','떨어졌는데 살았다','이게 실화라고?')
make('src/s2.png','S2.jpg','1945년 8월','원자폭탄을','두 번 맞고 살았다','93세까지 산 남자')
make('src/s3.png','S3.jpg','1980년 미네소타','꽁꽁 언 채 발견된','19살, 살아났다','이게 실화라고?')
make('src/s1.png','S1_final.jpg','1972년 비행기 폭발','22살 승무원','1만 미터 추락','그런데 살았다!')  # 12-16 사장님 확정
