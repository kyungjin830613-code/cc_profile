#!/usr/bin/env python3
"""12-27 일본 당일치기 편 썸네일 3안 — 픽셀링 글자 없는 그림(KB1227_PX_A/B/C) + kjb_fixed.py --ref --first30
결과: D:/riya/한국바라기업로드/thumb_1225/KB1227_{A,B,C}.jpg
"""
import subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
T = os.path.join(os.path.dirname(HERE), "kjb_fixed.py")
D = "D:/riya/한국바라기업로드/thumb_1225"
TOP = '"위장이 모자라요!"'                      # 첫 30초 자막 0:08 "위장이 모자라요, 이 짧은 말"
L1 = "점심 한 끼 먹으러 비행기 탄 일본 아가씨들"   # 나코: 9시 하네다 → 12시 김포, 점심 먹으러 당일치기
L2 = "서울 온 지 5시간 만에 난리 난 상황"
POS = {}
pf = os.path.join(HERE, "kb1227_pos.txt")
for line in open(pf, encoding="utf-8"):
    p = line.rstrip("\n").split("|")
    if len(p) == 2:
        POS[p[0]] = p[1].split()
BUB = {"A": "이게 한국 시장 맛?!", "B": "이게 한국 빙수?!", "C": "떡은 꼭 사 가야죠!"}
for k in (sys.argv[1:] or "ABC"):
    bx, by, cx, cy, r, mx, my = POS[k]
    cmd = [sys.executable, "-I", "-X", "utf8", T, f"{D}/px/KB1227_PX_{k}.png", f"{D}/KB1227_{k}.jpg", "--ref",
           "--top", TOP, "--l1", L1, "--l2", L2, "--first30", f"{D}/kb1227_first30.txt",
           "--bubble", BUB[k], bx, by, "--circle", cx, cy, r, "--mark", "?!!", mx, my]
    out = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    print(k, out.stdout.strip(), out.stderr.strip()[-300:])
