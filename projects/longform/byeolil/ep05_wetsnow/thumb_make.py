# 별일있는지구 썸네일 틀(1~4편 make.py 그대로): 흰 줄 + 노랑 줄, 빨간 배지, 'AI 연출 이미지'
from PIL import Image,ImageDraw,ImageFont
F='D:/롱폼/vacode/style-longform-runtime/mg-pipeline/brand/fonts/Pretendard-Black.ttf'
f=lambda s: ImageFont.truetype(F,s)
Y=(255,206,0);W=(255,255,255);K=(0,0,0)
def bg(p,top=None):
    im=Image.open(p).convert('RGB'); w,h=im.size; ch=min(h,w*9/16); cw=ch*16/9
    im=im.crop(((w-cw)/2,(h-ch)/2,(w+cw)/2,(h+ch)/2)).resize((1280,720),Image.LANCZOS)
    if top:
        ov=Image.new('RGBA',(1280,720),(0,0,0,0));od=ImageDraw.Draw(ov)
        for y in range(top[0]): od.line([(0,y),(1280,y)],fill=(0,0,0,int(top[1]*(1-y/top[0]))))
        im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB')
    return im
def fit(d,t,s,maxw):
    while d.textlength(t,font=f(s))>maxw: s-=2
    return s
def txt(d,xy,t,s,col,maxw=1180,st=12):
    s=fit(d,t,s,maxw);d.text(xy,t,font=f(s),fill=col,stroke_width=st,stroke_fill=K);return s
def pill(d,xy,t,s=40):
    x,y=xy;w=d.textlength(t,font=f(s))
    d.rounded_rectangle([x,y,x+w+44,y+s+28],radius=16,fill=(225,30,30));d.text((x+22,y+10),t,font=f(s),fill=W)
def mark(d):
    d.text((1262,700),'AI 연출 이미지',font=f(20),fill=(235,235,235),anchor='rd',stroke_width=2,stroke_fill=K)
def save(im,n):
    im.save(n,quality=92);im.resize((360,203),Image.LANCZOS).save(n.replace('.jpg','_phone.jpg'),quality=90)
for i,(src,n) in enumerate([('src1b.png','thumb_A_gym.jpg'),('src2.png','thumb_B_market.jpg')]):
    im=bg(src,(340,150));d=ImageDraw.Draw(im)
    txt(d,(40,30),'지붕 무너뜨린 눈',104,W,780)
    txt(d,(40,155),'3배 무거웠다',118,Y,780,14)
    pill(d,(44,310),'피해액 4,509억');mark(d);save(im,n)
# 비교판: 기존 1~4편 + 시안 A/B (가로 360px 축소)
R='D:/riya/cc_profile/projects/longform/byeolil/'
olds=[R+'byeol_ep01_final.jpg',R+'byeol_ep02_final.jpg',R+'ep03_snow/thumb_A_10min_vs_7h.jpg',R+'ep04_ktx/thumb_A_culprit.jpg']
items=[(p,['1편','2편','3편','4편'][i]) for i,p in enumerate(olds)]+[('thumb_A_gym.jpg','5편 시안 A'),('thumb_B_market.jpg','5편 시안 B')]
sh=Image.new('RGB',(3*380+20,2*250+20),(30,30,30)); d=ImageDraw.Draw(sh)
for i,(p,l) in enumerate(items):
    x=20+(i%3)*380; y=20+(i//3)*250
    sh.paste(Image.open(p).convert('RGB').resize((360,203),Image.LANCZOS),(x,y)); d.text((x,y+208),l,font=f(24),fill=W)
sh.save('compare_360.jpg',quality=92)

