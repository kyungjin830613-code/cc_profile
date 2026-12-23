#!/usr/bin/env python3
"""부모님용 큰 글씨 2027 신년운세·사주 리포트 생성기 (리야, 2026-12-23)

사용 예:
  python3 build_report.py --name "정숙 님" --birth 1962-03-15 --time 07:30 --gender 여 --out samples/a.pdf
  python3 build_report.py --name "아버님" --birth 1960-08-21 --lunar --gender 남 --out b.pdf      (시간 모름)
  python3 build_report.py --order orders/2027-0001.json                                           (주문서 JSON)
  궁합: --partner-name ... --partner-birth ... [--partner-time --partner-lunar --partner-gender]  → --edition gung
판형: --edition full(9,900원, 16쪽) | lite(5,000원, 10쪽) | gung(14,900원 궁합, 12쪽)

결과: PDF + 첫 쪽 PNG(같은 이름 .png) + 검수표(같은 이름 _check.txt)
재미·참고용 콘텐츠. 의료·투자·법률 판단을 하지 않는다.
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "manse"))
sys.path.insert(0, os.path.join(HERE, "report"))
import manse as M  # noqa: E402
import texts as T  # noqa: E402

YEAR = 2027
Y_STEM, Y_BRANCH = 3, 7  # 정미
# 2027년 양력 달별 대표 월주(그 달 5~8일 절입 뒤): 1월 신축 ~ 12월 임자
MONTH_PILLARS = {1: (7, 1), 2: (8, 2), 3: (9, 3), 4: (0, 4), 5: (1, 5), 6: (2, 6), 7: (3, 7), 8: (4, 8),
                 9: (5, 9), 10: (6, 10), 11: (7, 11), 12: (8, 0)}
EL_COLOR = {"목": "#3f9b5a", "화": "#d9473f", "토": "#c98f12", "금": "#7d8792", "수": "#24497a"}
FOOT = "재미·참고용 콘텐츠입니다"


def e(s):
    return html.escape(str(s))


def adapt(text, a):
    """50세 미만이면 '손주' 같은 부모님용 표현을 바꾼다."""
    if YEAR - a["s"].solar_date.year >= 50:
        return text
    for x, y in [("손주·자녀", "가족"), ("자녀·손주", "가족·친구"), ("집안의 어른으로서", "집안에서"), ("자녀나 윗사람", "가족과 윗사람"), ("자녀와 윗사람", "가족과 윗사람")]:
        text = text.replace(x, y)
    return text


# ---------------- 분석 ----------------
def analyze(name, birth, time_s, lunar, leap, gender, zi23=False):
    y, m, d = map(int, birth.split("-"))
    hh = mi = None
    if time_s:
        hh, mi = map(int, time_s.split(":"))
    s = M.calc(y, m, d, hh, mi or 0, lunar=lunar, leap=leap, zi_mode="zi23" if zi23 else "midnight")
    ds = s.day.stem
    year_tg = M.ten_god(ds, Y_STEM)
    els = s.elements
    mx = max(els.values())
    mn = min(els.values())
    many = [k for k, v in els.items() if v == mx] if mx >= 3 else []
    few = [k for k, v in els.items() if v == mn]
    # 보충 기운: 가장 적은 것 중 일간을 돕는 것(인성) 또는 순서상 첫째
    order = [M.ELEMENTS[(M.ELEMENTS.index(M.STEM_EL[ds]) + 4) % 5]] + M.ELEMENTS
    lucky_el = next(x for x in order if x in few)
    rel = T.branch_rel(s.day.branch, Y_BRANCH)
    if rel is None and s.day.branch in T.SAMHAP_MI:
        rel = "samhap"
    months = []
    for mo in range(1, 13):
        st, br = MONTH_PILLARS[mo]
        tg = M.ten_god(ds, st)
        idx = sum(1 for k in range(1, mo) if M.ten_god(ds, MONTH_PILLARS[k][0]) == tg) % 2
        brel = T.branch_rel(s.day.branch, br)
        base = {"정인": 4, "정재": 4, "정관": 4, "식신": 4}.get(tg, 3)
        if M.STEM_EL[st] == lucky_el or M.BRANCH_EL[br] == lucky_el:
            base += 1
        if brel == "chung":
            base -= 1
        if brel == "hap":
            base += 1
        months.append(dict(mo=mo, pillar=M.ganzhi_name(st, br), hanja=M.ganzhi_name(st, br, True), tg=tg,
                           stars=max(2, min(5, base)),
                           text=T.MONTH_TG[tg][idx], season=T.MONTH_SEASON[mo], brel=T.MONTH_BRANCH[brel]))
    jae_cnt = sum(1 for lab, (a, b) in s.ten_gods.items() for x in (a, b) if x in ("정재", "편재"))
    return dict(name=name, gender=gender, s=s, ds=ds, year_tg=year_tg, many=many, few=few, lucky_el=lucky_el,
                year_rel=rel, months=months, jae_cnt=jae_cnt, lunar_in=lunar, leap=leap, birth=birth,
                time_s=time_s)


# ---------------- HTML 조각 ----------------
def stars(n):
    return "<span class='st'>" + "★" * n + "<i>" + "★" * (5 - n) + "</i></span>"


def page(body, cls="", num=True):
    return dict(body=body, cls=cls, num=num)


def birth_line(a):
    s = a["s"]
    sd = s.solar_date
    t = f"{sd.year}년 {sd.month}월 {sd.day}일(양력)"
    if a["lunar_in"]:
        ly, lm, ld, lp = s.lunar
        t = f"{ly}년 {'윤' if lp else ''}{lm}월 {ld}일(음력) · " + t
    t += f" · {a['time_s']} 출생" if a["time_s"] else " · 태어난 시간 모름"
    return t


def pillar_table(a):
    s = a["s"]
    cols = [("태어난 시", s.hour, "시주"), ("태어난 날", s.day, "일주"), ("태어난 달", s.month, "월주"), ("태어난 해", s.year, "연주")]
    head = "".join(f"<th>{c[0]}</th>" for c in cols)

    def cell_stem(p, lab):
        if p is None:
            return "<td class='na'>모름</td>"
        el = M.STEM_EL[p.stem]
        return (f"<td><b class='hj' style='color:{EL_COLOR[el]}'>{M.STEMS_HJ[p.stem]}</b>"
                f"<span>{M.STEMS[p.stem]} · {T.ELEMENT_KO_SHORT[el]}</span></td>")

    def cell_br(p, lab):
        if p is None:
            return "<td class='na'>모름</td>"
        el = M.BRANCH_EL[p.branch]
        return (f"<td><b class='hj' style='color:{EL_COLOR[el]}'>{M.BRANCHES_HJ[p.branch]}</b>"
                f"<span>{M.BRANCHES[p.branch]}({M.ANIMALS[p.branch]}) · {T.ELEMENT_KO_SHORT[el]}</span></td>")

    def cell_tg(p, lab):
        if p is None:
            return "<td class='na'>-</td>"
        a1, b1 = s.ten_gods[lab]
        return f"<td class='tg'>{a1}<br>{b1}</td>"

    rows = (f"<tr><th class='rh'>위 글자</th>{''.join(cell_stem(c[1], c[2]) for c in cols)}</tr>"
            f"<tr><th class='rh'>아래 글자</th>{''.join(cell_br(c[1], c[2]) for c in cols)}</tr>"
            f"<tr><th class='rh'>십신<br><small>관계 이름</small></th>{''.join(cell_tg(c[1], c[2]) for c in cols)}</tr>")
    return f"<table class='pt'><tr><th></th>{head}</tr>{rows}</table>"


def el_bars(a):
    els = a["s"].elements
    total = sum(els.values())
    out = []
    for k in M.ELEMENTS:
        v = els[k]
        w = 8 + v * 22
        out.append(f"<div class='bar'><span class='bl'>{T.ELEMENT_KO_SHORT[k]}</span>"
                   f"<span class='bf' style='width:{w}mm;background:{EL_COLOR[k]}'></span><b>{v}개</b></div>")
    return f"<div class='bars'>{''.join(out)}</div>"


def cover(a, title, sub, badge):
    return page(f"""
