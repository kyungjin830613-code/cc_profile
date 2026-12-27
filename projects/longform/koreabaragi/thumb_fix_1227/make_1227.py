#!/usr/bin/env python3
"""12-27 한국바라기 5편 썸네일 3안씩 — kjb_v3.py(한국찐반응 공식). 결과 D:/riya/thumb_fix_1227/new/<편>_<안>.jpg"""
import subprocess, sys, os
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.join(K, "kjb_v3.py")
U = "D:/riya/한국바라기업로드"
O = "D:/riya/thumb_fix_1227/new"
EP = {
 "1228": dict(top='"한국 갤럭시가 아이폰 유저들 다 망쳐놨다"', l1="12년 넘게 아이폰만 고집하던 유튜버들",
              l2="갤럭시에 유심 꽂고 100일 뒤 벌어진 상황", v={
   "A": (f"{U}/kb1228/thumbnails/KB1228_BG_A.png", "0 0.05 1 0.95", [(745, 330, 140)], [("이게 갤럭시?!", 60, 170), ("?!!", 1120, 150)]),
   "B": (f"{U}/kb1228/thumbnails/KB1228_BG_B.png", "0.05 0.02 0.95 0.98", [(760, 400, 130)], [("뭐야 이거?!", 40, 190), ("?!!", 1110, 160)]),
   "C": (f"{U}/kb1228/thumbnails/KB1228_BG_C.png", "0.08 0.1 0.92 0.9", [(640, 400, 120)], [("말도 안 돼!", 60, 180), ("?!!", 1110, 170)])}),
 "bSSU8kGhSTk": dict(top='"한국 시장 음식이 일본 아가씨 입맛 다 버려놨다"', l1="점심 한 끼 먹으러 비행기 탄 일본 아가씨",
              l2="서울 당일치기 5시간 만에 위장이 모자란 상황", v={
   "A": (f"{U}/thumb_1225/px/KB1227_PX_A.png", "0 0.02 1 1", [(470, 470, 110)], [("이게 한국 시장 맛?!", 40, 150), ("?!!", 1130, 150)]),
   "B": (f"{U}/thumb_1225/px/KB1227_PX_B.png", "0 0.02 1 1", [(640, 470, 95)], [("이게 한국 빙수?!", 40, 150), ("?!!", 1130, 160)]),
   "C": (f"{U}/thumb_1225/px/KB1227_PX_C.png", "0 0.02 1 1", [(520, 470, 110)], [("다 사 갈래!", 60, 160), ("?!!", 1130, 160)])}),
 "Kt0-a4Ngjzg": dict(top='"한국 건강검진 때문에 미국 가족 난리 났다"', l1="미국에선 8,000달러 든다던 검진 받으러 온 가족",
              l2="한국에선 3시간 만에 끝나자 말문 막힌 상황", v={
   "A": ("D:/riya/thumb_fix_1227/ours/ours_02_Kt0-a4Ngjzg.jpg", "0.12 0.17 0.88 0.76", [], [("이게 끝이라고?!", 30, 180)]),
   "B": ("D:/riya/thumb_fix_1227/ours/ours_02_Kt0-a4Ngjzg.jpg", "0.2 0.145 0.8 0.70", [], [("벌써 끝?!", 40, 190)]),
   "C": ("D:/riya/thumb_fix_1227/ours/ours_02_Kt0-a4Ngjzg.jpg", "0.0 0.15 1.0 0.78", [], [("3시간 만에?!", 40, 190)])}),
 "BraQn7py3q8": dict(top='"한국 화장품이 미국 승무원들 캐리어 다 채워놨다"', l1="코로나 땐 호텔 밖도 못 나가던 미국 승무원들",
              l2="25시간 한국 체류에 캐리어 꽉 채워 간 상황", v={
   "A": ("D:/riya/cc_profile/projects/longform/koreabaragi/thumb_redo_1224/bg_승무원_A.png", "0.05 0.3 0.75 0.98", [(370, 470, 120)], [("동료 선물까지!", 700, 170), ("?!!", 80, 160)]),
   "B": ("D:/riya/thumb_redo_1224/bg_B.png", "0.12 0.25 0.88 0.98", [(545, 330, 85)], [("이걸 다 샀어?!", 60, 170), ("?!!", 1120, 160)]),
   "C": ("D:/riya/thumb_redo_1224/bg_C.png", "0.3 0.25 0.95 0.98", [(560, 450, 120)], [("캐리어가 터져!", 60, 170), ("?!!", 1120, 160)])}),
 "QThdD-puCxQ": dict(top='"한국 겨울이 호주 친구들 다 망쳐놨다"', l1="한여름 호주에서 한국 겨울로 날아온 친구들",
              l2="영하 서울에서 10점 만점에 100점 외친 상황", v={
   "A": ("D:/riya/cc_profile/projects/longform/koreabaragi/thumb_redo_1224/bg_호주.png", "0.15 0.25 0.85 1", [(560, 380, 85)], [("이게 한국 치킨?!", 40, 170), ("?!!", 1120, 160)]),
   "B": ("D:/riya/thumb_redo_1224/bg_AU.png", "0.25 0.3 0.95 1", [(330, 380, 85)], [("100점!", 1000, 170), ("?!!", 60, 160)]),
   "C": ("D:/riya/cc_profile/projects/longform/koreabaragi/thumb_redo_1224/bg_호주.png", "0.05 0.15 0.95 1", [(600, 420, 80)], [("영하인데 최고!", 40, 170), ("?!!", 1120, 160)])}),
}
only = sys.argv[1:]
for ep, c in EP.items():
    if only and ep not in only:
        continue
    for k, (bg, crop, circles, labels) in c["v"].items():
        cmd = [sys.executable, "-I", "-X", "utf8", T, bg, f"{O}/{ep}_{k}.jpg", "--top", c["top"], "--l1", c["l1"], "--l2", c["l2"],
               "--crop", *crop.split()]
        for cx, cy, r in circles:
            cmd += ["--circle", str(cx), str(cy), str(r)]
        for t, x, y in labels:
            cmd += ["--label", t, str(x), str(y)]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        print(ep, k, (r.stdout + r.stderr).strip()[-200:])
