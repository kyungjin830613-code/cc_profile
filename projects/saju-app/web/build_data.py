#!/usr/bin/env python3
"""웹앱용 자료 만들기 (리야, 12-28): 12절 시각(UTC 분), 음력 달 시작표, 풀이 문장표 → data.js
계산 기준은 projects/saju-report/manse/manse.py 와 같다."""
import datetime as dt, json, sys, os
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(H, '../../saju-report/manse')); sys.path.insert(0, os.path.join(H, '../../saju-report/report'))
import manse as M, texts as T
EPOCH = dt.datetime(1970, 1, 1)
Y0, Y1 = 1929, 2031
jie = []
for y in range(Y0, Y1 + 1):
    jie.append([int((t - EPOCH).total_seconds() // 60) for _, t in M.jie_times(y)])
# 음력 달 시작: [음력년, 월, 윤달(0/1), 시작 JDN]
lunar = []
d = dt.date(1929, 12, 1); end = dt.date(2031, 2, 1)
while d < end:
    ly, lm, ld, leap = M.solar_to_lunar(d)
    if ld == 1:
        lunar.append([ly, lm, 1 if leap else 0, M.jdn(d.year, d.month, d.day)])
    d += dt.timedelta(days=1)
tx = dict(DAY_STEM=T.DAY_STEM, EL_MANY=T.EL_MANY, EL_FEW=T.EL_FEW, LUCKY=T.LUCKY,
          YEAR_TG=T.YEAR_TG, YEAR_INTRO=T.YEAR_INTRO, YEAR_FILL=T.YEAR_FILL)
with open(os.path.join(H, 'data.js'), 'w') as f:
    f.write('// build_data.py로 만든 파일. 손으로 고치지 않음.\n')
    f.write('const JIE_Y0=%d;\nconst JIE=%s;\n' % (Y0, json.dumps(jie, separators=(',', ':'))))
    f.write('const LUNAR=%s;\n' % json.dumps(lunar, separators=(',', ':')))
    f.write('const TX=%s;\n' % json.dumps({str(k): v for k, v in tx.items()}, ensure_ascii=False, separators=(',', ':')))
print('jie', len(jie), 'lunar months', len(lunar), 'bytes', os.path.getsize(os.path.join(H, 'data.js')))