<div class='cv-top'>정미년 · 붉은 양의 해</div>
<div class='cv-year'>2027</div>
<h1 class='cv-t'>{title}</h1>
<div class='cv-sub'>{sub}</div>
<div class='cv-sheep'>{SHEEP_SVG}</div>
<div class='cv-name'>{e(a['name'])}</div>
<div class='cv-birth'>{e(birth_line(a))}</div>
<div class='cv-badge'>{badge}</div>
""", "cover", num=False)


def p_intro(a, lite=False):
    s = a["s"]
    notes = "".join(f"<li>{e(n)}</li>" for n in s.notes)
    return page(f"""
<h2>이 리포트를 읽는 법</h2>
<p>{e(a['name'])}, 새해 복 많이 받으세요. 이 리포트는 태어난 날의 기운(사주)과 2027년 정미년의 기운을 함께 살펴,
한 해를 즐겁게 보내는 데 참고할 이야기를 담았어요.</p>
<div class='box'>
<p><b>★ 별 다섯 개</b>는 '기운이 잘 맞는 정도'예요. 별이 적은 달은 나쁜 달이 아니라 <b>쉬어 가는 달</b>이에요.</p>
<p><b>좋은 이야기는 마음에, 조심할 이야기는 생활 습관으로</b> 가볍게 챙겨 주세요.</p>
</div>
<h3>계산 기준</h3>
<ul class='crit'>
<li>해는 입춘, 달은 절기(24절기 중 12절) 시각으로 나눴어요.</li>
<li>태어난 시는 서울 기준(약 32분 보정)으로 봤어요.{' 시간을 모르셔서 시주는 빼고 봤어요.' if s.hour is None else ''}</li>
{notes}
</ul>
<p class='note'>사주 풀이는 전통 문화를 재미로 즐기는 콘텐츠예요. 건강·돈·법률 같은 중요한 결정은 꼭 전문가, 가족과 상의하세요.</p>
""")


def p_glance(a, title="나의 사주 한눈에"):
    s = a["s"]
    ds = a["ds"]
    info = T.DAY_STEM[ds]
    few = " · ".join(T.ELEMENT_KO_SHORT[x] for x in a["few"])
    return page(f"""
