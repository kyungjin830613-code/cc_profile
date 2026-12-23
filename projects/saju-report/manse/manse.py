#!/usr/bin/env python3
"""만세력 계산기 (리야, 2026-12-23)

입력: 양력/음력 생년월일 + 태어난 시각(모르면 None) → 연주·월주·일주·시주, 오행 개수, 십신.

기준 (리포트에 그대로 적는다)
- 연주: 입춘 시각 기준으로 해가 바뀜.
- 월주: 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 시각 기준.
  절기 시각은 ephem(천문 계산)으로 태양 겉보기 황경을 직접 구함 (외부 API 없음).
- 일주: 율리우스일 계산(1900-01-01 = 갑술일 기준과 일치).
- 시각: 한국 표준시 변경(1954-03-21~1961-08-09 UTC+8:30)과 서머타임(1948~51, 1955~60, 1987~88)을
  반영해 실제 시각(UTC)으로 바꾼 뒤 절기와 비교.
- 시주: 서울 경도 보정(-32분, 표준시 경선 135도와 서울 127도 차이)을 적용한 시각으로 시진을 나눔.
  자시(23:00~01:00 보정 시각)에서 23~24시는 '야자시': 일주는 그날 그대로, 시주 천간은 다음 날 기준.
  (학파마다 다름. 옵션 zi_mode='midnight'(기본) / 'zi23'(23시에 날 바뀜) / no_lon=True 로 바꿀 수 있음)
- 음력 입력: korean_lunar_calendar(한국천문연구원 음양력 자료 기반)로 양력 변환, 윤달 지원.
"""
from __future__ import annotations

import datetime as dt
import math
from dataclasses import dataclass, field
from functools import lru_cache

import ephem
from korean_lunar_calendar import KoreanLunarCalendar

STEMS = "갑을병정무기경신임계"
BRANCHES = "자축인묘진사오미신유술해"
STEMS_HJ = "甲乙丙丁戊己庚辛壬癸"
BRANCHES_HJ = "子丑寅卯辰巳午未申酉戌亥"
ANIMALS = "쥐 소 호랑이 토끼 용 뱀 말 양 원숭이 닭 개 돼지".split()
ELEMENTS = ["목", "화", "토", "금", "수"]
ELEMENT_KO = {"목": "나무", "화": "불", "토": "흙", "금": "쇠", "수": "물"}
STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"]
BRANCH_EL = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"]
# 지지 음양: 자(양) 축(음) 인(양) ... 체(體) 기준이 아닌 용(用) 기준은 학파마다 달라 십신은 본기(지장간 정기)로 계산
BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]  # 자=계 축=기 인=갑 묘=을 진=무 사=병 오=정 미=기 신=경 유=신 술=무 해=임

# 12절: 월 지지 인(2)부터. 황경
JIE = [(315, "입춘"), (345, "경칩"), (15, "청명"), (45, "입하"), (75, "망종"), (105, "소서"),
       (135, "입추"), (165, "백로"), (195, "한로"), (225, "입동"), (255, "대설"), (285, "소한")]

SEOUL_LON_MIN = -32  # 서울 경도 보정(분)


def el_of_stem(i: int) -> str:
    return STEM_EL[i]


def el_of_branch(i: int) -> str:
    return BRANCH_EL[i]


def ganzhi_name(stem: int, branch: int, hanja=False) -> str:
    return (STEMS_HJ[stem] + BRANCHES_HJ[branch]) if hanja else (STEMS[stem] + BRANCHES[branch])


