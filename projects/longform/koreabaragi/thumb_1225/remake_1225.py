#!/usr/bin/env python3
"""12-25 말풍선 글자 잘림 고친 판 다시 만들기 (같은 그림·같은 문구, 말풍선만 넓히고 빈 곳으로 옮김)
사용: python remake_1225.py [영상ID ...]  → D:/riya/한국바라기업로드/thumb_1225/<ID>_fix.jpg
"""
import subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
KB = os.path.dirname(HERE)
T = os.path.join(KB, "kjb_fixed.py")
OUT = "D:/riya/한국바라기업로드/thumb_1225"
JOBS = {
    "BraQn7py3q8": dict(bg=f"{KB}/thumb_redo_1224/bg_승무원_A.png", top='"승무원들은 다 알아요"',
                        l1="코로나 땐 호텔 밖도 못 나가던 미국 승무원", l2="25시간 한국 체류에 캐리어 꽉 채워 간 이유",
                        extra=["--shift", "50", "--circle", "605", "385", "52", "--mark", "?!!", "118", "228", "--mark", "!!!", "1130", "228"]),
    "X5LTFYuKnHI": dict(bg=f"{KB}/thumb_redo_1223/bg_ev5_crowd.png", top='"이 기능은 정말 금값!"',
                        l1="테슬라 몰던 독일 전기차 유튜버", l2="기아 전기차로 아우토반 달려 보더니 태세전환",
                        extra=["--mark", "?!!", "60", "262"]),
    "0dj4zfzz4Vg": dict(bg=f"{KB}/thumb_redo_1223/bg_i6_crowd.png", top='"억지로 샀는데 대만족?!"',
                        l1="배터리 다 되면 두고 보자던 튀르키예 친구", l2="아이오닉6로 첫 장거리 다녀오더니 태세전환",
                        extra=["--mark", "?!!", "1150", "262"]),
}
BUBBLE = {  # (글자, x, y) — 얼굴·머리와 겹치지 않는 빈 곳
    "BraQn7py3q8": ("동료들 선물까지!", "BX", "BY"),
    "X5LTFYuKnHI": ("이게 한국차라고?!", "BX", "BY"),
    "0dj4zfzz4Vg": ("말이 안 나와!", "BX", "BY"),
}
POS = {}
if os.path.exists(os.path.join(HERE, "bubble_pos.txt")):
    for line in open(os.path.join(HERE, "bubble_pos.txt"), encoding="utf-8"):
        p = line.split()
        if len(p) == 3:
            POS[p[0]] = (p[1], p[2])

for vid in (sys.argv[1:] or JOBS):
    j = JOBS[vid]
    t, _, _ = BUBBLE[vid]
    bx, by = POS.get(vid, ("0", "0"))
    cmd = [sys.executable, "-I", "-X", "utf8", T, j["bg"], f"{OUT}/{vid}_fix.jpg", "--ref", "--top", j["top"], "--l1", j["l1"], "--l2", j["l2"],
           "--bubble", t, bx, by] + j["extra"]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace",
                       env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    print(vid, r.stdout.strip(), r.stderr.strip()[-300:])
