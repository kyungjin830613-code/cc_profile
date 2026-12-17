from tpl2 import *
def deco(im,mid,off,t):
    oval(im,"이게\n현대라고?!",150,t+70,200,105,(250,t+170))
    oval(im,"못생겼는데\n예쁘다고?!",1010,t+75,230,105,(930,t+170))
    qmark(im,700,t+50); qmark(im,1215,t+200,54)
    circle_inset(im,mid,(540,330,840,630),(1170,t+345),80)
for y in (10,40):
    build('b.png',"“너무 못생겨서 예쁘다고?!”","폴란드·영국 자동차 유튜버가 아이오닉3 타 보더니","‘못생겨서 예쁘다’며 평가가 정반대로 갈린 상황",f"I3_y{y}.jpg",{'fn':deco,'yoff':y})