# ---------------- 시간대 (한국) ----------------
# (시작, 끝, UTC 오프셋 분) 끝은 미포함. 서머타임 구간은 근사(시행 공고 기준 날짜, 0시 시작/종료).
_DST = [
    ((1948, 6, 1, 0), (1948, 9, 13, 0)),
    ((1949, 4, 3, 0), (1949, 9, 11, 0)),
    ((1950, 4, 1, 0), (1950, 9, 10, 0)),
    ((1951, 5, 6, 0), (1951, 9, 9, 0)),
    ((1955, 5, 5, 0), (1955, 9, 9, 0)),
    ((1956, 5, 20, 0), (1956, 9, 30, 0)),
    ((1957, 5, 5, 0), (1957, 9, 22, 0)),
    ((1958, 5, 4, 0), (1958, 9, 21, 0)),
    ((1959, 5, 3, 0), (1959, 9, 20, 0)),
    ((1960, 5, 1, 0), (1960, 9, 18, 0)),
    ((1987, 5, 10, 2), (1987, 10, 11, 3)),
    ((1988, 5, 8, 2), (1988, 10, 9, 3)),
]


def korea_utc_offset_min(local: dt.datetime) -> tuple[int, bool]:
    """그 시각의 한국 시계가 UTC보다 몇 분 빠른지, 서머타임 여부."""
    d = local
    if dt.datetime(1908, 4, 1) <= d < dt.datetime(1912, 1, 1):
        base = 510
    elif dt.datetime(1954, 3, 21) <= d < dt.datetime(1961, 8, 10):
        base = 510
    else:
        base = 540
    for s, e in _DST:
        if dt.datetime(*s) <= d < dt.datetime(*e):
            return base + 60, True
    return base, False


# ---------------- 절기 ----------------
def _sun_lon(d: ephem.Date) -> float:
    s = ephem.Sun(d)
    # s.ra/s.dec = 그날 기준 겉보기 위치(광행차·장동 포함). 그대로 황도 좌표로 바꾼다.
    ecl = ephem.Ecliptic(ephem.Equatorial(s.ra, s.dec, epoch=d), epoch=d)
    return math.degrees(float(ecl.lon)) % 360


@lru_cache(maxsize=None)
def jie_times(year: int) -> list[tuple[str, dt.datetime]]:
    """그 해(양력) 1월~12월의 12절 시각(UTC). 소한(1월)부터 대설(12월) 순."""
    out = []
    # 대략 날짜: 소한 1/6, 입춘 2/4, 경칩 3/6, 청명 4/5, 입하 5/6, 망종 6/6, 소서 7/7, 입추 8/8, 백로 9/8, 한로 10/8, 입동 11/7, 대설 12/7
    approx = {285: (1, 6), 315: (2, 4), 345: (3, 6), 15: (4, 5), 45: (5, 6), 75: (6, 6), 105: (7, 7),
              135: (8, 8), 165: (9, 8), 195: (10, 8), 225: (11, 7), 255: (12, 7)}
    names = {lon: n for lon, n in JIE}
    for lon in [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255]:
        m, dd = approx[lon]
        lo = ephem.Date(dt.datetime(year, m, dd) - dt.timedelta(days=4))
        hi = ephem.Date(dt.datetime(year, m, dd) + dt.timedelta(days=4))

        def f(x):
            v = (_sun_lon(ephem.Date(x)) - lon + 180) % 360 - 180
            return v

        a, b = float(lo), float(hi)
        fa = f(a)
        for _ in range(60):
            mid = (a + b) / 2
            fm = f(mid)
            if (fa < 0) == (fm < 0):
                a, fa = mid, fm
            else:
                b = mid
        t = ephem.Date((a + b) / 2).datetime()
        out.append((names[lon], t.replace(microsecond=0)))
    return out


def jie_kst(year: int):
    """확인용: 12절 시각을 한국 시각(KST, UTC+9 고정)으로."""
    return [(n, (t + dt.timedelta(hours=9, seconds=30)).replace(second=0)) for n, t in jie_times(year)]


# ---------------- 일주 ----------------
def jdn(y: int, m: int, d: int) -> int:
    a = (14 - m) // 12
    yy = y + 4800 - a
    mm = m + 12 * a - 3
    return d + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - yy // 100 + yy // 400 - 32045


