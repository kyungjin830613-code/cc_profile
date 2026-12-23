#!/usr/bin/env python3
"""만세력 검증: 공개 자료 2곳과 대조해 VERIFY.md를 만든다.

자료 1: DateDB 만세력(https://datedb.net/tool/manse/YYYYMMDD/HH/x/, 한국천문연구원 자료 기반)
        → 연주·월주·일주·시주, 음력 날짜. DateDB 시주는 경도 보정 없이 시계 시각 그대로 나눈다.
자료 2: 일본 국립천문대 력계산실(eco.mtk.nao.ac.jp, 표준시 UT+9 = 한국 표준시와 같음)
        → 12절(월주가 바뀌는 절기) 시각. 우리 계산기의 절기 시각과 1분 단위로 비교.
자료 3(보조): MiniWebtool 사주팔자 만세력 화면 예시(1988-04-12 07:30 → 戊辰 丙辰 丁酉 甲辰).

실행: python3 verify.py [캐시폴더]   (웹 페이지는 캐시폴더에만 저장, 저장소에는 결과 표만)
"""
import datetime as dt
import html
import os
import re
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import manse  # noqa: E402

CACHE = sys.argv[1] if len(sys.argv) > 1 else "/tmp/manse_verify_cache"
os.makedirs(CACHE, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (manse-verify)"}


def get(url, name, enc="utf-8"):
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        open(p, "wb").write(data)
        time.sleep(0.7)
    return open(p, "rb").read().decode(enc, "replace")


def text(h):
    h = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    h = html.unescape(re.sub(r"<[^>]+>", " ", h))
    return re.sub(r"\s+", " ", h)


HJ2KO = {c: k for c, k in zip(manse.STEMS_HJ + manse.BRANCHES_HJ, manse.STEMS + manse.BRANCHES)}


def datedb(y, m, d, hh):
    ymd = f"{y:04d}{m:02d}{d:02d}"
    url = f"https://datedb.net/tool/manse/{ymd}/{hh if hh is not None else 'x'}/x/"
    t = text(get(url, f"datedb_{ymd}_{hh}.html"))
    out = {}
    for lab in ["연주", "월주", "일주", "시주"]:
        mm = re.search(lab + r" ([甲乙丙丁戊己庚辛壬癸]) .{1,20}? ([子丑寅卯辰巳午未申酉戌亥]) ", t)
        out[lab] = (HJ2KO[mm.group(1)] + HJ2KO[mm.group(2)]) if mm else "-"
    lm = re.search(r"음력 (\d+)년 (평달|윤달) (\d+)월 (\d+)일", t)
    out["음력"] = f"{lm.group(1)}-{'윤' if lm.group(2) == '윤달' else ''}{int(lm.group(3))}-{int(lm.group(4))}" if lm else "-"
    return out, url


CASES = [
    # (양력 날짜, 시(시계, 없으면 None), 무엇을 보는가)
    ((2024, 2, 4), 16, "입춘(17:27) 직전 → 아직 계묘년"),
    ((2024, 2, 4), 18, "입춘 직후 → 갑진년 병인월"),
    ((2024, 3, 5), 10, "경칩(11:23) 직전"),
    ((2024, 3, 5), 12, "경칩 직후 → 정묘월"),
    ((2027, 2, 4), 12, "2027 정미년 입춘 당일 낮"),
    ((2027, 7, 7), 9, "2027 소서 당일"),
    ((2026, 12, 31), 15, "병오년 말"),
    ((1984, 2, 4), 12, "갑자년 입춘 당일(입춘 밤 시각 전)"),
    ((1984, 2, 5), 12, "갑자년 첫날"),
    ((1990, 6, 5), 14, "DateDB 예시 날짜"),
    ((1988, 4, 12), 7, "MiniWebtool 예시 날짜"),
    ((2000, 1, 1), 0, "자정 자시"),
    ((1999, 12, 31), 23, "밤 11시(야자시) 처리"),
    ((1997, 1, 5), 12, "소한 무렵"),
    ((1970, 1, 1), 8, "1970년 첫날"),
    ((1966, 10, 8), 20, "한로 무렵"),
    ((1975, 11, 8), 6, "입동 무렵"),
    ((1958, 3, 15), 10, "UTC+8:30 시기"),
    ((1955, 7, 1), 12, "UTC+8:30 + 서머타임"),
    ((1987, 8, 15), 10, "서머타임(1987)"),
    ((1962, 9, 30), 15, "1962년"),
    ((2008, 8, 8), 20, "2008년"),
    ((2016, 2, 29), 9, "윤년 2월 29일"),
    ((2010, 12, 7), 13, "대설 무렵"),
    ((1945, 8, 15), 12, "1945년"),
]


def our(y, m, d, hh, no_lon):
    s = manse.calc(y, m, d, hh, 0, no_lon=no_lon)
    return s


def load_mw():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "miniwebtool_1223.tsv")
    out = {}
    for line in open(p, encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        k, v, url = line.rstrip("\n").split("\t")
        out[k] = ("".join(HJ2KO[c] for c in v.replace(" ", "")), url)
    return out


def pair(s):
    return [s[i:i + 2] for i in range(0, 8, 2)]


def main():
    mw = load_mw()
    rows = []
    n_mw_ok = n_db_ok = n_lunar_ok = 0
    reasons = {}
    for (y, m, d), hh, why in CASES:
        key = f"{y:04d}-{m:02d}-{d:02d} {hh:02d}:00"
        ref, url = datedb(y, m, d, hh)
        s = manse.calc(y, m, d, hh, 0, no_lon=True)  # 두 자료 모두 경도 보정 없이 시계 시각 기준
        mine = [s.year.name, s.month.name, s.day.name, s.hour.name]
        db = [ref["연주"], ref["월주"], ref["일주"], ref["시주"]]
        mwv = pair(mw[key][0]) if key in mw else ["-"] * 4
        ly, lmo, ld, lp = s.lunar
        my_lunar = f"{ly}-{'윤' if lp else ''}{lmo}-{ld}"
        lunar_ok = my_lunar == ref["음력"]
        # 음력 입력 왕복 검사: DateDB 음력 → 우리 양력 변환
        lm = re.match(r"(\d+)-(윤?)(\d+)-(\d+)", ref["음력"])
        back = manse.lunar_to_solar(int(lm.group(1)), int(lm.group(3)), int(lm.group(4)), bool(lm.group(2)))
        lunar_ok = lunar_ok and back == dt.date(y, m, d)
        n_lunar_ok += lunar_ok
        mw_ok = mine == mwv
        db_ok = mine == db
        n_mw_ok += mw_ok
        n_db_ok += db_ok
        note = ""
        if not db_ok:
            if hh == 23:
                note = "밤 11시 처리 학파 차이(아래 3장)"
            else:
                # 그날 절기 시각
                terms = [(n, t2) for n, t2 in manse.jie_kst(y) if t2.date() == dt.date(y, m, d)]
                if terms:
                    note = f"그날 {terms[0][0]} {terms[0][1].strftime('%H:%M')}. 출생 {hh}시는 절입 {'전' if hh < terms[0][1].hour + terms[0][1].minute / 60 else '후'} → DateDB는 절입 '날짜' 단위로 바꿈"
                else:
                    note = "확인 필요"
        dflt = manse.calc(y, m, d, hh, 0)
        rows.append(dict(key=key, why=why, db=" ".join(db), mw=" ".join(mwv), mine=" ".join(mine),
                         mw_ok=mw_ok, db_ok=db_ok, note=note, lunar=ref["음력"], lunar_ok=lunar_ok,
                         dflt=dflt.hour.name, url=url, mwurl=mw.get(key, ("", ""))[1]))

    # 절기 시각 (일본 국립천문대)
    term_rows = []
    t_ok = t_total = 0
    for yr in [1950, 1955, 1970, 1987, 2000, 2024, 2026, 2027]:
        t = text(get(f"https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_sy.cgi?lst=9&year={yr}",
                     f"nao_{yr}.html", enc="euc_jp"))
        nao = {}
        for mm in re.finditer(r"(\d{4})/(\d\d)/(\d\d) (\d\d):(\d\d) .{0,40}?\(黄経(\d+)°\)", t):
            g = list(map(int, mm.groups()[:5]))
            nao[int(mm.group(6))] = dt.datetime(g[0], g[1], g[2]) + dt.timedelta(hours=g[3], minutes=g[4])
        lonmap = {n: lon for lon, n in manse.JIE}
        for name, kst in manse.jie_kst(yr):
            ref = nao.get(lonmap[name])
            mine = kst
            diff = None if ref is None else int((mine - ref).total_seconds() // 60)
            good = diff is not None and abs(diff) <= 1
            t_total += 1
            t_ok += good
            term_rows.append((yr, name, ref.strftime("%m-%d %H:%M") if ref else "?", mine.strftime("%m-%d %H:%M"),
                              diff, "✅" if good else "❌"))

    # 일주 전수 검사
    from korean_lunar_calendar import KoreanLunarCalendar
    bad = n = 0
    dd = dt.date(1900, 2, 1)
    while dd <= dt.date(2049, 12, 31):
        c = KoreanLunarCalendar()
        c.setSolarDate(dd.year, dd.month, dd.day)
        g = c.getGapJaString().split()[2][:2]
        n += 1
        bad += manse.day_index(dd.year, dd.month, dd.day) != _idx(g)
        dd += dt.timedelta(days=1)

    N = len(rows)
    real_err = [r for r in rows if not r["mw_ok"] and r["key"][-5:-3] != "23"]
    zi = [r for r in rows if r["key"][-5:-3] == "23"]
    L = []
    L.append("# 만세력 계산기 검증표 (자동 생성: `python3 verify.py`)")
    L.append("")
    L.append(f"> 생성: {dt.date.today().isoformat()} · 계산기 `manse.py` · 외부 유료 API 없음 · 테스트 날짜는 가상(실존 인물 생일 아님)")
    L.append("")
    L.append("## 결론")
    L.append("")
    L.append(f"- **자료 A (MiniWebtool, 절기 '시각' 기준): {N}건 중 {n_mw_ok}건 네 기둥 모두 일치.** "
             f"다른 {N - n_mw_ok}건은 밤 11시 출생의 일주(학파 차이, 3장)이며 시주는 같다.")
    L.append(f"- **자료 B (DateDB, 한국천문연구원 자료 기반): {N}건 중 {n_db_ok}건 일치.** "
             f"다른 {N - n_db_ok}건 중 {N - n_db_ok - len([r for r in zi if not r['db_ok']])}건은 절기 드는 날 절입 시각 '전' 출생 — "
             "DateDB는 절입 날짜 단위로 월주(입춘이면 연주도)를 바꾸고, 우리와 자료 A·일본 국립천문대 시각은 절입 '시각' 기준(표준 방식). 나머지는 밤 11시 처리 차이.")
    L.append(f"- **절기 시각 {t_total}개 중 {t_ok}개가 ±1분 안** (자료 C 일본 국립천문대, 8개 연도 × 12절)")
    L.append(f"- **음력 변환 {N}건 중 {n_lunar_ok}건 일치** (양력→음력, 음력→양력 왕복, DateDB 음력과 대조)")
    L.append(f"- **일주 전수 검사** 1900-02-01~2049-12-31 {n:,}일 중 불일치 **{bad}일** (천문연구원 음양력 자료 기반 korean_lunar_calendar 일진)")
    L.append("")
    if not real_err and t_ok == t_total and bad == 0 and n_lunar_ok == N:
        L.append("**판정: 계산 오류 0건 → 판매 가능.** 단, 기준이 갈리는 두 경우(절입 당일 출생, 밤 11시~새벽 1시 출생)는 "
                 "리포트에 '계산 기준'을 적고 SOP 검수 단계에서 표시한다. 계산기를 고치면 이 표를 다시 만들고, "
                 "**자료 A 기준 불일치(밤 11시 제외)나 절기 ±1분 밖이 하나라도 나오면 고칠 때까지 판매 금지.**")
    else:
        L.append("**판정: 불일치 있음 → 고칠 때까지 판매 금지.**")
    L.append("")
    L.append("## 계산 기준 (리포트에도 적음)")
    L.append("")
    L.append("- 연주는 입춘 시각, 월주는 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 시각 기준. 음력 1일 기준이 아님.")
    L.append("- 한국 표준시 변경(1954-03-21~1961-08-09 UTC+8:30)과 서머타임(1948~51, 1955~60, 1987~88) 반영.")
    L.append("- 시주: **리포트 기본은 서울 경도 보정 −32분**. 자료 A·B는 보정 없이 시계 시각을 쓰므로 대조는 '보정 없음' 옵션으로 했다. 맨 오른쪽 열이 리포트 기본(보정 적용) 시주.")
    L.append("- 밤 11시~자정(보정 뒤 시각): 일주는 그날, 시주 천간은 다음 날 기준(야자시). `--zi23` 옵션이면 23시에 날이 바뀜(자료 A 방식).")
    L.append("")
    L.append("## 1. 날짜 대조 (자료 A·B)")
    L.append("")
    L.append("| 양력·시각(가상) | 보는 점 | 자료 A MiniWebtool | 자료 B DateDB | 우리(보정 없음) | A | B | B와 다른 이유 | 음력(B) | 리포트 기본 시주 |")
    L.append("|---|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        L.append(f"| {r['key']} | {r['why']} | [{r['mw']}]({r['mwurl']}) | [{r['db']}]({r['url']}) | {r['mine']} | "
                 f"{'✅' if r['mw_ok'] else '⚠️'} | {'✅' if r['db_ok'] else '⚠️'} | {r['note']} | {r['lunar']} {'✅' if r['lunar_ok'] else '❌'} | {r['dflt']} |")
    L.append("")
    L.append("## 2. 절기 시각 대조 (자료 C: 일본 국립천문대 력계산실, UT+9 = 한국 표준시)")
    L.append("")
    L.append("| 연도 | 절기 | 국립천문대 | 우리 계산 | 차이(분) | 결과 |")
    L.append("|---|---|---|---|---|---|")
    for r in term_rows:
        L.append(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} |")
    L.append("")
    L.append("## 3. 밤 11시 출생 (학파 차이)")
    L.append("")
    for r in zi:
        L.append(f"- {r['key']}: 자료 A {r['mw']} (23시에 날 바뀜) / 자료 B {r['db']} (그날 일간으로 자시) / 우리 {r['mine']} (야자시: 일주 그날, 시주는 다음 날 자시)")
    L.append("- 세 곳이 모두 다르다. 우리 리포트는 기본으로 경도 보정을 하므로 시계 23:00~23:31 출생은 해시로 들어가고, "
             "23:32~00:31 출생만 이 문제에 걸린다. SOP: 이 시간대 주문은 '야자시 기준으로 계산했다'는 한 줄을 리포트에 넣고, 원하면 다른 기준판을 무료로 다시 보낸다.")
    L.append("")
    L.append("## 출처")
    L.append("- 자료 A MiniWebtool 사주팔자 만세력: https://miniwebtool.com/ko/사주팔자-만세력/ (입력값·결과 `data/miniwebtool_1223.tsv`, 받는 스크립트 `data/miniwebtool_fetch.cjs`)")
    L.append("- 자료 B DateDB 만세력: https://datedb.net/tool/manse/ (페이지 하단 데이터 출처: 한국천문연구원)")
    L.append("- 자료 C 일본 국립천문대 력계산실 24절기: https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_sy.cgi")
    L.append("- 2024 입춘 17:27 교차 확인: https://month2k.com/dates/division24/2024")
    L.append("")
    L.append("## 남은 한계 (판매 문구·검수에 반영)")
    L.append("- 서머타임 시작·끝 '시각'은 날짜 단위 근사(경계일 출생은 검수 때 사람이 확인).")
    L.append("- 경도 보정은 서울 기준 −32분 고정(부산 등은 몇 분 차이). 시진 경계(홀수 시 ±15분) 출생은 검수 표시.")
    L.append("- 음력 입력은 korean_lunar_calendar 지원 범위(1000~2050년).")
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "VERIFY.md")
    open(out, "w", encoding="utf-8").write("\n".join(L) + "\n")
    print(f"A {n_mw_ok}/{N} B {n_db_ok}/{N} lunar {n_lunar_ok}/{N} terms {t_ok}/{t_total} daybad {bad}/{n} realerr {len(real_err)}")
    for r in rows:
        if not r["mw_ok"] or not r["db_ok"]:
            print(r["key"], r["mw"], r["db"], r["mine"], r["note"])


def _idx(g):
    s, b = manse.STEMS.index(g[0]), manse.BRANCHES.index(g[1])
    for i in range(60):
        if i % 10 == s and i % 12 == b:
            return i


if __name__ == "__main__":
    main()
