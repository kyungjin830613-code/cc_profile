"""2027 Korean calendar data: public holidays, substitute holidays, lunar dates, 24 solar terms.

Holidays: 「관공서의 공휴일에 관한 규정」 (incl. 2026 amendment adding 노동절·제헌절),
cross-checked against KASI 2027 월력요항 data (see ../data_check.md).
Lunar dates: korean-lunar-calendar (KASI-based tables), new moons cross-checked with ephem.
Solar terms: KASI 2027 data (dates also verified with ephem sun longitude).
"""
import datetime as dt
from korean_lunar_calendar import KoreanLunarCalendar

YEAR = 2027
D = dt.date

# (date, Korean, English, kind)  kind: holiday | substitute
HOLIDAYS = [
    (D(2027, 1, 1), "신정", "New Year's Day", "holiday"),
    (D(2027, 2, 6), "설날 연휴", "Seollal Holiday", "holiday"),
    (D(2027, 2, 7), "설날", "Seollal (Lunar New Year)", "holiday"),
    (D(2027, 2, 8), "설날 연휴", "Seollal Holiday", "holiday"),
    (D(2027, 2, 9), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 3, 1), "삼일절", "Independence Movement Day", "holiday"),
    (D(2027, 5, 1), "노동절", "Labor Day", "holiday"),
    (D(2027, 5, 3), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 5, 5), "어린이날", "Children's Day", "holiday"),
    (D(2027, 5, 13), "부처님오신날", "Buddha's Birthday", "holiday"),
    (D(2027, 6, 6), "현충일", "Memorial Day", "holiday"),
    (D(2027, 7, 17), "제헌절", "Constitution Day", "holiday"),
    (D(2027, 7, 19), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 8, 15), "광복절", "Liberation Day", "holiday"),
    (D(2027, 8, 16), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 9, 14), "추석 연휴", "Chuseok Holiday", "holiday"),
    (D(2027, 9, 15), "추석", "Chuseok (Harvest Festival)", "holiday"),
    (D(2027, 9, 16), "추석 연휴", "Chuseok Holiday", "holiday"),
    (D(2027, 10, 3), "개천절", "National Foundation Day", "holiday"),
    (D(2027, 10, 4), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 10, 9), "한글날", "Hangeul Day", "holiday"),
    (D(2027, 10, 11), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2027, 12, 25), "성탄절", "Christmas Day", "holiday"),
    (D(2027, 12, 27), "대체공휴일", "Substitute Holiday", "substitute"),
    (D(2028, 1, 1), "신정", "New Year's Day", "holiday"),
]

# KASI 2027 (KST)
SOLAR_TERMS = [
    (D(2027, 1, 5), "소한", "Minor Cold", "23:10"),
    (D(2027, 1, 20), "대한", "Major Cold", "16:30"),
    (D(2027, 2, 4), "입춘", "Start of Spring", "10:46"),
    (D(2027, 2, 19), "우수", "Rain Water", "06:33"),
    (D(2027, 3, 6), "경칩", "Insects Awaken", "04:40"),
    (D(2027, 3, 21), "춘분", "Spring Equinox", "05:25"),
    (D(2027, 4, 5), "청명", "Clear & Bright", "09:17"),
    (D(2027, 4, 20), "곡우", "Grain Rain", "16:18"),
    (D(2027, 5, 6), "입하", "Start of Summer", "02:25"),
    (D(2027, 5, 21), "소만", "Grain Buds", "15:18"),
    (D(2027, 6, 6), "망종", "Grain in Ear", "06:26"),
    (D(2027, 6, 21), "하지", "Summer Solstice", "23:11"),
    (D(2027, 7, 7), "소서", "Minor Heat", "16:37"),
    (D(2027, 7, 23), "대서", "Major Heat", "10:05"),
    (D(2027, 8, 8), "입추", "Start of Autumn", "02:27"),
    (D(2027, 8, 23), "처서", "End of Heat", "17:14"),
    (D(2027, 9, 8), "백로", "White Dew", "05:28"),
    (D(2027, 9, 23), "추분", "Autumn Equinox", "15:02"),
    (D(2027, 10, 8), "한로", "Cold Dew", "21:17"),
    (D(2027, 10, 24), "상강", "Frost Descent", "00:33"),
    (D(2027, 11, 8), "입동", "Start of Winter", "00:39"),
    (D(2027, 11, 22), "소설", "Minor Snow", "22:16"),
    (D(2027, 12, 7), "대설", "Major Snow", "17:38"),
    (D(2027, 12, 22), "동지", "Winter Solstice", "11:42"),
]


def lunar(d):
    c = KoreanLunarCalendar()
    c.setSolarDate(d.year, d.month, d.day)
    return c.lunarYear, c.lunarMonth, c.lunarDay, c.isIntercalation


def solar_from_lunar(y, m, d, leap=False):
    c = KoreanLunarCalendar()
    c.setLunarDate(y, m, d, leap)
    return D(*map(int, c.SolarIsoFormat().split("-")))


# Non-holiday observances (grey)
OBSERVANCES = [
    (solar_from_lunar(2027, 1, 15), "정월대보름", "Daeboreum"),
    (D(2027, 2, 14), "밸런타인데이", "Valentine's Day"),
    (D(2027, 5, 8), "어버이날", "Parents' Day"),
    (D(2027, 5, 15), "스승의 날", "Teachers' Day"),
    (solar_from_lunar(2027, 5, 5), "단오", "Dano"),
    (solar_from_lunar(2027, 7, 7), "칠석", "Chilseok"),
]

HOLIDAY_MAP = {}
for d, ko, en, kind in HOLIDAYS:
    HOLIDAY_MAP.setdefault(d, []).append((ko, en, kind))
TERM_MAP = {d: (ko, en, t) for d, ko, en, t in SOLAR_TERMS}
OBS_MAP = {d: (ko, en) for d, ko, en in OBSERVANCES}

MONTH_EN = ["January", "February", "March", "April", "May", "June", "July",
            "August", "September", "October", "November", "December"]
MONTH_EN3 = [m[:3].upper() for m in MONTH_EN]
WD_KO_SUN = ["일", "월", "화", "수", "목", "금", "토"]
WD_EN_SUN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]


def is_red(d):
    """Sunday or public holiday."""
    return d.weekday() == 6 or d in HOLIDAY_MAP


def lunar_label(d):
    y, m, dd, leap = lunar(d)
    return ("윤" if leap else "") + f"{m}.{dd}", dd == 1


if __name__ == "__main__":
    for d, ko, en, kind in HOLIDAYS:
        print(d, "월화수목금토일"[d.weekday()], ko, en, kind, "lunar", lunar_label(d)[0])
    for d, ko, en in OBSERVANCES:
        print(d, ko, en)