<h2>{title}</h2>
<p class='lead'>{e(a['name'])}의 타고난 바탕은 <b class='hl'>{M.STEMS[ds]}{T.EL_HANGUL[M.STEM_EL[ds]]}</b>, {info['img']}예요.</p>
{pillar_table(a)}
<h3>다섯 기운(오행)</h3>
{el_bars(a)}
<p>가장 적은 기운: <b>{few}</b> → 이 기운을 채우는 색·습관이 행운 포인트예요.</p>
""")


def p_nature(a):
    info = T.DAY_STEM[a["ds"]]
    many = "".join(f"<p>{T.EL_MANY[x]}</p>" for x in a["many"]) or "<p>다섯 기운이 비교적 고르게 놓여 있어요. 어느 한쪽에 치우치지 않는 균형이 장점이에요.</p>"
    few = "".join(f"<p>{T.EL_FEW[x]}</p>" for x in a["few"][:2])
    return page(f"""
<h2>타고난 성향</h2>
<div class='key'>{info['key']}</div>
<p>{info['text'][0]}</p>
<p>{info['text'][1]}</p>
<h3>넉넉한 기운</h3>
{many}
<h3>채우면 좋은 기운</h3>
{few}
""")


def p_year1(a):
    y = T.YEAR_TG[a["year_tg"]]
    return page(f"""
<h2>2027년 총운</h2>
<div class='yearkey'><span>올해의 한마디</span><b>{y['key']}</b>{stars(y['stars'])}</div>
<div class='box'><p>{T.YEAR_INTRO}</p>{('<p>' + T.YEAR_FILL[a['lucky_el']] + '</p>') if a['lucky_el'] in T.YEAR_FILL else ''}</div>
<p>{adapt(y['flow'][0], a)}</p>
<p>{adapt(y['flow'][1], a)}</p>
<p>{T.YEAR_BRANCH_NOTE.get(a['year_rel'], '올해 양(미)의 기운은 타고난 날 기운과 무난하게 어울려요. 평소처럼 차분히 지내면 좋은 흐름이 이어져요.')}</p>
""")


def p_year2(a):
    y = T.YEAR_TG[a["year_tg"]]
    best = sorted(a["months"], key=lambda m: (-m["stars"], m["mo"]))[:3]
    rest = sorted(a["months"], key=lambda m: (m["stars"], m["mo"]))[:2]
    return page(f"""
<h2>2027년, 이렇게 보내세요</h2>
<div class='two'>
<div class='card good'><h3>잘 풀리는 일</h3><ul>{''.join(f'<li>{adapt(x, a)}</li>' for x in y['good'])}</ul></div>
<div class='card care'><h3>조심하면 좋은 일</h3><ul>{''.join(f'<li>{x}</li>' for x in y['care'])}</ul></div>
</div>
<h3>기운이 좋은 달</h3>
<p class='months'>{' · '.join(f"<b>{m['mo']}월</b>" for m in sorted(best, key=lambda m: m['mo']))}</p>
<h3>쉬어 가면 좋은 달</h3>
<p class='months'>{' · '.join(f"<b>{m['mo']}월</b>" for m in sorted(rest, key=lambda m: m['mo']))}</p>
<p class='note'>별이 적은 달은 큰일을 벌이기보다 정리하고 쉬기 좋은 달이라는 뜻이에요.</p>
""")


def p_months(a, pair):
    blocks = []
    for m in pair:
        blocks.append(f"""
<div class='mon'>
<div class='mh'><span class='mn'>{m['mo']}월</span>{stars(m['stars'])}</div>
<p>{m['text']} {m['brel']}</p>
<p class='season'>✿ {m['season']}</p>
<p class='act'><b>이달의 작은 실천</b> {T.MONTH_ACTION[m['mo']]}</p>
</div>""")
    return page(f"<h2>월별 운세 <small>{pair[0]['mo']}월 · {pair[1]['mo']}월</small></h2>{''.join(blocks)}")


def p_habit(a):
    few = a["few"][0]
    many = a["many"][0] if a["many"] else None
    items = "".join(f"<li>{x}</li>" for x in T.HABIT_FEW[few])
    return page(f"""
<h2>생활 습관 조언</h2>
<p>{T.ELEMENT_KO_SHORT[few]} 기운을 채워 주는 하루 습관이에요.</p>
<ul class='chk'>{items}</ul>
<p>{T.HABIT_MANY[many]}</p>
<p class='note'>이 쪽은 건강 진단이 아니에요. 몸이 불편하거나 걱정되는 점은 꼭 병원·전문가와 상의하세요.</p>
""")


def p_money(a):
    young = YEAR - a["s"].solar_date.year < 50
    tips = "".join(f"<li>{x}</li>" for x in (T.MONEY_TIPS_YOUNG if young else T.MONEY_TIPS[:3]))
    jc = a["jae_cnt"]
    extra = ("사주에 살림·재물을 뜻하는 글자가 여럿 있어, 원래 살림 감각이 좋은 편이에요." if jc >= 2 else
             "사주에 재물을 뜻하는 글자가 많지 않아, 큰 욕심보다 꾸준히 모으는 방식이 잘 맞아요.")
    return page(f"""
