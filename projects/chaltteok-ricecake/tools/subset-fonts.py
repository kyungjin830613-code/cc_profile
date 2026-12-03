# 글꼴 줄이기: 게임 코드(app/src)에 실제로 나오는 글자만 남겨 woff2로 만든다.
# 원본 TTF(SIL OFL 1.1)는 저장소에 넣지 않는다. 받는 곳:
#   Jua        https://github.com/google/fonts/tree/main/ofl/jua
#   Gowun Dodum https://github.com/google/fonts/tree/main/ofl/gowundodum
# 쓰는 법(projects/chaltteok-ricecake 에서, fonttools·brotli 필요):
#   python3 tools/subset-fonts.py <Jua-Regular.ttf> <GowunDodum-Regular.ttf>
# 결과: app/src/fonts/jua-subset.woff2, gowun-dodum-subset.woff2
# 게임 문구를 바꾸면 다시 돌린다. 빠진 글자는 기기 기본 글꼴로 보이므로 화면이 깨지지는 않는다.
import os
import re
import sys

from fontTools import subset

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'app', 'src')
OUT = os.path.join(SRC, 'fonts')


def used_chars() -> str:
    chars = set()
    for d, _, files in os.walk(SRC):
        for f in files:
            if f.endswith(('.ts', '.tsx')) and '.test.' not in f:
                with open(os.path.join(d, f), encoding='utf-8') as fh:
                    chars.update(fh.read())
    # 숫자·영문·기본 문장부호는 모두(점수·단위·Lv.·× 등)
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update('×·…–—‘’“”「」『』%+')
    return ''.join(sorted(c for c in chars if c.isprintable() and not re.match(r'\s', c) or c == ' '))


def make(src: str, name: str, text: str) -> None:
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.name_languages = ['*']
    opts.notdef_outline = True
    font = subset.load_font(src, opts)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, name)
    subset.save_font(font, out, opts)
    print(f'{name}: {os.path.getsize(out) // 1024}KB, {len(text)}자')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__ or '사용법: subset-fonts.py <Jua.ttf> <GowunDodum.ttf>')
    text = used_chars()
    make(sys.argv[1], 'jua-subset.woff2', text)
    make(sys.argv[2], 'gowun-dodum-subset.woff2', text)
