from tpl2 import *
P2=Image.open('pad/p2.png').convert('RGB')
def dA(im,mid,off,t):
    circle_inset(im,P2,(560,180,1000,620),(1110,t+200),150)
    label(im,"동묘 3~4만 원",1110,t+370,40)
    bubble(im,"러시아 20~30만 원",560,t+360,44)
    qmark(im,470,t+60,70)
def dB(im,mid,off,t):
    circle_inset(im,P2,(560,180,1000,620),(1110,t+200),150)
    label(im,"동묘 3~4만 원",1110,t+370,40)
    bubble(im,"모스크바 20~30만 원",300,t+390,42)
    qmark(im,860,t+60,70)
build('pad/p1.png',"“한국 아저씨 등산 패딩이 모스크바에서 터졌다”","동묘에서 3만 원 하던 아저씨 패딩","러시아 청년들이 30만 원 주고 줄 서서 사 가는 이유","pad/RA.jpg",{'fn':dA,'yoff':80,'l2w':1080,'big':True})
build('pad/p0.png',"“버리던 한국 패딩, 러시아에선 없어서 못 산다”","장롱에서 잠자던 한국 등산 패딩","모스크바 빈티지 숍에서 최대 10배 값에 팔리는 상황","pad/RB.jpg",{'fn':dB,'yoff':110,'l2w':1080,'big':True})