<h2>재물 · 살림</h2>
<p>{T.MONEY_YEAR[a['year_tg']]}</p>
<p>{extra}</p>
<h3>올해의 살림 습관</h3>
<ul class='chk'>{tips}</ul>
<p class='note'>이 쪽은 투자 권유가 아니에요. 주식·부동산·보험 같은 큰돈 결정은 가족, 전문가와 상의하세요.</p>
""")


def p_family(a):
    young = YEAR - a["s"].solar_date.year < 50
    fam = adapt(T.FAMILY_YEAR[a['year_tg']], a)
    sp = T.SPOUSE_YOUNG if young else T.SPOUSE.get(a['gender'], T.SPOUSE['여'])
    todo = "".join(f"<li>{x}</li>" for x in (T.FAMILY_TODO_YOUNG if young else T.FAMILY_TODO_OLD))
    return page(f"""
<h2>가족 · 관계</h2>
<p>{fam}</p>
<p>{sp}</p>
<div class='box'>
<h3>올해 해 보면 좋은 일</h3>
<ul class='chk'>{todo}</ul>
</div>
""")


def lucky_block(a, short=False):
    L = T.LUCKY[a["lucky_el"]]
    sw = "".join(f"<span class='sw' style='background:{c}'></span>" for c in L["colors"])
    word = T.LUCKY_WORDS[(a["ds"] + a["s"].day.branch) % len(T.LUCKY_WORDS)]
    return f"""
<div class='lucky'>
<div><span>행운의 색</span><b>{sw} {L['color']}</b></div>
<div><span>행운의 숫자</span><b>{L['num']}</b></div>
<div><span>좋은 방향</span><b>{L['dir']}</b></div>
<div><span>좋은 요일</span><b>{L['day']}</b></div>
<div><span>곁에 두면 좋은 것</span><b>{L['item']}</b></div>
</div>
<div class='word'>올해의 한마디<br><b>“{word}”</b></div>"""


def p_lucky(a, with_end=True):
    end = f"""<h3>마무리</h3>
<p>2027년 한 해, {e(a['name'])}의 하루하루가 따뜻하고 웃음 가득하길 바랍니다.</p>""" if with_end else ""
    return page(f"<h2>행운 색 · 숫자</h2>{lucky_block(a)}{end}")


def p_lucky_end(a):
    return page(f"""<h2>행운 색 · 숫자</h2>{lucky_block(a)}
<p class='note'>2027년 한 해, {e(a['name'])}의 하루하루가 따뜻하고 웃음 가득하길 바랍니다. 이 리포트는 전통 명리학 규칙으로 만든 재미·참고용 콘텐츠로, 미래를 단정하지 않으며 의료·투자·법률 판단의 근거가 아닙니다.</p>""")


def p_end(a):
    return page(f"""
<h2>마무리</h2>
<p>2027년 정미년은 따뜻한 불과 너른 흙의 기운이 함께하는 해예요. 조급해하지 않고 하루하루를 챙기면 그 자체로 좋은 운이 됩니다.</p>
<p>이 리포트가 가족과 웃으며 이야기 나누는 작은 계기가 되면 좋겠어요.</p>
<div class='box'><p><b>{e(a['name'])}, 올 한 해도 건강하고 행복하세요.</b></p></div>
<p class='note'>이 리포트는 전통 명리학의 규칙으로 만든 재미·참고용 콘텐츠입니다. 미래를 단정하지 않으며 의료·투자·법률 판단의 근거로 쓰지 마세요.</p>
""")


# ---------------- 궁합 ----------------
def gung(a, b):
    ea, eb = M.STEM_EL[a["ds"]], M.STEM_EL[b["ds"]]
    if frozenset((a["ds"], b["ds"])) in T.STEM_HAP:
        srel = "hap"
    elif ea == eb:
        srel = "same"
    else:
        r = M.element_relation(ea, eb)
        srel = "gen" if r in ("igen", "genme") else "ctl"
    brels = [T.branch_rel(a["s"].year.branch, b["s"].year.branch), T.branch_rel(a["s"].day.branch, b["s"].day.branch)]
    brel = "hap" if "hap" in brels else ("chung" if "chung" in brels else ("same" if "same" in brels else None))
    # 서로 채워 주는 기운
    fill_ab = [x for x in a["few"] if b["s"].elements[x] >= 2]
    fill_ba = [x for x in b["few"] if a["s"].elements[x] >= 2]
    score = 70 + (12 if srel == "hap" else 6 if srel == "gen" else 3 if srel == "same" else 0)
    score += 8 if brel == "hap" else 0
    score -= 4 if brel == "chung" else 0
    score += 3 * min(2, len(fill_ab)) + 3 * min(2, len(fill_ba))
    return dict(srel=srel, brel=brel, fill_ab=fill_ab, fill_ba=fill_ba, score=max(65, min(98, score)))


def p_gung1(a, b, g):
    return page(f"""
