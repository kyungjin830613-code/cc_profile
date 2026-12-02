"""글꼴 서브셋 만들기 (자체 호스팅용 woff2)

- Pretendard: 직접 만들지 않는다. 공식 배포본(npm `pretendard`의 dist/web/static/woff2-subset/)의
  KS X 1001 2,350자 서브셋을 그대로 복사해 쓴다(예약 글꼴 이름 문제 없음).
- 그 밖의 OFL 글꼴(예: Noto Serif KR)은 이 스크립트로 Pretendard 공식 서브셋과 **같은 글자 범위**로 줄인다.

사용: pip install fonttools brotli
      python3 subset_fonts.py <원본.otf> <결과.woff2> [기준 서브셋.woff2]
기준 서브셋 기본값: ../interior/fonts/Pretendard-Regular.subset.woff2
라이선스 파일(OFL)도 같은 fonts/ 폴더에 꼭 함께 넣는다.
"""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    src, out = sys.argv[1], sys.argv[2]
    base = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, '..', 'interior', 'fonts', 'Pretendard-Regular.subset.woff2')
    wanted = sorted(TTFont(base).getBestCmap().keys())

    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.hinting = False
    font = subset.load_font(src, opts)
    have = font.getBestCmap()
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=[u for u in wanted if u in have])
    sub.subset(font)
    subset.save_font(font, out, opts)
    print(out, os.path.getsize(out), 'bytes,', len(font.getBestCmap()), 'chars')


if __name__ == '__main__':
    main()
