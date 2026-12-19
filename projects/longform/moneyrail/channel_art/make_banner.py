# 머니레일 채널 배너 휴대폰 잘림 수정 (12-19)
# 유튜브는 2560x1440 중 가운데 1546x423(모든 기기 안전 영역)만 휴대폰에 보여 준다.
# 기존 배너는 로고·마스코트가 이 영역보다 커서 휴대폰에서 '머니레일' 글자가 잘렸다.
# 원본 그림 전체를 줄여 로고+마스코트 덩어리가 안전 영역 안에 들어가게 놓고, 바깥은 원본 가장자리 색으로 채운다.
from PIL import Image, ImageDraw, ImageFilter
W,H=2560,1440; SX,SY,SW,SH=507,508,1546,423
o=Image.open('banner_old.jpg').convert('RGB').resize((W,H),Image.LANCZOS)
# 원본(2560 기준)에서 로고+마스코트 덩어리: x 380~2470, y 320~1130
cx0,cy0,cx1,cy1=380,320,2470,1130
s=(SH-10)/(cy1-cy0)
sm=o.resize((int(W*s),int(H*s)),Image.LANCZOS)
ox=SX+(SW-int((cx1-cx0)*s))//2-int(cx0*s); oy=SY+5-int(cy0*s)
bg=o.crop((0,0,160,H)).resize((1,H),Image.BOX).resize((W,H))
bg=bg.resize((W,H)); 
# 줄인 그림의 세로 위치에 맞춰 배경 띠도 같은 높이 색으로
row=sm.crop((0,0,40,sm.height)).resize((1,sm.height),Image.BOX)
bg=Image.new('RGB',(W,H)); top=row.crop((0,0,1,1)).resize((W,max(oy,1))); bot=row.crop((0,sm.height-1,1,sm.height)).resize((W,H-oy-sm.height+1))
bg.paste(top,(0,0)); bg.paste(row.resize((W,sm.height)),(0,oy)); bg.paste(bot,(0,oy+sm.height-1))
bg=bg.filter(ImageFilter.GaussianBlur(6))
m=Image.new('L',sm.size,0); d=ImageDraw.Draw(m); r=70
d.rectangle([r,r,sm.width-r,sm.height-r],fill=255); m=m.filter(ImageFilter.GaussianBlur(r/2))
bg.paste(sm,(ox,oy),m)
bg.save('banner_2560_mobile_safe.jpg',quality=92)
p=bg.crop((SX,SY,SX+SW,SY+SH)).resize((773,212)); p.save('preview_phone.jpg',quality=90)
f=bg.resize((1280,720)); d=ImageDraw.Draw(f); d.rectangle([SX/2,SY/2,(SX+SW)/2,(SY+SH)/2],outline=(255,0,0),width=3); f.save('preview_full.jpg',quality=85)
