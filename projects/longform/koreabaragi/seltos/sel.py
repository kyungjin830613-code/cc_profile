from tpl2 import *
S1=Image.open('sel/s1.png').convert('RGB')
def d(im,mid,off,t):
    label(im,"미국 가족 실제 후기",1080,t+400,40)
    bubble(im,"느리다더니…",470,t+330,46)
    qmark(im,640,t+60,70)
build('sel/s0.png',"“느리다더니 제일 좋아한다고?!”","미국 가족이 한국 SUV 셀토스 타 보더니","느리다고 해 놓고 가장 좋아하게 된 진짜 이유","sel/SEL.jpg",{'fn':d,'yoff':100,'l2w':1080,'big':True})