<h2>두 분의 궁합</h2>
<div class='yearkey'><span>궁합 점수</span><b>{g['score']}점</b><i class='small'>(재미로 보는 점수)</i></div>
<h3>타고난 바탕</h3>
<p>{e(a['name'])} {M.STEMS[a['ds']]}{T.EL_HANGUL[M.STEM_EL[a['ds']]]} · {e(b['name'])} {M.STEMS[b['ds']]}{T.EL_HANGUL[M.STEM_EL[b['ds']]]}</p>
<p>{T.GUNG_STEM[g['srel']]}</p>
<p>{T.GUNG_BRANCH[g['brel']]}</p>
<h3>두 분의 다섯 기운</h3>
<table class='cmp'><tr><th></th>{''.join(f"<th style='color:{EL_COLOR[k]}'>{T.ELEMENT_KO_SHORT[k]}</th>" for k in M.ELEMENTS)}</tr>
<tr><th>{e(a['name'])}</th>{''.join(f"<td>{a['s'].elements[k]}</td>" for k in M.ELEMENTS)}</tr>
<tr><th>{e(b['name'])}</th>{''.join(f"<td>{b['s'].elements[k]}</td>" for k in M.ELEMENTS)}</tr></table>
<p class='small'>궁합 점수는 타고난 바탕·띠·서로 채워 주는 기운으로 계산한 재미용 숫자예요.</p>
""")


def p_gung2(a, b, g):
    def fill(x, y, lst):
        if not lst:
            return f"<p>{e(x['name'])}에게 적은 기운은 두 분이 생활 습관으로 함께 채워 가면 좋아요.</p>"
        return (f"<p>{e(x['name'])}에게 적은 <b>{' · '.join(T.ELEMENT_KO_SHORT[k] for k in lst)}</b> 기운을 "
                f"{e(y['name'])}이 넉넉히 가지고 있어요. 곁에 있는 것만으로 힘이 돼요.</p>")
    return page(f"""
<h2>서로 채워 주는 기운</h2>
{fill(a, b, g['fill_ab'])}
{fill(b, a, g['fill_ba'])}
{shared_few(a, b)}
<div class='box'>
<h3>두 분께 드리는 2027년 약속 세 가지</h3>
<ul class='chk'><li>하루 한 번 '고마워' 말하기</li><li>일주일에 한 번 함께 걷기</li><li>서운한 일은 그날 부드럽게 말하기</li></ul>
</div>
""")


def shared_few(a, b):
    both = [k for k in a['few'] if k in b['few']]
    if not both:
        return ""
    k = both[0]
    items = "".join(f"<li>{x}</li>" for x in T.HABIT_FEW[k][:2])
    return f"<h3>두 분이 함께 채우면 좋은 기운: {T.ELEMENT_KO_SHORT[k]}</h3><ul class='chk'>{items}</ul>"


def p_gung_year(a, b):
    ya, yb = T.YEAR_TG[a["year_tg"]], T.YEAR_TG[b["year_tg"]]
    good = [m["mo"] for m in a["months"] if m["stars"] >= 4 and b["months"][m["mo"] - 1]["stars"] >= 4]
    good_s = " · ".join(f"<b>{x}월</b>" for x in good[:4]) or "<b>봄과 가을</b>"
    return page(f"""
<h2>2027년, 두 분이 함께</h2>
<p>{e(a['name'])}: <b>{ya['key']}</b> {stars(ya['stars'])}</p>
<p>{e(b['name'])}: <b>{yb['key']}</b> {stars(yb['stars'])}</p>
<h3>함께 움직이기 좋은 달</h3>
<p class='months'>{good_s}</p>
<p>이 달에는 여행·가족 행사·새로운 계획을 함께 세워 보세요. 두 분 기운이 모두 좋아 즐거운 추억이 되기 쉬워요.</p>
<table class='cmp mt'><tr><th>달</th><th>{e(a['name'])}</th><th>{e(b['name'])}</th><th>달</th><th>{e(a['name'])}</th><th>{e(b['name'])}</th></tr>
{''.join(f"<tr><th>{i}월</th><td>{stars(a['months'][i-1]['stars'])}</td><td>{stars(b['months'][i-1]['stars'])}</td><th>{i+6}월</th><td>{stars(a['months'][i+5]['stars'])}</td><td>{stars(b['months'][i+5]['stars'])}</td></tr>" for i in range(1, 7))}
</table>
""")


def p_gung_person(a):
    y = T.YEAR_TG[a["year_tg"]]
    return page(f"""
<h2>{e(a['name'])}의 2027년</h2>
<div class='yearkey'><span>올해의 한마디</span><b>{y['key']}</b>{stars(y['stars'])}</div>
<p>{y['flow'][0]}</p>
<p>{y['flow'][1]}</p>
<div class='two'>
<div class='card good'><h3>잘 풀리는 일</h3><ul>{''.join(f'<li>{adapt(x, a)}</li>' for x in y['good'])}</ul></div>
<div class='card care'><h3>조심하면 좋은 일</h3><ul>{''.join(f'<li>{x}</li>' for x in y['care'])}</ul></div>
</div>
<p>{T.YEAR_BRANCH_NOTE.get(a['year_rel'], '올해 양(미)의 기운은 타고난 날 기운과 무난하게 어울려요.')}</p>
""")


def p_gung_lucky(a, b):
    return page(f"<h2>행운 색 · 숫자</h2><h3>{e(a['name'])}</h3>{lucky_block(a)}", "lk2")


# ---------------- 조립 ----------------
def build_pages(a, edition, b=None):
    ms = a["months"]
    pairs = [ms[i:i + 2] for i in range(0, 12, 2)]
    if edition == "lite":
        pages = [cover(a, "큰 글씨 신년운세", "부모님을 위한 한 해 이야기", "신년운세 요약판"), p_glance(a), p_year1(a)]
        pages += [p_months(a, p) for p in pairs]
        pages += [p_lucky(a)]
    elif edition == "gung":
        g = gung(a, b)
        pages = [cover_gung(a, b), p_intro(dict(a, name=f"{a['name']}, {b['name']}")), p_glance(a, f"{e(a['name'])}의 사주"), p_glance(b, f"{e(b['name'])}의 사주"),
                 p_gung1(a, b, g), p_gung2(a, b, g), p_gung_year(a, b), p_gung_person(a), p_gung_person(b),
                 p_gung_lucky(a, b), page(f"<h2>행운 색 · 숫자</h2><h3>{e(b['name'])}</h3>{lucky_block(b)}"), p_end_gung(a, b)]
    else:
        pages = [cover(a, "큰 글씨 사주와<br>2027 신년운세", "부모님을 위한 한 해 이야기", "사주 + 신년운세 전체판"),
                 p_intro(a), p_glance(a), p_nature(a), p_year1(a), p_year2(a)]
        pages += [p_months(a, p) for p in pairs]
        pages += [p_habit(a), p_money(a), p_family(a), p_lucky_end(a)]
    return pages


def cover_gung(a, b):
    return page(f"""
