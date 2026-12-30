"""12-31 구독 500 긴급: 클릭률 3% 미만 공개 편 새 썸네일 (한국찐반응 10만+ 썸네일 하나씩을 틀로)
사장님 원문(12-30 밤): "그냥 벤치마킹 한 채널 그대로 칼카피해. 그러면 제목만 살짝 조금씩 변형만 시키고"
그림은 D:/riya/sub500_1231/ (저장소에 넣지 않음)"""
import os, subprocess, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/"
R = "D:/riya/sub500_1231/"; REF = "D:/riya/thumb_fix_1227/ref/"
JOBS = {  # 영상 ID: (배경, 틀 원본, 윗줄, 흰 줄, 노랑 줄, 추가)
 "QThdD-puCxQ": ("QThdD", "jjin_08_bQrPnO8Nzu8", '"한국 치킨 10점 만점에 100점이에요!"', "한여름 호주에서 한국 겨울로 날아온 친구들",
   "영하 서울에서 치킨 한 입에 단체로 뒤집어진 상황", ["--arrow","425","330","130","--label","덜덜..","60","150","--label","100점!!","1080","150"]),
 "BraQn7py3q8": ("crew2", "jjin_01__ODfelX_128", '"한국 화장품 승무원들이 싹 다 담아갔다"', "코로나 땐 호텔 밖도 못 나가던 미국 승무원들",
   "25시간 한국 체류에 캐리어 터질 듯 채운 상황", ["--label","빨리!","640","165","--label","?!!","1080","175"]),
 "Kt0-a4Ngjzg": ("Kt0", "jjin_07_dKwnTvP2tDo", '"한국 검진 지금 거짓말하는 거죠?"', "검진에 8,000달러 든다던 미국 가족",
   "한국에서 3시간 만에 끝나자 그대로 굳어버린 이유", ["--crop","0.05","0.05","0.95","0.95","--circle","640","462","95","--label","뭐야..??","720","170","--label","?!!","130","170"]),
 "bSSU8kGhSTk": ("market", "jjin_04_CT4FZl03jGY", '"한국 시장 떡볶이에 일본 아가씨가 무너졌다!"', "점심 한 끼 먹으러 비행기 탄 일본 아가씨",
   "서울 당일치기 5시간 만에 위장이 모자란 상황", ["--label","이 맛이야~!","600","165","--label","?!!","1130","175"]),
 "BGc1rKUz3Iw": ("BGc1b", "jjin_12_kFqKwu1udQ8", '"한국 사람들은 대체 왜 이러는 거예요?"', "영하 10도 서울에서 길거리 음식만 먹던 외국인",
   "모르는 한국인이 건넨 빵 하나에 울컥한 상황", ["--arrow","560","330","130","--label","이걸 왜 저한테..?","60","165","--circle","950","450","105"]),
 "F9qtNZpysIY": ("mandu", "jjin_02_8YP5QVyZrQE", '"한국 만두 한 입에 영국 커플이 무너졌다!"', "만두는 별로라며 시큰둥하던 영국 커플",
   "서울 만둣국 앞에서 10점 만점 외친 상황", ["--label","?!!","600","165"]),
}
os.makedirs(R + "new/gate", exist_ok=True); env = {**os.environ, "PYTHONIOENCODING": "utf-8"}
run = lambda c: subprocess.run([sys.executable, "-W", "ignore"] + c, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
for v, (bg, ref, top, l1, l2, ex) in JOBS.items():
    b = f"{R}bg/sub500_bg_{bg}.png"
    if (sys.argv[1:] and v not in sys.argv[1:]) or not os.path.exists(b): continue
    f = f"{R}new/{v}.jpg"; r = run([K + "kjb_v3.py", b, f, "--top", top, "--l1", l1, "--l2", l2] + ex)
    print(v, r.stdout.strip()[-140:], r.stderr.strip()[-200:])
    print("  ", run([K + "thumb_gate.py", f, "--bench", REF + ref + ".jpg", "--out", R + "new/gate"]).stdout.strip())