def day_index(y: int, m: int, d: int) -> int:
    """60갑자 번호(0=갑자)."""
    return (jdn(y, m, d) + 49) % 60


# ---------------- 음력 ----------------
def lunar_to_solar(y: int, m: int, d: int, leap: bool = False) -> dt.date:
    c = KoreanLunarCalendar()
    ok = c.setLunarDate(y, m, d, leap)
    if not ok:
        raise ValueError(f"없는 음력 날짜: {y}-{m}-{d} 윤달={leap}")
    return dt.date(c.solarYear, c.solarMonth, c.solarDay)


def solar_to_lunar(d: dt.date) -> tuple[int, int, int, bool]:
    c = KoreanLunarCalendar()
    c.setSolarDate(d.year, d.month, d.day)
    return c.lunarYear, c.lunarMonth, c.lunarDay, bool(c.isIntercalation)


# ---------------- 십신 ----------------
TEN_GODS = {  # (관계, 음양같음) -> 이름
    ("same", True): "비견", ("same", False): "겁재",
    ("igen", True): "식신", ("igen", False): "상관",
    ("ictl", True): "편재", ("ictl", False): "정재",
    ("ctlme", True): "편관", ("ctlme", False): "정관",
    ("genme", True): "편인", ("genme", False): "정인",
}


def element_relation(me: str, other: str) -> str:
    i, j = ELEMENTS.index(me), ELEMENTS.index(other)
    if i == j:
        return "same"
    if (i + 1) % 5 == j:
        return "igen"      # 내가 낳는 것 (목→화)
    if (i + 2) % 5 == j:
        return "ictl"      # 내가 이기는 것 (목→토)
    if (j + 2) % 5 == i:
        return "ctlme"     # 나를 이기는 것 (금→목)
    return "genme"         # 나를 낳는 것 (수→목)


def ten_god(day_stem: int, stem: int) -> str:
    rel = element_relation(STEM_EL[day_stem], STEM_EL[stem])
    return TEN_GODS[(rel, day_stem % 2 == stem % 2)]


# ---------------- 메인 ----------------
@dataclass
class Pillar:
    stem: int
    branch: int

    @property
    def name(self):
        return ganzhi_name(self.stem, self.branch)

    @property
    def hanja(self):
        return ganzhi_name(self.stem, self.branch, True)


@dataclass
class Saju:
    solar_date: dt.date
    time: dt.time | None
    year: Pillar
    month: Pillar
    day: Pillar
    hour: Pillar | None
    elements: dict = field(default_factory=dict)
    ten_gods: dict = field(default_factory=dict)
    notes: list = field(default_factory=list)
    lunar: tuple | None = None

    @property
    def day_stem(self):
        return self.day.stem

    def pillars(self):
        return [("시주", self.hour), ("일주", self.day), ("월주", self.month), ("연주", self.year)]


