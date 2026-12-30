"""12-30 한국바라기 윗줄 잘림 수리본 (편당 1개). 그림·동그라미·흰/노랑 줄은 올린 안과 같고, 윗줄을 키우고 줄임.
사장님 원문(12-30): "너 왜 글씨를 이따위로 썸네일에 너 이거 보이냐?"
결과 그림은 D:/riya/thumb_clip_1230/ (저장소에 넣지 않음)
"""
import os, subprocess, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/"
O = "D:/riya/thumb_clip_1230/fix/"
U = "D:/riya/한국바라기업로드"
BENCH = ["D:/riya/thumb_fix_1227/ref/jjin_01_iAR2AmUAiEw.jpg", "D:/riya/thumb_fix_1227/ref/jjin_06_ka0jXWS3R8U.jpg",
         "D:/riya/thumb_fix_1227/ref/jjin_08_bQrPnO8Nzu8.jpg"]
JOBS = {
    # 영상 ID: (배경, 윗줄, 흰 줄, 노랑 줄, 추가 인자)
    "5RPidQwL5h0": (f"{U}/kb1230/thumbnails/KB1230_BG_A.png", '"한국 기차는 왜 표 검사 안 해요?"',
                    "창구에 줄 서서 종이표 받아 온 미국 엄마", "기차에 타도 아무도 표 보자고 안 한 상황",
                    ["--crop", "0.0", "0.0", "1.0", "1.0", "--circle", "418", "485", "112",
                     "--label", "표 검사 안 해요?!", "700", "175", "--label", "?!!", "60", "175"]),
    "sbONcacob4E": (f"{U}/kb1229/thumbnails/KB1229_BG_C.png", '"한국 공장밥이 외국인 입맛 다 버려놨다"',
                    "회사 점심에 날마다 점수를 매기던 외국인 직원", "7점 주던 식판에 일주일 만에 9점 준 상황",
                    ["--crop", "0.0", "0.0", "1.0", "1.0", "--circle", "590", "440", "110",
                     "--label", "이게 회사 밥?!", "60", "175", "--label", "?!!", "1120", "175"]),
    "2tqCm2c2x0Q": (f"{U}/kb1228/thumbnails/KB1228_BG_A.png", '"한국 갤럭시가 아이폰 유저 다 망쳐놨다"',
                    "12년 넘게 아이폰만 고집하던 유튜버들", "갤럭시에 유심 꽂고 100일 뒤 벌어진 상황",
                    ["--crop", "0", "0.05", "1", "0.95", "--circle", "745", "330", "140",
                     "--label", "이게 갤럭시?!", "60", "185", "--label", "?!!", "1120", "175"]),
}
os.makedirs(O, exist_ok=True)
env = {**os.environ, "PYTHONIOENCODING": "utf-8"}
only = sys.argv[1:]
for vid, (bg, top, l1, l2, extra) in JOBS.items():
    if only and vid not in only:
        continue
    f = O + vid + ".jpg"
    r = subprocess.run([sys.executable, K + "kjb_v3.py", bg, f, "--top", top, "--l1", l1, "--l2", l2] + extra,
                       capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    print(vid, r.stdout.strip(), r.stderr.strip()[-300:])
    g = subprocess.run([sys.executable, "-W", "ignore", K + "thumb_gate.py", f, "--bench"] + BENCH + ["--out", O + "gate"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    print("  ", g.stdout.strip())
