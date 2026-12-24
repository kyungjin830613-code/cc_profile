"""배경 만들기: 지금 썸네일에서 위·아래 글자 띠를 잘라 낸 가운데 그림을 새 틀의 가운데(윗줄 아래)에 놓고,
나머지는 같은 그림을 흐리게 깔아 옛 글자가 새 글자 밑으로 비치지 않게 한다."""
import os, subprocess
from PIL import Image, ImageFilter

D = "D:/riya/한국바라기업로드/썸네일교체_1224"
B = "D:/riya/한국바라기업로드"
CROP = {  # 옛 썸네일(1280x720)에서 글자 띠를 뺀 세로 구간
    "BraQn7py3q8": ("backup/BraQn7py3q8_old_full.jpg", 84, 536),
    "X5LTFYuKnHI": ("backup/X5LTFYuKnHI_old.jpg", 92, 560),
    "0dj4zfzz4Vg": ("backup/0dj4zfzz4Vg_old.jpg", 92, 560),
    "nUsARokpoU4": ("backup/nUsARokpoU4_old.jpg", 146, 512),
    "BGc1rKUz3Iw": ("backup/BGc1rKUz3Iw_old.jpg", 142, 520),
    "virsnNO3Vwc": ("backup/virsnNO3Vwc_old.jpg", 142, 522),
}
Y0 = 168  # 새 윗줄 바로 아래

for vid, (f, a, b) in CROP.items():
    im = Image.open(os.path.join(D, f)).convert("RGB").resize((1280, 720))
    mid = im.crop((0, a, 1280, b))
    r = max(1280 / mid.width, 720 / mid.height)
    blur = mid.resize((int(mid.width * r) + 1, int(mid.height * r) + 1)).filter(ImageFilter.GaussianBlur(28))
    x, y = (blur.width - 1280) // 2, (blur.height - 720) // 2
    can = blur.crop((x, y, x + 1280, y + 720))
    can = Image.blend(can, Image.new("RGB", can.size, (0, 0, 0)), 0.35)
    can.paste(mid, (0, Y0))
    os.makedirs(os.path.join(D, vid), exist_ok=True)
    can.save(os.path.join(D, vid, "배경.png"))
    print(vid, "crop", a, b)

# 호주 편: 옛 썸네일 큰 그림이 없어 원본 영상(JayOnFilm, CC BY) 10:07 프레임
out = os.path.join(D, "QThdD-puCxQ", "배경.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "607", "-i", os.path.join(B, "seoul_winter_au/sources/RKq47l8JjE4.mp4"),
                "-frames:v", "1", "-vf", "scale=1280:-2", out], check=True)
print("QThdD-puCxQ frame 600s")