<div class='cv-top'>정미년 · 붉은 양의 해</div>
<div class='cv-year'>2027</div>
<h1 class='cv-t'>큰 글씨<br>부부·가족 궁합</h1>
<div class='cv-sub'>두 분을 위한 한 해 이야기</div>
<div class='cv-sheep'>{SHEEP_SVG}</div>
<div class='cv-name'>{e(a['name'])} · {e(b['name'])}</div>
<div class='cv-birth'>{e(birth_line(a))}<br>{e(birth_line(b))}</div>
<div class='cv-badge'>궁합판</div>
""", "cover", num=False)


def p_end_gung(a, b):
    return page(f"""
<h2>마무리</h2>
<p>궁합은 '맞고 안 맞고'를 가르는 시험이 아니라, 서로를 더 잘 이해하는 이야기예요.</p>
<p>다른 점은 서로를 채워 주는 힘이 되고, 같은 점은 편안함이 됩니다.</p>
<div class='box'><p><b>{e(a['name'])}, {e(b['name'])}, 2027년에도 서로의 든든한 짝이 되시길 바랍니다.</b></p></div>
<p class='note'>이 리포트는 전통 명리학의 규칙으로 만든 재미·참고용 콘텐츠입니다. 관계나 중요한 결정의 근거로 쓰지 마세요.</p>
""")


SHEEP_SVG = """<svg viewBox='0 0 200 150' width='62mm'><g fill='none' stroke='#8a3b2e' stroke-width='5' stroke-linecap='round'>
<ellipse cx='105' cy='85' rx='55' ry='38' fill='#fff7ef'/><circle cx='72' cy='70' r='18' fill='#fff7ef'/><circle cx='100' cy='55' r='20' fill='#fff7ef'/><circle cx='132' cy='62' r='18' fill='#fff7ef'/>
<ellipse cx='48' cy='88' rx='20' ry='24' fill='#f3d9c8'/><path d='M38 70 q-14 -6 -12 10'/><path d='M60 70 q14 -6 12 10'/>
<path d='M80 120 v18 M100 122 v18 M120 122 v18 M140 118 v18'/></g><circle cx='42' cy='88' r='3' fill='#8a3b2e'/><circle cx='55' cy='88' r='3' fill='#8a3b2e'/>
<path d='M44 99 q5 5 10 0' stroke='#8a3b2e' stroke-width='3' fill='none'/></svg>"""


def css():
    F = "file://" + os.path.join(HERE, "fonts")
    return f"""
