#!/usr/bin/env python3
"""Build 2027 Korean Calendar & Planner PDFs.

  pip install korean-lunar-calendar pypdfium2
  python3 build.py            # -> ../dist/*.pdf
Requires Node + Playwright Chromium (render.cjs) and Pretendard fonts in ./fonts
(fonts are fetched by fetch_fonts.sh; license: SIL OFL 1.1, see fonts/OFL.txt).
"""
import calendar
import datetime as dt
import html
import json
import os
import subprocess
import sys

from kdata import (YEAR, HOLIDAYS, HOLIDAY_MAP, TERM_MAP, OBS_MAP, SOLAR_TERMS, MONTH_EN,
                   MONTH_EN3, WD_KO_SUN, WD_EN_SUN, is_red, lunar_label)

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "dist")
TMP = os.path.join(HERE, ".tmp")
os.makedirs(DIST, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
FONT_DIR = os.path.join(HERE, "fonts")
E = html.escape
D = dt.date

CSS_BASE = """
@font-face{font-family:P;src:url('FONT/Pretendard-Regular.ttf');font-weight:400}
@font-face{font-family:P;src:url('FONT/Pretendard-Medium.ttf');font-weight:500}
@font-face{font-family:P;src:url('FONT/Pretendard-SemiBold.ttf');font-weight:600}
@font-face{font-family:P;src:url('FONT/Pretendard-Bold.ttf');font-weight:700}
:root{--ink:#1d2127;--sub:#6b7280;--faint:#a3a8b0;--line:#e4e6ea;--line2:#d3d6db;
--red:#d8433b;--blue:#3567d4;--term:#4f8a68;--obs:#8c7a5b;--bg:#ffffff;--tint:#f6f6f4}
*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:P,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:var(--pw);height:var(--ph);position:relative;overflow:hidden;page-break-after:always;background:var(--bg)}
.page:last-child{page-break-after:auto}
a{color:inherit;text-decoration:none}
.red{color:var(--red)}.blue{color:var(--blue)}
"""


def font_url():
    return "file://" + FONT_DIR


def doc(css, pages, pw, ph):
    c = CSS_BASE.replace("FONT", font_url()) + css
    return (f"<!doctype html><html lang='ko'><head><meta charset='utf-8'><style>"
            f"@page{{size:{pw} {ph};margin:0}}:root{{--pw:{pw};--ph:{ph}}}{c}</style></head>"
            f"<body>{''.join(pages)}</body></html>")


def day_class(d, month=None):
    cls = []
    if month is not None and d.month != month:
        cls.append("out")
    if is_red(d):
        cls.append("red")
    elif d.weekday() == 5:
        cls.append("blue")
    return " ".join(cls)


def labels_html(d, en=True):
    out = []
    for ko, e, kind in HOLIDAY_MAP.get(d, []):
        out.append(f"<div class='lb hol'>{E(ko)}" + (f"<i>{E(e)}</i>" if en else "") + "</div>")
    if d in TERM_MAP:
        ko, e, t = TERM_MAP[d]
        out.append(f"<div class='lb term'>{E(ko)}" + (f"<i>{E(e)}</i>" if en else "") + "</div>")
    if d in OBS_MAP:
        ko, e = OBS_MAP[d]
        out.append(f"<div class='lb obs'>{E(ko)}" + (f"<i>{E(e)}</i>" if en else "") + "</div>")
    return "".join(out)


def mini_month(y, m, sunday_first=True, link=None, title=True):
    cal = calendar.Calendar(6 if sunday_first else 0)
    wd = WD_EN_SUN if sunday_first else WD_EN_SUN[1:] + WD_EN_SUN[:1]
    head = "".join(
        f"<span class='{'red' if w == 'SUN' else ('blue' if w == 'SAT' else '')}'>{w[0]}</span>" for w in wd)
    cells = []
    for d in cal.itermonthdates(y, m):
        if d.month != m:
            cells.append("<span></span>")
        else:
            cells.append(f"<span class='{day_class(d)}'>{d.day}</span>")
    t = (f"<div class='mt'><b>{m}</b> {MONTH_EN[m-1]}<em>{m}월</em></div>" if title else "")
    inner = f"{t}<div class='mg mh'>{head}</div><div class='mg'>{''.join(cells)}</div>"
    if link:
        return f"<a class='mini' href='#{link}'>{inner}</a>"
    return f"<div class='mini'>{inner}</div>"


MINI_CSS = """
.mini{display:block}
.mini .mt{font-size:9pt;font-weight:600;margin-bottom:1.6mm;letter-spacing:.02em}
.mini .mt b{font-weight:700;font-size:11pt;margin-right:1mm}
.mini .mt em{font-style:normal;color:var(--faint);font-weight:500;margin-left:1.5mm;font-size:8pt}
.mg{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:7pt;line-height:1.75;font-weight:500}
.mg.mh{font-size:5.6pt;color:var(--faint);font-weight:600;border-bottom:.2mm solid var(--line);margin-bottom:.6mm}
.mg.mh .red{color:var(--red)}.mg.mh .blue{color:var(--blue)}
"""

# ---------------------------------------------------------------- calendar (portrait)
CAL_CSS = MINI_CSS + """
.pad{position:absolute;inset:var(--m)}
.cover .pad{display:flex;flex-direction:column;justify-content:space-between}
.cover .kick{font-size:9pt;letter-spacing:.35em;color:var(--sub);font-weight:600}
.cover .yr{font-size:150pt;font-weight:700;letter-spacing:-.04em;line-height:.9;margin-top:auto}
.cover .t1{font-size:22pt;font-weight:600;margin-top:6mm}
.cover .t2{font-size:11pt;color:var(--sub);margin-top:3mm;line-height:1.7}
.cover .dots{display:flex;gap:3mm;margin-top:14mm}
.cover .dots span{flex:1;border-top:.6mm solid var(--ink);padding-top:2mm;font-size:7pt;font-weight:600;color:var(--sub)}
.cover .dots span.r{border-color:var(--red)}
.cover .foot{display:flex;justify-content:space-between;font-size:8pt;color:var(--faint);margin-top:12mm}
.ph{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:.35mm solid var(--ink);padding-bottom:3mm}
.ph h1{font-size:26pt;font-weight:700;letter-spacing:-.02em}
.ph h1 small{font-size:11pt;font-weight:500;color:var(--sub);margin-left:3mm;letter-spacing:0}
.ph .r{font-size:8pt;color:var(--sub);text-align:right;line-height:1.6}
.yeargrid{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm 9mm;margin-top:7mm}
.legend{display:flex;gap:5mm;font-size:7pt;color:var(--sub);margin-top:6mm;align-items:center}
.legend i{display:inline-block;width:2.2mm;height:2.2mm;border-radius:50%;margin-right:1.2mm;vertical-align:-.2mm}
.hlist{columns:2;column-gap:9mm;font-size:7.2pt;margin-top:4mm;line-height:1.85}
.hlist div{display:flex;gap:2mm;break-inside:avoid}
.hlist b{width:13mm;font-weight:600}.hlist span{flex:1}.hlist em{font-style:normal;color:var(--faint)}
/* month */
.mhd{display:flex;justify-content:space-between;align-items:flex-start;height:var(--hdh)}
.mhd .big{display:flex;align-items:flex-start;gap:4mm}
.mhd .num{font-size:62pt;font-weight:700;line-height:.82;letter-spacing:-.04em}
.mhd .nm{padding-top:1mm}
.mhd .nm .en{font-size:20pt;font-weight:600;letter-spacing:-.01em}
.mhd .nm .ko{font-size:11pt;color:var(--sub);font-weight:500;margin-top:1.5mm}
.mhd .nm .yy{font-size:8pt;color:var(--faint);letter-spacing:.3em;margin-top:2.5mm;font-weight:600}
.mhd .minis{display:flex;gap:6mm;width:78mm}
.mhd .minis .mini{flex:1}
.mhd .minis .mini .mt{font-size:7pt}.mhd .minis .mini .mt b{font-size:8.5pt}
.mhd .minis .mg{font-size:5.6pt;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(7,1fr);border-top:.35mm solid var(--ink)}
.wd{font-size:7.5pt;font-weight:700;padding:2mm 1.6mm 1.6mm;letter-spacing:.04em}
.wd em{font-style:normal;font-weight:500;color:var(--faint);margin-left:1mm;font-size:6pt}
.cells{display:grid;grid-template-columns:repeat(7,1fr);border-top:.2mm solid var(--line2)}
.cell{border-bottom:.2mm solid var(--line);border-right:.2mm solid var(--line);padding:1.5mm 1.7mm;position:relative;overflow:hidden}
.cell:nth-child(7n){border-right:none}
.cell .dn{font-size:14pt;font-weight:600;line-height:1;letter-spacing:-.02em}
.cell .lu{position:absolute;top:1.9mm;right:1.7mm;font-size:5.6pt;color:var(--faint);font-weight:500}
.cell .lu.first{color:var(--sub);font-weight:700}
.cell.out .dn{color:#d7d9dd}.cell.out .lu{display:none}
.cell.out.red .dn{color:#efc3c0}.cell.out.blue .dn{color:#c3d1ee}
.cell .lbs{position:absolute;left:1.7mm;right:1.2mm;bottom:1.3mm}
.lb{font-size:6pt;font-weight:600;line-height:1.25;margin-top:.5mm}
.lb i{display:block;font-style:normal;font-weight:500;font-size:4.8pt;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lb.hol{color:var(--red)}.lb.term{color:var(--term)}.lb.obs{color:var(--obs)}
.cell.hasred{background:#fdf6f5}
.mft{display:flex;gap:8mm;margin-top:4mm}
.mft .ev{width:62mm;font-size:6.6pt;line-height:1.7}
.mft .ev h4,.mft .nt h4{font-size:6.5pt;letter-spacing:.25em;color:var(--sub);font-weight:700;margin-bottom:1.2mm}
.mft .ev div{display:flex;gap:1.6mm;white-space:nowrap}.mft .ev b{width:8mm;font-weight:600}
.mft .ev .k{width:3mm;font-weight:700}
.mft .nt{flex:1}
.mft .nt .ln{border-bottom:.2mm solid var(--line);height:5.6mm}
.pgno{position:absolute;bottom:6mm;right:var(--m);font-size:6pt;color:var(--faint);letter-spacing:.2em}
/* info page */
.tbl td{white-space:nowrap}.tbl{width:100%;border-collapse:collapse;font-size:7.9pt;margin-top:3mm}
.tbl td{padding:2.1mm 1.5mm;border-bottom:.2mm solid var(--line)}
.tbl td.d{font-weight:600;width:20mm}.tbl td.w{width:9mm;color:var(--sub)}
.tbl td.e{color:var(--sub)}
.tbl tr.sub td{color:var(--red)} .tbl tr.sub td.e{color:#e08a84}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:6mm}
.two h3{font-size:9pt;font-weight:700;letter-spacing:.06em}
.two h3 span{font-weight:500;color:var(--sub);margin-left:2mm;font-size:7.5pt}
.note{font-size:6.6pt;color:var(--sub);line-height:1.7;margin-top:6mm}
"""


def cover_page(kind="calendar", sub=""):
    title = "Korean Calendar" if kind == "calendar" else "Korean Planner"
    ko = "한국 달력" if kind == "calendar" else "한국 플래너"
    dots = "".join(
        f"<span class='{'r' if m in (2, 9) else ''}'>{m:02d}</span>" for m in range(1, 13))
    return f"""<div class='page cover' id='cover'><div class='pad'>
<div class='kick'>KOREAN · BILINGUAL · {E(sub)}</div>
<div class='yr'>2027</div>
<div class='t1'>{title} <span style='color:var(--sub);font-weight:500'>{ko}</span></div>
<div class='t2'>Public holidays & substitute holidays · Lunar dates · 24 solar terms<br>
공휴일 · 대체공휴일 · 음력 · 24절기 수록</div>
<div class='dots'>{dots}</div>
<div class='foot'><span>Sunday start · 일요일 시작</span><span>2027.01 — 2027.12</span></div>
</div></div>"""


def year_page(sunday_first=True, links=False, extra=""):
    minis = "".join(mini_month(YEAR, m, sunday_first, link=(f"m{m}" if links else None))
                    for m in range(1, 13))
    hl = []
    for d, ko, en, kind in HOLIDAYS:
        if d.year != YEAR:
            continue
        hl.append(f"<div><b class='red'>{d.month}.{d.day}</b><span>{E(ko)} <em>{E(en)}</em></span></div>")
    return f"""<div class='page' id='year'>{extra}<div class='pad'>
<div class='ph'><h1>2027<small>Year at a glance · 연간 달력</small></h1>
<div class='r'>Korean public holidays in red<br>공휴일은 빨간색</div></div>
<div class='yeargrid'>{minis}</div>
<div class='legend'><span><i style='background:var(--red)'></i>Sunday & holiday 일요일·공휴일</span>
<span><i style='background:var(--blue)'></i>Saturday 토요일</span></div>
<div class='hlist'>{''.join(hl)}</div>
</div></div>"""


def month_events(m):
    rows = []
    days = sorted(set([d for d in HOLIDAY_MAP if d.month == m and d.year == YEAR] +
                      [d for d in TERM_MAP if d.month == m] +
                      [d for d in OBS_MAP if d.month == m]))
    for d in days:
        for ko, en, kind in HOLIDAY_MAP.get(d, []):
            rows.append(f"<div class='red'><b>{d.day}일</b><span>{E(ko)} · {E(en)}</span></div>")
        if d in TERM_MAP:
            ko, en, t = TERM_MAP[d]
            rows.append(f"<div style='color:var(--term)'><b>{d.day}일</b><span>{E(ko)} · {E(en)}</span></div>")
        if d in OBS_MAP:
            ko, en = OBS_MAP[d]
            rows.append(f"<div style='color:var(--obs)'><b>{d.day}일</b><span>{E(ko)} · {E(en)}</span></div>")
    return "".join(rows)


def month_page(m, pageno):
    cal = calendar.Calendar(6)
    weeks = cal.monthdatescalendar(YEAR, m)
    cells = []
    for w in weeks:
        for d in w:
            lu, first = lunar_label(d)
            hasred = " hasred" if (d.month == m and d in HOLIDAY_MAP) else ""
            cells.append(
                f"<div class='cell {day_class(d, m)}{hasred}'><div class='dn'>{d.day}</div>"
                f"<div class='lu{' first' if first else ''}'>{'음 ' if first else ''}{lu}</div>"
                f"<div class='lbs'>{labels_html(d) if d.month == m else ''}</div></div>")
    wd = "".join(
        f"<div class='wd {'red' if i == 0 else ('blue' if i == 6 else '')}'>{WD_KO_SUN[i]}<em>{WD_EN_SUN[i]}</em></div>"
        for i in range(7))
    py, pm = (YEAR - 1, 12) if m == 1 else (YEAR, m - 1)
    ny, nm = (YEAR + 1, 1) if m == 12 else (YEAR, m + 1)
    nrows = len(weeks)
    lines = "".join("<div class='ln'></div>" for _ in range(5))
    return f"""<div class='page' id='m{m}'><div class='pad' style='display:flex;flex-direction:column'>
<div class='mhd'><div class='big'><div class='num'>{m:02d}</div><div class='nm'><div class='en'>{MONTH_EN[m-1]}</div>
<div class='ko'>{m}월</div><div class='yy'>2027</div></div></div>
<div class='minis'>{mini_month(py, pm)}{mini_month(ny, nm)}</div></div>
<div class='grid'>{wd}</div>
<div class='cells' style='flex:1;grid-template-rows:repeat({nrows},1fr)'>{''.join(cells)}</div>
<div class='mft'><div class='ev'><h4>THIS MONTH · 이달의 날</h4>{month_events(m)}</div>
<div class='nt'><h4>NOTES · 메모</h4>{lines}</div></div>
</div><div class='pgno'>{pageno:02d}</div></div>"""


def info_page():
    hrows = []
    for d, ko, en, kind in HOLIDAYS:
        if d.year != YEAR:
            continue
        hrows.append(f"<tr class='{'sub' if kind == 'substitute' else ''}'><td class='d'>{d.month}월 {d.day}일</td>"
                     f"<td class='w'>{'월화수목금토일'[d.weekday()]}</td><td>{E(ko)}</td><td class='e'>{E(en)}</td></tr>")
    trows = []
    for d, ko, en, t in SOLAR_TERMS:
        trows.append(f"<tr><td class='d' style='color:var(--term)'>{d.month}월 {d.day}일</td>"
                     f"<td class='w'>{t}</td><td>{E(ko)}</td><td class='e'>{E(en)}</td></tr>")
    return f"""<div class='page' id='info'><div class='pad'>
<div class='ph'><h1>Holidays & Solar Terms<small>공휴일 · 24절기</small></h1><div class='r'>Republic of Korea · 2027</div></div>
<div class='two'><div><h3>PUBLIC HOLIDAYS<span>공휴일 {sum(1 for h in HOLIDAYS if h[0].year == YEAR)}일 (대체공휴일 포함)</span></h3>
<table class='tbl'>{''.join(hrows)}</table></div>
<div><h3>24 SOLAR TERMS<span>24절기 · 시각 KST</span></h3><table class='tbl'>{''.join(trows)}</table></div></div>
<div class='note'>Substitute holiday (대체공휴일): when a holiday falls on a weekend (Seollal/Chuseok: Sunday only),
the next weekday is a day off. 현충일 has no substitute. Lunar dates (음력) are printed small in each day cell; "음 1.1" marks the first day of a lunar month.<br>
Holiday data: Korean regulations on public holidays (2026 amendment adds 노동절 5.1 and 제헌절 7.17) and KASI 2027 calendar data.
Temporary holidays announced by the government after publication are not included.<br>
대체공휴일: 공휴일이 주말과 겹치면 다음 평일이 휴일입니다(설날·추석은 일요일과 겹칠 때만). 정부가 나중에 지정하는 임시공휴일은 들어 있지 않습니다.</div>
</div></div>"""


def build_calendar(pw, ph, margin, tag, outname):
    pages = [cover_page("calendar", tag), year_page()]
    for m in range(1, 13):
        pages.append(month_page(m, m + 2))
    pages.append(info_page())
    css = CAL_CSS + f":root{{--m:{margin};--hdh:34mm}}"
    return doc(css, pages, pw, ph), outname


# ---------------------------------------------------------------- planner (landscape, tabs)
PL_CSS = MINI_CSS + """
:root{--m:11mm;--tab:13mm}
.pad{position:absolute;top:var(--m);bottom:var(--m);left:var(--m);right:calc(var(--tab) + 7mm);display:flex;flex-direction:column}
.tabs{position:absolute;top:0;right:0;bottom:0;width:var(--tab);display:flex;flex-direction:column;background:var(--tint);border-left:.2mm solid var(--line)}
.tabs a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:6.6pt;font-weight:600;color:var(--sub);border-bottom:.2mm solid var(--line);letter-spacing:.04em;text-align:center;line-height:1.15}
.tabs a:last-child{border-bottom:none}
.tabs a.on{background:var(--ink);color:#fff}
.tabs a small{display:block;font-size:5pt;font-weight:500;opacity:.75}
.cover .pad{justify-content:space-between}
.cover .kick{font-size:8.5pt;letter-spacing:.35em;color:var(--sub);font-weight:600}
.cover .yr{font-size:130pt;font-weight:700;letter-spacing:-.04em;line-height:.9;margin-top:auto}
.cover .t1{font-size:20pt;font-weight:600;margin-top:5mm}
.cover .t2{font-size:10pt;color:var(--sub);margin-top:3mm;line-height:1.7}
.cover .dots{display:flex;gap:3mm;margin-top:10mm}
.cover .dots span{flex:1;border-top:.6mm solid var(--ink);padding-top:2mm;font-size:7pt;font-weight:600;color:var(--sub)}
.cover .dots span.r{border-color:var(--red)}
.cover .foot{display:flex;justify-content:space-between;font-size:8pt;color:var(--faint);margin-top:8mm}
.ph{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:.35mm solid var(--ink);padding-bottom:2.5mm}
.ph h1{font-size:22pt;font-weight:700;letter-spacing:-.02em;display:flex;align-items:baseline;gap:3mm}
.ph h1 small{font-size:10pt;font-weight:500;color:var(--sub);letter-spacing:0}
.ph .r{font-size:7.5pt;color:var(--sub);text-align:right;line-height:1.6}
.yeargrid{display:grid;grid-template-columns:repeat(6,1fr);gap:9mm 7mm;margin-top:7mm}.yeargrid .mg{line-height:2.05;font-size:7.4pt}
.hlist{columns:3;column-gap:8mm;font-size:6.8pt;margin-top:5mm;line-height:1.8}
.hlist div{display:flex;gap:2mm;break-inside:avoid}.hlist b{width:10mm;font-weight:600}.hlist em{font-style:normal;color:var(--faint)}
/* month */
.mwrap{flex:1;display:flex;gap:6mm;margin-top:3mm;min-height:0}
.mgrid{flex:1;display:flex;flex-direction:column}
.wdrow,.prow{display:grid;grid-template-columns:8mm repeat(7,1fr)}
.wd{font-size:7pt;font-weight:700;padding:1.4mm 1.4mm;letter-spacing:.04em}
.wd em{font-style:normal;font-weight:500;color:var(--faint);margin-left:1mm;font-size:5.6pt}
.prows{flex:1;display:grid;border-top:.35mm solid var(--ink)}
.wk{display:flex;align-items:flex-start;justify-content:center;padding-top:1.6mm;font-size:6pt;font-weight:700;color:var(--sub);border-bottom:.2mm solid var(--line)}
.wk span{background:var(--tint);border-radius:1mm;padding:.6mm 1mm}
.cell{border-bottom:.2mm solid var(--line);border-left:.2mm solid var(--line);padding:1.3mm 1.5mm;position:relative;overflow:hidden}
.cell .dn{font-size:12pt;font-weight:600;line-height:1}
.cell .lu{position:absolute;top:1.6mm;right:1.5mm;font-size:5.4pt;color:var(--faint);font-weight:500}
.cell .lu.first{color:var(--sub);font-weight:700}
.cell.out .dn{color:#d7d9dd}.cell.out .lu{display:none}
.cell.out.red .dn{color:#efc3c0}.cell.out.blue .dn{color:#c3d1ee}
.cell.hasred{background:#fdf6f5}
.cell .lbs{position:absolute;left:1.5mm;right:1mm;bottom:1mm}
.lb{font-size:5.6pt;font-weight:600;line-height:1.25;margin-top:.4mm}
.lb i{display:block;font-style:normal;font-weight:500;font-size:4.5pt;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lb.hol{color:var(--red)}.lb.term{color:var(--term)}.lb.obs{color:var(--obs)}
.side{width:58mm;display:flex;flex-direction:column;gap:5mm}
.box h4{font-size:6.4pt;letter-spacing:.22em;color:var(--sub);font-weight:700;padding-bottom:1.2mm;border-bottom:.35mm solid var(--ink)}
.ln{border-bottom:.2mm solid var(--line);height:6mm;font-size:7pt;display:flex;align-items:center;gap:2mm}
.ck::before{content:'';width:2.6mm;height:2.6mm;border:.25mm solid var(--line2);border-radius:.6mm;display:inline-block}
/* week */
.wgrid{flex:1;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:1fr 1fr;gap:4mm 5mm;margin-top:4mm}
.day{display:flex;flex-direction:column;min-height:0}
.day .h{display:flex;align-items:baseline;gap:2mm;border-bottom:.35mm solid var(--ink);padding-bottom:1.2mm}
.day .h .n{font-size:17pt;font-weight:700;line-height:1;letter-spacing:-.02em}
.day .h .w{font-size:7pt;font-weight:700;letter-spacing:.06em}
.day .h .w em{font-style:normal;font-weight:500;color:var(--faint);margin-left:1mm}
.day .h .lu{margin-left:auto;font-size:6pt;color:var(--faint);font-weight:500}
.day .h .lu.first{color:var(--sub);font-weight:700}
.day .tags{min-height:0}
.day .tags .lb{display:inline-block;margin-right:2mm;margin-top:1mm}
.day .tags .lb i{display:inline;margin-left:1mm}
.lines{flex:1;display:flex;flex-direction:column}.lines i{flex:1;border-bottom:.2mm solid var(--line)}
.day.out .h .n,.day.out .h .w{color:#c9ccd1}
.day.red .h{border-color:var(--red)}
.notes .h .n{font-size:11pt;letter-spacing:.2em}
.wtitle a{color:var(--sub)}
.navs{display:flex;gap:2mm;font-size:7pt;font-weight:600}
.navs a{border:.25mm solid var(--line2);border-radius:1mm;padding:.8mm 2.2mm;color:var(--sub)}
/* habit / budget */
.hab{flex:1;display:grid;margin-top:4mm;border-top:.35mm solid var(--ink)}
.hab div{border-bottom:.2mm solid var(--line);border-right:.2mm solid var(--line);font-size:5.8pt;color:var(--faint);display:flex;align-items:center;justify-content:center;font-weight:600}
.hab div.nm{justify-content:flex-start;padding-left:2mm;color:var(--sub);font-size:6.6pt}
.btbl{width:100%;border-collapse:collapse;font-size:7.4pt}
.btbl th{text-align:left;font-size:6.4pt;letter-spacing:.15em;color:var(--sub);font-weight:700;padding:1.6mm 1.6mm;border-bottom:.35mm solid var(--ink)}
.btbl td{border-bottom:.2mm solid var(--line);height:8.9mm;padding:0 1.6mm;color:var(--sub)}
.cols{flex:1;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6mm;margin-top:4mm}
.dotgrid{flex:1;margin-top:4mm;background-image:radial-gradient(circle,#c4c8ce .28mm,transparent .3mm);background-size:5mm 5mm;background-position:0 0}
.lined{flex:1;margin-top:2mm}
.small{font-size:6.4pt;color:var(--sub);line-height:1.7}
"""


def week_starts():
    d = D(2026, 12, 28)
    out = []
    while d <= D(2027, 12, 31):
        out.append(d)
        d += dt.timedelta(7)
    return out


LINES12 = '<i></i>' * 12
WEEKS = week_starts()  # 53 Monday-start weeks


def week_index(d):
    for i, s in enumerate(WEEKS):
        if s <= d < s + dt.timedelta(7):
            return i
    return None


def tabs(active):
    items = [("year", "Y", "연간"), ("info", "H", "휴일")]
    items += [(f"m{m}", MONTH_EN3[m - 1], f"{m}월") for m in range(1, 13)]
    items += [("habit", "HB", "습관"), ("budget", "$", "가계"), ("notes", "N", "메모")]
    out = []
    for aid, lab, ko in items:
        out.append(f"<a href='#{aid}' class='{'on' if aid == active else ''}'>{lab}<small>{ko}</small></a>")
    return f"<div class='tabs'>{''.join(out)}</div>"


def pl_month(m):
    cal = calendar.Calendar(0)
    weeks = cal.monthdatescalendar(YEAR, m)
    wd_order = [1, 2, 3, 4, 5, 6, 0]
    wd = "<div></div>" + "".join(
        f"<div class='wd {'red' if i == 0 else ('blue' if i == 6 else '')}'>{WD_KO_SUN[i]}<em>{WD_EN_SUN[i]}</em></div>"
        for i in wd_order)
    rows = []
    for w in weeks:
        wi = week_index(w[0])
        rows.append(f"<a class='wk' href='#w{wi}'><span>W{wi + 1:02d}</span></a>")
        for d in w:
            lu, first = lunar_label(d)
            hasred = " hasred" if (d.month == m and d in HOLIDAY_MAP) else ""
            rows.append(
                f"<a class='cell {day_class(d, m)}{hasred}' href='#w{wi}'><div class='dn'>{d.day}</div>"
                f"<div class='lu{' first' if first else ''}'>{'음 ' if first else ''}{lu}</div>"
                f"<div class='lbs'>{labels_html(d) if d.month == m else ''}</div></a>")
    goals = "".join("<div class='ln ck'></div>" for _ in range(6))
    notes = "".join("<div class='ln'></div>" for _ in range(9))
    return f"""<div class='page' id='m{m}'>{tabs(f'm{m}')}<div class='pad'>
<div class='ph'><h1>{m:02d} {MONTH_EN[m-1]}<small>{m}월 · 2027</small></h1>
<div class='r'>Tap a week to open it · 주를 누르면 주간 페이지로</div></div>
<div class='mwrap'><div class='mgrid'><div class='wdrow'>{wd}</div>
<div class='prows prow' style='grid-template-rows:repeat({len(weeks)},1fr)'>{''.join(rows)}</div></div>
<div class='side'><div class='box'><h4>GOALS · 목표</h4>{goals}</div>
<div class='box' style='flex:1'><h4>NOTES · 메모</h4>{notes}</div></div></div>
</div></div>"""


def pl_week(i):
    s = WEEKS[i]
    days = [s + dt.timedelta(k) for k in range(7)]
    e = days[-1]
    ref = max(s, D(2027, 1, 1)) if s.year < YEAR else s
    mref = ref.month if ref.year == YEAR else 12
    boxes = []
    for d in days:
        lu, first = lunar_label(d)
        wdi = (d.weekday() + 1) % 7  # Sun=0
        cls = "out" if d.year != YEAR else ""
        cls += " red" if is_red(d) else ""
        col = "red" if is_red(d) else ("blue" if d.weekday() == 5 else "")
        boxes.append(f"""<div class='day {cls}'><div class='h'><span class='n {col}'>{d.day}</span>
<span class='w {col}'>{WD_KO_SUN[wdi]}<em>{WD_EN_SUN[wdi]}</em></span>
<span class='lu{' first' if first else ''}'>음 {lu}</span></div>
<div class='tags'>{labels_html(d)}</div><div class='lines'>{LINES12}</div></div>""")
    boxes.append(f"""<div class='day notes'><div class='h'><span class='n'>NOTES</span><span class='w'>메모 · 이번 주</span></div>
<div class='lines'>{LINES12}</div></div>""")
    rng = f"{MONTH_EN3[s.month-1].title()} {s.day} – {MONTH_EN3[e.month-1].title()} {e.day}"
    rko = f"{s.month}.{s.day} – {e.month}.{e.day}"
    prev = f"<a href='#w{i-1}'>‹ W{i:02d}</a>" if i > 0 else ""
    nxt = f"<a href='#w{i+1}'>W{i+2:02d} ›</a>" if i < len(WEEKS) - 1 else ""
    return f"""<div class='page' id='w{i}'>{tabs(f'm{mref}')}<div class='pad'>
<div class='ph'><h1>Week {i+1:02d}<small class='wtitle'>{rng} · {rko} · <a href='#m{mref}'>{MONTH_EN[mref-1]} {mref}월</a></small></h1>
<div class='navs'>{prev}{nxt}</div></div>
<div class='wgrid'>{''.join(boxes)}</div></div></div>"""


def pl_habit():
    n = 31
    cols = f"grid-template-columns:34mm repeat({n},1fr);grid-template-rows:6mm repeat(14,1fr)"
    cells = ["<div class='nm' style='color:var(--ink);font-weight:700'>HABIT · 습관</div>"]
    cells += [f"<div>{k}</div>" for k in range(1, n + 1)]
    for r in range(14):
        cells.append("<div class='nm'></div>")
        cells += ["<div></div>"] * n
    return f"""<div class='page' id='habit'>{tabs('habit')}<div class='pad'>
<div class='ph'><h1>Habit Tracker<small>습관 기록 · Month ______ 월</small></h1>
<div class='r'>Duplicate this page each month · 매달 페이지를 복제해 쓰세요</div></div>
<div class='hab' style='{cols}'>{''.join(cells)}</div></div></div>"""


def pl_budget():
    inc = "".join("<tr><td></td><td></td><td></td></tr>" for _ in range(7))
    fixed = "".join(f"<tr><td>{x}</td><td></td><td></td></tr>" for x in
                    ["월세·관리비 Rent", "통신 Phone", "보험 Insurance", "구독 Subscriptions", "교통 Transport", "대출 Loan", "공과금 Utilities", "", "", "", "", "", "", "", ""])
    var = "".join(f"<tr><td>{x}</td><td></td><td></td></tr>" for x in
                  ["식비 Groceries", "외식 Dining", "생활 Household", "쇼핑 Shopping", "건강 Health", "경조사 Gifts", "교육 Education", "여가 Leisure", "", "", "", "", "", "", ""])
    page1 = f"""<div class='page' id='budget'>{tabs('budget')}<div class='pad'>
<div class='ph'><h1>Monthly Budget<small>월 가계부 · Month ______ 월</small></h1>
<div class='r'>Duplicate monthly · 매달 복제</div></div>
<div class='cols'>
<div><table class='btbl'><tr><th>INCOME 수입</th><th>PLAN 예산</th><th>ACTUAL 실제</th></tr>{inc}
<tr><td style='color:var(--ink);font-weight:700'>합계 Total</td><td></td><td></td></tr></table>
<table class='btbl' style='margin-top:6mm'><tr><th>SAVINGS 저축</th><th>GOAL 목표</th><th>SAVED 저축액</th></tr>
{'<tr><td></td><td></td><td></td></tr>' * 6}</table></div>
<div><table class='btbl'><tr><th>FIXED 고정비</th><th>PLAN</th><th>ACTUAL</th></tr>{fixed}
<tr><td style='color:var(--ink);font-weight:700'>합계 Total</td><td></td><td></td></tr></table></div>
<div><table class='btbl'><tr><th>VARIABLE 변동비</th><th>PLAN</th><th>ACTUAL</th></tr>{var}
<tr><td style='color:var(--ink);font-weight:700'>합계 Total</td><td></td><td></td></tr></table></div>
</div></div></div>"""
    rows = "".join(f"<tr><td style='color:var(--ink);font-weight:600'>{m}월 {MONTH_EN3[m-1].title()}</td>"
                   f"<td></td><td></td><td></td><td></td></tr>" for m in range(1, 13))
    page2 = f"""<div class='page' id='budget2'>{tabs('budget')}<div class='pad'>
<div class='ph'><h1>Yearly Overview<small>연간 가계 요약 · 2027</small></h1><div class='r'>Income · Expenses · Savings</div></div>
<div style='margin-top:4mm'><table class='btbl'><tr><th>MONTH 월</th><th>INCOME 수입</th><th>EXPENSES 지출</th>
<th>SAVINGS 저축</th><th>NOTE 메모</th></tr>{rows}
<tr><td style='color:var(--ink);font-weight:700'>합계 Total</td><td></td><td></td><td></td><td></td></tr></table></div>
</div></div>"""
    return [page1, page2]


def pl_notes():
    return [f"""<div class='page' id='notes'>{tabs('notes')}<div class='pad'>
<div class='ph'><h1>Notes<small>메모 · lined</small></h1><div class='r'></div></div><div class='lined lines'>{''.join(['<i></i>']*24)}</div></div></div>""",
            f"""<div class='page' id='notes2'>{tabs('notes')}<div class='pad'>
<div class='ph'><h1>Notes<small>메모 · dot grid</small></h1><div class='r'></div></div><div class='dotgrid'></div></div></div>"""]


def pl_cover():
    dots = "".join(f"<a href='#m{m}' class='{'r' if m in (2, 9) else ''}' style='flex:1;border-top:.6mm solid {'var(--red)' if m in (2, 9) else 'var(--ink)'};padding-top:2mm;font-size:7pt;font-weight:600;color:var(--sub)'>{m:02d}</a>" for m in range(1, 13))
    return f"""<div class='page cover' id='cover'>{tabs('')}<div class='pad'>
<div class='kick'>DIGITAL PLANNER · GOODNOTES · NOTABILITY</div>
<div class='yr'>2027</div>
<div class='t1'>Korean Planner <span style='color:var(--sub);font-weight:500'>한국 플래너</span></div>
<div class='t2'>Monthly · Weekly · Habit · Budget — with Korean holidays, lunar dates & 24 solar terms<br>
월간 · 주간 · 습관 · 가계부 — 공휴일 · 음력 · 24절기 수록 · 탭을 누르면 이동</div>
<div style='display:flex;gap:3mm;margin-top:10mm'>{dots}</div>
<div class='foot'><span>Monday start · 월요일 시작</span><span>2027.01 — 2027.12</span></div>
</div></div>"""


def pl_year():
    minis = "".join(mini_month(YEAR, m, False, link=f"m{m}") for m in range(1, 13))
    hl = "".join(f"<div><b class='red'>{d.month}.{d.day}</b><span>{E(ko)} <em>{E(en)}</em></span></div>"
                 for d, ko, en, k in HOLIDAYS if d.year == YEAR)
    return f"""<div class='page' id='year'>{tabs('year')}<div class='pad'>
<div class='ph'><h1>2027<small>Year at a glance · 연간 달력</small></h1><div class='r'>Tap a month · 월을 누르면 이동</div></div>
<div class='yeargrid'>{minis}</div><div class='hlist'>{hl}</div></div></div>"""


def pl_info():
    hrows = "".join(
        f"<tr class='{'sub' if k == 'substitute' else ''}'><td class='d'>{d.month}월 {d.day}일</td><td class='w'>{'월화수목금토일'[d.weekday()]}</td>"
        f"<td>{E(ko)}</td><td class='e'>{E(en)}</td></tr>" for d, ko, en, k in HOLIDAYS if d.year == YEAR)
    trows = "".join(f"<tr><td class='d' style='color:var(--term)'>{d.month}월 {d.day}일</td><td class='w'>{t}</td>"
                    f"<td>{E(ko)}</td><td class='e'>{E(en)}</td></tr>" for d, ko, en, t in SOLAR_TERMS)
    css = """<style>.tbl{width:100%;border-collapse:collapse;font-size:6.6pt;margin-top:2mm}
.tbl td{padding:.85mm 1.4mm;border-bottom:.2mm solid var(--line)}.tbl td.d{font-weight:600;width:17mm}
.tbl td.w{width:9mm;color:var(--sub)}.tbl td.e{color:var(--sub)}.tbl tr.sub td{color:var(--red)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:9mm;margin-top:4mm}.two h3{font-size:8pt;font-weight:700;letter-spacing:.06em}
.two h3 span{font-weight:500;color:var(--sub);margin-left:2mm;font-size:7pt}</style>"""
    return f"""<div class='page' id='info'>{tabs('info')}{css}<div class='pad'>
<div class='ph'><h1>Holidays & Solar Terms<small>공휴일 · 24절기 · 2027</small></h1><div class='r'>Red = day off · 빨간색 = 쉬는 날</div></div>
<div class='two'><div><h3>PUBLIC HOLIDAYS<span>공휴일 (대체공휴일 포함)</span></h3><table class='tbl'>{hrows}</table></div>
<div><h3>24 SOLAR TERMS<span>24절기 · KST</span></h3><table class='tbl'>{trows}</table></div></div></div></div>"""


def build_planner():
    pages = [pl_cover(), pl_year(), pl_info()]
    for m in range(1, 13):
        pages.append(pl_month(m))
        for i, s in enumerate(WEEKS):
            # weekly pages follow the month in which the week starts (week 0 -> January)
            ms = s.month if s.year == YEAR else 1
            if ms == m:
                pages.append(pl_week(i))
    pages.append(pl_habit())
    pages += pl_budget()
    pages += pl_notes()
    return doc(PL_CSS, pages, "297mm", "210mm"), len(pages)


def main():
    jobs = []
    for (pw, ph, mg, tag, name) in [
        ("210mm", "297mm", "13mm", "A4", "2027_Korean_Calendar_A4.pdf"),
        ("8.5in", "11in", "0.5in", "US LETTER", "2027_Korean_Calendar_Letter.pdf"),
    ]:
        h, out = build_calendar(pw, ph, mg, tag, name)
        p = os.path.join(TMP, name + ".html")
        open(p, "w", encoding="utf-8").write(h)
        jobs.append({"type": "pdf", "html": p, "out": os.path.join(DIST, out)})
    h, n = build_planner()
    p = os.path.join(TMP, "planner.html")
    open(p, "w", encoding="utf-8").write(h)
    jobs.append({"type": "pdf", "html": p, "out": os.path.join(DIST, "2027_Korean_Digital_Planner_A4_Landscape.pdf")})
    jp = os.path.join(TMP, "jobs.json")
    json.dump(jobs, open(jp, "w"))
    subprocess.run(["node", os.path.join(HERE, "render.cjs"), jp], check=True)
    print("planner pages:", n)


if __name__ == "__main__":
    if not os.path.exists(os.path.join(FONT_DIR, "Pretendard-Regular.ttf")):
        sys.exit("fonts missing: run ./fetch_fonts.sh")
    main()
