from tpl2 import *
def decoA(im,mid,off,t):
    oval(im,"이게\n현대라고?!",470,t+70,190,105,(430,t+150))
    oval(im,"포르쉐가\n반값이라고?!",1010,t+80,220,105,(930,t+165))
    qmark(im,640,t+40); qmark(im,1210,t+190,54)
    circle_inset(im,mid,(860,180,1160,440),(1170,t+330),78)
build('ai0.png',"“포르쉐를 반값에 판다고?!”","폴란드 자동차 유튜버가 650마력 아이오닉 6N을","타 보더니 ‘반값 포르쉐’라며 난리 난 상황","T1c.jpg",{'fn':decoA,'yoff':40})