@font-face{{font-family:P;font-weight:400;src:url({F}/Pretendard-Regular.otf)}}
@font-face{{font-family:P;font-weight:600;src:url({F}/Pretendard-SemiBold.otf)}}
@font-face{{font-family:P;font-weight:700;src:url({F}/Pretendard-Bold.otf)}}
@font-face{{font-family:H;font-weight:700;src:url({F}/NotoSerifKR-Bold-ganzhi.subset.ttf)}}
@page{{size:A4;margin:0}}
*{{box-sizing:border-box}}
html,body{{margin:0;padding:0}}
body{{font-family:P;color:#2b2522;word-break:keep-all;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pg{{width:210mm;height:297mm;padding:22mm 20mm 26mm;position:relative;overflow:hidden;page-break-after:always;background:#fffdf9}}
.pg:last-child{{page-break-after:auto}}
.in{{height:100%;overflow:hidden}}
.ft{{position:absolute;left:20mm;right:20mm;bottom:11mm;display:flex;justify-content:space-between;font-size:12pt;color:#8a7d74;border-top:1px solid #e7ddd3;padding-top:3mm}}
h2{{font-size:26pt;font-weight:700;color:#8a3b2e;margin:0 0 7mm;padding-bottom:3mm;border-bottom:3px solid #e9b8a6}}
h2 small{{font-size:17pt;color:#a77060;font-weight:600;margin-left:3mm}}
h3{{font-size:19pt;font-weight:700;margin:7mm 0 3mm;color:#4a3a33}}
p,li{{font-size:17pt;line-height:1.75;margin:0 0 4mm}}
ul{{margin:0 0 4mm;padding-left:7mm}}
b{{font-weight:700}}
.small{{font-size:13pt;color:#8a7d74}}
.note{{font-size:16pt;color:#6b5d55;background:#f6efe8;border-radius:4mm;padding:4mm 5mm;line-height:1.6}}
.box{{background:#fff3e6;border:2px solid #f0cfb2;border-radius:5mm;padding:5mm 6mm;margin:5mm 0}}
.box p:last-child,.box ul:last-child{{margin-bottom:0}}
.box h3{{margin-top:0}}
.crit li{{font-size:16pt;line-height:1.6;margin-bottom:2mm}}
.lead{{font-size:19pt}}
.hl{{color:#8a3b2e;background:linear-gradient(transparent 60%,#ffe1c7 60%)}}
.key{{display:inline-block;font-size:19pt;font-weight:700;background:#8a3b2e;color:#fff;border-radius:3mm;padding:2mm 6mm;margin-bottom:5mm}}
table.pt{{width:100%;border-collapse:separate;border-spacing:2mm;margin:2mm 0 4mm}}
table.pt th{{font-size:15pt;color:#6b5d55;font-weight:600;padding:1mm}}
table.pt th.rh{{width:24mm;text-align:left}}
table.pt td{{background:#fff;border:2px solid #eaded3;border-radius:3mm;text-align:center;padding:2mm 1mm;vertical-align:middle}}
table.pt td .hj{{display:block;font-family:H,P;font-size:34pt;line-height:1.15}}
table.pt td span{{display:block;font-size:14pt;color:#5a4d46}}
table.pt td.na{{font-size:17pt;color:#a99a90;background:#f4efea}}
table.pt td.tg{{font-size:15pt;line-height:1.5;color:#4a3a33}}
.bars{{margin:2mm 0 4mm}}
.bar{{display:flex;align-items:center;gap:4mm;margin:1.2mm 0;font-size:16pt}}
.bl{{width:30mm;font-weight:600}}
.bf{{display:inline-block;height:7mm;border-radius:2mm}}
.yearkey{{display:flex;flex-wrap:wrap;align-items:center;gap:4mm;background:#8a3b2e;color:#fff;border-radius:5mm;padding:5mm 7mm;margin-bottom:6mm}}
.yearkey span{{font-size:15pt;opacity:.85;width:100%}}
.yearkey b{{font-size:24pt}}
.st{{color:#f2a33a;font-size:20pt;letter-spacing:1mm}}
.st i{{color:#e5d8cc;font-style:normal}}
.yearkey .st i{{color:#b97a6d}}
.two{{display:grid;grid-template-columns:1fr 1fr;gap:5mm}}
.card{{border-radius:5mm;padding:5mm;border:2px solid}}
.card h3{{margin-top:0;font-size:18pt}}
.card li{{font-size:16pt;line-height:1.6}}
.good{{border-color:#a9d8a2;background:#f3fbf1}}
.care{{border-color:#f0cfb2;background:#fff6ee}}
.months{{font-size:20pt}}
table.cmp{{width:100%;border-collapse:collapse;margin:2mm 0 4mm}}
table.cmp th,table.cmp td{{border:1.5px solid #eaded3;padding:2mm;text-align:center;font-size:16pt}}
table.cmp th{{background:#fbf3ec;font-weight:700}}
table.cmp.mt .st{{font-size:13pt;letter-spacing:0}}
table.cmp.mt th,table.cmp.mt td{{font-size:14pt;padding:1.5mm}}
.mon{{border:2px solid #eaded3;border-radius:5mm;padding:5mm 6mm;margin-bottom:6mm;background:#fff}}
.mh{{display:flex;align-items:center;justify-content:space-between;margin-bottom:3mm}}
.mn{{font-size:26pt;font-weight:700;color:#8a3b2e}}
.mp{{font-size:15pt;color:#8a7d74}}
.season{{color:#5c7a3d}}
.act{{background:#f6efe8;border-radius:3mm;padding:2mm 4mm;margin:0}}
.act b{{color:#8a3b2e;margin-right:2mm}}
.chk{{list-style:none;padding-left:0}}
.chk li{{padding-left:10mm;position:relative}}
.chk li:before{{content:'✔';position:absolute;left:0;color:#3f9b5a;font-weight:700}}
.lucky{{display:grid;gap:3mm;margin-bottom:6mm}}
.lucky div{{display:flex;align-items:center;background:#fff;border:2px solid #eaded3;border-radius:4mm;padding:3.5mm 5mm}}
.lucky span{{width:52mm;font-size:16pt;color:#6b5d55}}
.lucky span.sw{{width:9mm;min-width:9mm}}
.lucky b{{font-size:19pt;display:flex;align-items:center;gap:2mm}}
.sw{{display:inline-block;width:9mm;height:9mm;border-radius:50%;border:1px solid #0002}}
.word{{text-align:center;font-size:16pt;color:#6b5d55;background:#fff3e6;border-radius:5mm;padding:6mm;margin-bottom:5mm}}
.word b{{font-size:22pt;color:#8a3b2e;line-height:1.8}}
.cover{{background:linear-gradient(180deg,#fff6ec 0%,#fde3d3 100%);text-align:center;padding-top:26mm}}
.cv-top{{font-size:18pt;color:#8a3b2e;font-weight:600;letter-spacing:2mm}}
.cv-year{{font-size:84pt;font-weight:700;color:#c0442f;line-height:1.1;margin-top:4mm}}
.cv-t{{font-size:40pt;font-weight:700;line-height:1.3;margin:4mm 0 3mm;color:#3a2a24}}
.cv-sub{{font-size:19pt;color:#6b5d55}}
.cv-sheep{{margin:8mm 0 4mm}}
.cv-name{{font-size:30pt;font-weight:700;color:#3a2a24}}
.cv-birth{{font-size:15pt;color:#6b5d55;margin-top:2mm;line-height:1.6}}
.cv-badge{{position:absolute;left:0;right:0;bottom:30mm;margin:auto;width:fit-content;font-size:16pt;font-weight:600;color:#fff;background:#8a3b2e;border-radius:20mm;padding:2.5mm 9mm}}
"""


def to_html(pages, sample=False):
    out = []
    n = 0
    for p in pages:
        n += 1
        foot = f"<div class='ft'><span>{FOOT}{' · 샘플(가상 인물)' if sample else ''}</span><span>{n if p['num'] else ''}</span></div>"
        out.append(f"<section class='pg {p['cls']}'><div class='in'>{p['body']}</div>{foot}</section>")
    return f"<!doctype html><html lang='ko'><head><meta charset='utf-8'><style>{css()}</style></head><body>{''.join(out)}</body></html>"


def check_sheet(a, b=None):
    """사람 검수용 메모: 계산 결과와 기준이 갈리는 경우 표시."""
    L = []
    for x in [a, b]:
        if not x:
            continue
        s = x["s"]
        L.append(f"[{x['name']}] {birth_line(x)}")
        L.append("  " + M.fmt(s))
        L.append(f"  일간 {M.STEMS[x['ds']]} / 2027 세운 십신 {x['year_tg']} / 부족 {x['few']} / 행운 {x['lucky_el']}")
        flags = []
        if x["time_s"]:
            hh, mi = map(int, x["time_s"].split(":"))
            mins = hh * 60 + mi - 32
            r = (mins - 60) % 120
            if r >= 105 or r <= 15:
                flags.append("시진 경계(±15분) 출생 → 고객에게 시간 재확인 권장")
            if 23 * 60 <= hh * 60 + mi or hh * 60 + mi < 60 + 32:
                flags.append("밤 11시~새벽 1시 출생 → 야자시 기준 안내 문구 확인")
        sd = s.solar_date
        for n_, t in M.jie_kst(sd.year):
            if t.date() == sd:
                flags.append(f"절기({n_} {t.strftime('%H:%M')}) 당일 출생 → 시간 모름이면 월주가 갈릴 수 있음")
        for n_ in s.notes:
            if "서머타임" in n_:
                flags.append("서머타임 기간 출생 → 경계일이면 사람 확인")
        L += ["  ⚠️ " + f for f in flags] or ["  특이사항 없음"]
    return "\n".join(L) + "\n"


def render(html_path, pdf_path, png_path):
    subprocess.run(["node", os.path.join(HERE, "report", "render.cjs"), html_path, pdf_path, png_path], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--order")
    ap.add_argument("--name")
    ap.add_argument("--birth")
    ap.add_argument("--time")
    ap.add_argument("--lunar", action="store_true")
    ap.add_argument("--leap", action="store_true")
    ap.add_argument("--gender", default="여")
    ap.add_argument("--partner-name")
    ap.add_argument("--partner-birth")
    ap.add_argument("--partner-time")
    ap.add_argument("--partner-lunar", action="store_true")
    ap.add_argument("--partner-leap", action="store_true")
    ap.add_argument("--partner-gender", default="남")
    ap.add_argument("--edition", choices=["full", "lite", "gung"], default="full")
    ap.add_argument("--zi23", action="store_true", help="밤 11시에 날짜가 바뀌는 기준")
    ap.add_argument("--sample", action="store_true", help="쪽 아래에 '샘플(가상 인물)' 표시")
    ap.add_argument("--out", required=False)
    o = ap.parse_args()
    if o.order:
        d = json.load(open(o.order, encoding="utf-8"))
        for k, v in d.items():
            if not k.startswith("_"):
                setattr(o, k.replace("-", "_"), v)
    a = analyze(o.name, o.birth, o.time, o.lunar, o.leap, o.gender, o.zi23)
    b = None
    if o.partner_birth:
        b = analyze(o.partner_name, o.partner_birth, o.partner_time, o.partner_lunar, o.partner_leap, o.partner_gender, o.zi23)
        o.edition = "gung"
    pages = build_pages(a, o.edition, b)
    out = o.out or os.path.join(HERE, "orders", "out", f"report_{dt.datetime.now():%Y%m%d_%H%M%S}.pdf")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    base = os.path.splitext(out)[0]
    open(base + ".html", "w", encoding="utf-8").write(to_html(pages, o.sample))
    render(base + ".html", out, base + ".png")
    open(base + "_check.txt", "w", encoding="utf-8").write(check_sheet(a, b))
    os.remove(base + ".html")
    print(out, len(pages), "쪽")


if __name__ == "__main__":
    main()
