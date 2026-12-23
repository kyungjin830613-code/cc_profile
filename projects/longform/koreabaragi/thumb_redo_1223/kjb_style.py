import sys
from PIL import Image, ImageDraw, ImageFont
FONT=sys.argv[1]; bg=sys.argv[2]; out=sys.argv[3]; top,l1,l2=sys.argv[4:7]
bubbles=[(sys.argv[i],int(sys.argv[i+1]),int(sys.argv[i+2])) for i in range(7,len(sys.argv),3)]
W,H=1280,720; K=(0,0,0)
im=Image.open(bg).convert('RGB'); r=max(W/im.width,H/im.height)
im=im.resize((int(im.width*r)+1,int(im.height*r)+1)); x=(im.width-W)//2; y=(im.height-H)//2
im=im.crop((x,y,x+W,y+H)); d=ImageDraw.Draw(im)
def fit(t,size,maxw,st):
    while True:
        f=ImageFont.truetype(FONT,size); b=d.textbbox((0,0),t,font=f,stroke_width=st)
        if b[2]-b[0]<=maxw or size<30: return f,b
        size-=2
def put(t,cy,col,size,st):
    f,b=fit(t,size,1230,st); w=b[2]-b[0]; h=b[3]-b[1]
    xy=((W-w)//2-b[0],cy-h//2-b[1])
    d.text(xy,t,font=f,fill=K,stroke_width=st,stroke_fill=K)
    d.text(xy,t,font=f,fill=col)
# bottom band
band=Image.new('RGBA',(W,160),(0,0,0,215)); im.paste(band,(0,H-160),band); d=ImageDraw.Draw(im)
put(top,52,(100,245,85),78,7)
put(l1,H-118,(255,255,255),56,4)
put(l2,H-46,(255,255,30),58,4)
for t,bx,by in bubbles:
    f=ImageFont.truetype(FONT,34); b=d.textbbox((0,0),t,font=f); w=b[2]-b[0]+36; h=b[3]-b[1]+26
    d.ellipse((bx,by,bx+w,by+h),fill='white',outline='black',width=3)
    d.polygon([(bx+w*.35,by+h-3),(bx+w*.25,by+h+18),(bx+w*.5,by+h-5)],fill='white')
    d.text((bx+18-b[0],by+13-b[1]),t,font=f,fill='black')
im.save(out,quality=92)