def calc(y: int, m: int, d: int, hh: int | None = None, mi: int = 0, *, lunar=False, leap=False,
         zi_mode="midnight", no_lon=False) -> Saju:
    notes = []
    if lunar:
        sd = lunar_to_solar(y, m, d, leap)
        notes.append(f"음력 {y}년 {'윤' if leap else ''}{m}월 {d}일 → 양력 {sd.isoformat()}")
    else:
        sd = dt.date(y, m, d)
    known = hh is not None
    local = dt.datetime(sd.year, sd.month, sd.day, hh if known else 12, mi if known else 0)
    off, dst = korea_utc_offset_min(local)
    if dst and known:
        notes.append("서머타임 기간이라 1시간을 빼서 계산")
    utc = local - dt.timedelta(minutes=off)

    # 연주: 입춘 기준
    iy = sd.year
    ipchun = [t for n, t in jie_times(iy) if n == "입춘"][0]
    if utc < ipchun:
        iy -= 1
    ys = (iy - 4) % 10
    yb = (iy - 4) % 12
    year = Pillar(ys, yb)

    # 월주: 마지막으로 지난 절
    terms = []
    for yy in (sd.year - 1, sd.year):
        terms += jie_times(yy)
    terms.sort(key=lambda x: x[1])
    last = [n for n, t in terms if t <= utc][-1]
    names = [n for _, n in JIE]
    mi_idx = names.index(last)  # 0=인월
    mb = (mi_idx + 2) % 12
    ms = (ys * 2 + 2 + mi_idx) % 10
    month = Pillar(ms, mb)

    # 시각 보정 (진태양시 근사: 경도만)
    std_off = off - (60 if dst else 0)
    # 시계 시각 → 표준시 → 서울 평균태양시: UTC + 127도*4분 = UTC + 508분
    if known and not no_lon:
        solar_local = utc + dt.timedelta(minutes=540 + SEOUL_LON_MIN)
    else:
        solar_local = utc + dt.timedelta(minutes=std_off)
    if not known:
        solar_local = dt.datetime(sd.year, sd.month, sd.day, 12)

    dd = solar_local.date()
    hour = None
    if known:
        h = solar_local.hour + solar_local.minute / 60
        if zi_mode == "zi23" and h >= 23:
            dd = dd + dt.timedelta(days=1)
        di = day_index(dd.year, dd.month, dd.day)
        hb = int(((h + 1) // 2) % 12)
        stem_day = di % 10
        if zi_mode == "midnight" and h >= 23:
            stem_day = (stem_day + 1) % 10  # 야자시: 시간 천간은 다음 날 기준
            notes.append("밤 11시 이후(야자시) 출생: 일주는 그날, 시주 천간은 다음 날 기준")
        hs = (stem_day * 2 + hb) % 10
        hour = Pillar(hs, hb)
        if solar_local.date() != sd:
            notes.append(f"시각 보정 후 날짜가 {solar_local.date().isoformat()}로 바뀜")
    else:
        di = day_index(sd.year, sd.month, sd.day)
    day = Pillar(di % 10, di % 12)

    s = Saju(sd, dt.time(hh, mi) if known else None, year, month, day, hour, notes=notes)
    s.lunar = solar_to_lunar(sd)
    cnt = {e: 0 for e in ELEMENTS}
    for _, p in s.pillars():
        if p is None:
            continue
        cnt[STEM_EL[p.stem]] += 1
        cnt[BRANCH_EL[p.branch]] += 1
    s.elements = cnt
    tg = {}
    for label, p in s.pillars():
        if p is None:
            continue
        tg[label] = (
            "일간(나)" if label == "일주" else ten_god(day.stem, p.stem),
            ten_god(day.stem, BRANCH_MAIN_STEM[p.branch]),
        )
    s.ten_gods = tg
    return s


def fmt(s: Saju) -> str:
    parts = [f"{lab}:{p.name}({p.hanja})" for lab, p in reversed(s.pillars()) if p]
    return " ".join(parts) + "  오행 " + " ".join(f"{e}{n}" for e, n in s.elements.items())


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="만세력 계산")
    ap.add_argument("date", help="YYYY-MM-DD")
    ap.add_argument("time", nargs="?", help="HH:MM (모르면 생략)")
    ap.add_argument("--lunar", action="store_true")
    ap.add_argument("--leap", action="store_true")
    ap.add_argument("--zi23", action="store_true")
    ap.add_argument("--no-lon", action="store_true")
    ap.add_argument("--terms", type=int, help="그 해 12절 시각(KST) 출력")
    a = ap.parse_args()
    if a.terms:
        for n, t in jie_kst(a.terms):
            print(n, t)
    y, m, d = map(int, a.date.split("-"))
    hh = mi = None
    if a.time:
        hh, mi = map(int, a.time.split(":"))
    s = calc(y, m, d, hh, mi or 0, lunar=a.lunar, leap=a.leap, zi_mode="zi23" if a.zi23 else "midnight",
             no_lon=a.no_lon)
    print(fmt(s))
    for n in s.notes:
        print(" -", n)
