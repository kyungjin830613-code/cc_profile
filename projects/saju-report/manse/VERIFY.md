# 만세력 계산기 검증표 (자동 생성: `python3 verify.py`)

> 생성: 2026-12-23 · 계산기 `manse.py` · 외부 유료 API 없음 · 테스트 날짜는 가상(실존 인물 생일 아님)

## 결론

- **자료 A (MiniWebtool, 절기 '시각' 기준): 25건 중 24건 네 기둥 모두 일치.** 다른 1건은 밤 11시 출생의 일주(학파 차이, 3장)이며 시주는 같다.
- **자료 B (DateDB, 한국천문연구원 자료 기반): 25건 중 18건 일치.** 다른 7건 중 6건은 절기 드는 날 절입 시각 '전' 출생 — DateDB는 절입 날짜 단위로 월주(입춘이면 연주도)를 바꾸고, 우리와 자료 A·일본 국립천문대 시각은 절입 '시각' 기준(표준 방식). 나머지는 밤 11시 처리 차이.
- **절기 시각 96개 중 96개가 ±1분 안** (자료 C 일본 국립천문대, 8개 연도 × 12절)
- **음력 변환 25건 중 25건 일치** (양력→음력, 음력→양력 왕복, DateDB 음력과 대조)
- **일주 전수 검사** 1900-02-01~2049-12-31 54,756일 중 불일치 **0일** (천문연구원 음양력 자료 기반 korean_lunar_calendar 일진)

**판정: 계산 오류 0건 → 판매 가능.** 단, 기준이 갈리는 두 경우(절입 당일 출생, 밤 11시~새벽 1시 출생)는 리포트에 '계산 기준'을 적고 SOP 검수 단계에서 표시한다. 계산기를 고치면 이 표를 다시 만들고, **자료 A 기준 불일치(밤 11시 제외)나 절기 ±1분 밖이 하나라도 나오면 고칠 때까지 판매 금지.**

## 계산 기준 (리포트에도 적음)

- 연주는 입춘 시각, 월주는 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 시각 기준. 음력 1일 기준이 아님.
- 한국 표준시 변경(1954-03-21~1961-08-09 UTC+8:30)과 서머타임(1948~51, 1955~60, 1987~88) 반영.
- 시주: **리포트 기본은 서울 경도 보정 −32분**. 자료 A·B는 보정 없이 시계 시각을 쓰므로 대조는 '보정 없음' 옵션으로 했다. 맨 오른쪽 열이 리포트 기본(보정 적용) 시주.
- 밤 11시~자정(보정 뒤 시각): 일주는 그날, 시주 천간은 다음 날 기준(야자시). `--zi23` 옵션이면 23시에 날이 바뀜(자료 A 방식).

## 1. 날짜 대조 (자료 A·B)

| 양력·시각(가상) | 보는 점 | 자료 A MiniWebtool | 자료 B DateDB | 우리(보정 없음) | A | B | B와 다른 이유 | 음력(B) | 리포트 기본 시주 |
|---|---|---|---|---|---|---|---|---|---|
| 2024-02-04 16:00 | 입춘(17:27) 직전 → 아직 계묘년 | [계묘 을축 무술 경신](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2024&birth_month=2&birth_day=4&birth_hour=16&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [갑진 병인 무술 경신](https://datedb.net/tool/manse/20240204/16/x/) | 계묘 을축 무술 경신 | ✅ | ⚠️ | 그날 입춘 17:27. 출생 16시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 2023-12-25 ✅ | 경신 |
| 2024-02-04 18:00 | 입춘 직후 → 갑진년 병인월 | [갑진 병인 무술 신유](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2024&birth_month=2&birth_day=4&birth_hour=18&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [갑진 병인 무술 신유](https://datedb.net/tool/manse/20240204/18/x/) | 갑진 병인 무술 신유 | ✅ | ✅ |  | 2023-12-25 ✅ | 신유 |
| 2024-03-05 10:00 | 경칩(11:23) 직전 | [갑진 병인 무진 정사](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2024&birth_month=3&birth_day=5&birth_hour=10&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [갑진 정묘 무진 정사](https://datedb.net/tool/manse/20240305/10/x/) | 갑진 병인 무진 정사 | ✅ | ⚠️ | 그날 경칩 11:23. 출생 10시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 2024-1-25 ✅ | 정사 |
| 2024-03-05 12:00 | 경칩 직후 → 정묘월 | [갑진 정묘 무진 무오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2024&birth_month=3&birth_day=5&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [갑진 정묘 무진 무오](https://datedb.net/tool/manse/20240305/12/x/) | 갑진 정묘 무진 무오 | ✅ | ✅ |  | 2024-1-25 ✅ | 무오 |
| 2027-02-04 12:00 | 2027 정미년 입춘 당일 낮 | [정미 임인 갑인 경오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2027&birth_month=2&birth_day=4&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [정미 임인 갑인 경오](https://datedb.net/tool/manse/20270204/12/x/) | 정미 임인 갑인 경오 | ✅ | ✅ |  | 2026-12-28 ✅ | 경오 |
| 2027-07-07 09:00 | 2027 소서 당일 | [정미 병오 정해 을사](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2027&birth_month=7&birth_day=7&birth_hour=9&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [정미 정미 정해 을사](https://datedb.net/tool/manse/20270707/9/x/) | 정미 병오 정해 을사 | ✅ | ⚠️ | 그날 소서 16:37. 출생 9시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 2027-6-4 ✅ | 갑진 |
| 2026-12-31 15:00 | 병오년 말 | [병오 경자 기묘 임신](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2026&birth_month=12&birth_day=31&birth_hour=15&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [병오 경자 기묘 임신](https://datedb.net/tool/manse/20261231/15/x/) | 병오 경자 기묘 임신 | ✅ | ✅ |  | 2026-11-23 ✅ | 신미 |
| 1984-02-04 12:00 | 갑자년 입춘 당일(입춘 밤 시각 전) | [계해 을축 무진 무오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1984&birth_month=2&birth_day=4&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [계해 을축 무진 무오](https://datedb.net/tool/manse/19840204/12/x/) | 계해 을축 무진 무오 | ✅ | ✅ |  | 1984-1-3 ✅ | 무오 |
| 1984-02-05 12:00 | 갑자년 첫날 | [갑자 병인 기사 경오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1984&birth_month=2&birth_day=5&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [갑자 병인 기사 경오](https://datedb.net/tool/manse/19840205/12/x/) | 갑자 병인 기사 경오 | ✅ | ✅ |  | 1984-1-4 ✅ | 경오 |
| 1990-06-05 14:00 | DateDB 예시 날짜 | [경오 신사 신축 을미](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1990&birth_month=6&birth_day=5&birth_hour=14&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [경오 신사 신축 을미](https://datedb.net/tool/manse/19900605/14/x/) | 경오 신사 신축 을미 | ✅ | ✅ |  | 1990-5-13 ✅ | 을미 |
| 1988-04-12 07:00 | MiniWebtool 예시 날짜 | [무진 병진 정유 갑진](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1988&birth_month=4&birth_day=12&birth_hour=7&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [무진 병진 정유 갑진](https://datedb.net/tool/manse/19880412/7/x/) | 무진 병진 정유 갑진 | ✅ | ✅ |  | 1988-2-26 ✅ | 계묘 |
| 2000-01-01 00:00 | 자정 자시 | [기묘 병자 무오 임자](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2000&birth_month=1&birth_day=1&birth_hour=0&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [기묘 병자 무오 임자](https://datedb.net/tool/manse/20000101/0/x/) | 기묘 병자 무오 임자 | ✅ | ✅ |  | 1999-11-25 ✅ | 임자 |
| 1999-12-31 23:00 | 밤 11시(야자시) 처리 | [기묘 병자 무오 임자](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1999&birth_month=12&birth_day=31&birth_hour=23&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [기묘 병자 정사 경자](https://datedb.net/tool/manse/19991231/23/x/) | 기묘 병자 정사 임자 | ⚠️ | ⚠️ | 밤 11시 처리 학파 차이(아래 3장) | 1999-11-24 ✅ | 신해 |
| 1997-01-05 12:00 | 소한 무렵 | [병자 경자 정미 병오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1997&birth_month=1&birth_day=5&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [병자 신축 정미 병오](https://datedb.net/tool/manse/19970105/12/x/) | 병자 경자 정미 병오 | ✅ | ⚠️ | 그날 소한 16:24. 출생 12시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 1996-11-26 ✅ | 병오 |
| 1970-01-01 08:00 | 1970년 첫날 | [기유 병자 신사 임진](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1970&birth_month=1&birth_day=1&birth_hour=8&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [기유 병자 신사 임진](https://datedb.net/tool/manse/19700101/8/x/) | 기유 병자 신사 임진 | ✅ | ✅ |  | 1969-11-24 ✅ | 임진 |
| 1966-10-08 20:00 | 한로 무렵 | [병오 정유 경자 병술](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1966&birth_month=10&birth_day=8&birth_hour=20&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [병오 정유 경자 병술](https://datedb.net/tool/manse/19661008/20/x/) | 병오 정유 경자 병술 | ✅ | ✅ |  | 1966-8-24 ✅ | 병술 |
| 1975-11-08 06:00 | 입동 무렵 | [을묘 병술 무오 을묘](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1975&birth_month=11&birth_day=8&birth_hour=6&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [을묘 정해 무오 을묘](https://datedb.net/tool/manse/19751108/6/x/) | 을묘 병술 무오 을묘 | ✅ | ⚠️ | 그날 입동 10:03. 출생 6시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 1975-10-6 ✅ | 을묘 |
| 1958-03-15 10:00 | UTC+8:30 시기 | [무술 을묘 신묘 계사](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1958&birth_month=3&birth_day=15&birth_hour=10&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [무술 을묘 신묘 계사](https://datedb.net/tool/manse/19580315/10/x/) | 무술 을묘 신묘 계사 | ✅ | ✅ |  | 1958-1-25 ✅ | 계사 |
| 1955-07-01 12:00 | UTC+8:30 + 서머타임 | [을미 임오 계해 무오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1955&birth_month=7&birth_day=1&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [을미 임오 계해 무오](https://datedb.net/tool/manse/19550701/12/x/) | 을미 임오 계해 무오 | ✅ | ✅ |  | 1955-5-12 ✅ | 정사 |
| 1987-08-15 10:00 | 서머타임(1987) | [정묘 무신 병신 계사](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1987&birth_month=8&birth_day=15&birth_hour=10&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [정묘 무신 병신 계사](https://datedb.net/tool/manse/19870815/10/x/) | 정묘 무신 병신 계사 | ✅ | ✅ |  | 1987-윤6-21 ✅ | 임진 |
| 1962-09-30 15:00 | 1962년 | [임인 기유 신미 병신](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1962&birth_month=9&birth_day=30&birth_hour=15&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [임인 기유 신미 병신](https://datedb.net/tool/manse/19620930/15/x/) | 임인 기유 신미 병신 | ✅ | ✅ |  | 1962-9-2 ✅ | 을미 |
| 2008-08-08 20:00 | 2008년 | [무자 경신 경진 병술](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2008&birth_month=8&birth_day=8&birth_hour=20&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [무자 경신 경진 병술](https://datedb.net/tool/manse/20080808/20/x/) | 무자 경신 경진 병술 | ✅ | ✅ |  | 2008-7-8 ✅ | 병술 |
| 2016-02-29 09:00 | 윤년 2월 29일 | [병신 경인 신사 계사](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2016&birth_month=2&birth_day=29&birth_hour=9&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [병신 경인 신사 계사](https://datedb.net/tool/manse/20160229/9/x/) | 병신 경인 신사 계사 | ✅ | ✅ |  | 2016-1-22 ✅ | 임진 |
| 2010-12-07 13:00 | 대설 무렵 | [경인 정해 신묘 을미](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=2010&birth_month=12&birth_day=7&birth_hour=13&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [경인 무자 신묘 을미](https://datedb.net/tool/manse/20101207/13/x/) | 경인 정해 신묘 을미 | ✅ | ⚠️ | 그날 대설 14:38. 출생 13시는 절입 전 → DateDB는 절입 '날짜' 단위로 바꿈 | 2010-11-2 ✅ | 갑오 |
| 1945-08-15 12:00 | 1945년 | [을유 갑신 병진 갑오](https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/?birth_year=1945&birth_month=8&birth_day=15&birth_hour=12&birth_minute=0&gender=male&tz_zone=Asia%2FSeoul&longitude=) | [을유 갑신 병진 갑오](https://datedb.net/tool/manse/19450815/12/x/) | 을유 갑신 병진 갑오 | ✅ | ✅ |  | 1945-7-8 ✅ | 갑오 |

## 2. 절기 시각 대조 (자료 C: 일본 국립천문대 력계산실, UT+9 = 한국 표준시)

| 연도 | 절기 | 국립천문대 | 우리 계산 | 차이(분) | 결과 |
|---|---|---|---|---|---|
| 1950 | 소한 | 01-06 06:39 | 01-06 06:39 | 0 | ✅ |
| 1950 | 입춘 | 02-04 18:21 | 02-04 18:21 | 0 | ✅ |
| 1950 | 경칩 | 03-06 12:35 | 03-06 12:35 | 0 | ✅ |
| 1950 | 청명 | 04-05 17:44 | 04-05 17:44 | 0 | ✅ |
| 1950 | 입하 | 05-06 11:25 | 05-06 11:25 | 0 | ✅ |
| 1950 | 망종 | 06-06 15:51 | 06-06 15:51 | 0 | ✅ |
| 1950 | 소서 | 07-08 02:13 | 07-08 02:13 | 0 | ✅ |
| 1950 | 입추 | 08-08 11:55 | 08-08 11:55 | 0 | ✅ |
| 1950 | 백로 | 09-08 14:34 | 09-08 14:34 | 0 | ✅ |
| 1950 | 한로 | 10-09 05:52 | 10-09 05:52 | 0 | ✅ |
| 1950 | 입동 | 11-08 08:44 | 11-08 08:44 | 0 | ✅ |
| 1950 | 대설 | 12-08 01:22 | 12-08 01:22 | 0 | ✅ |
| 1955 | 소한 | 01-06 11:36 | 01-06 11:36 | 0 | ✅ |
| 1955 | 입춘 | 02-04 23:18 | 02-04 23:18 | 0 | ✅ |
| 1955 | 경칩 | 03-06 17:31 | 03-06 17:31 | 0 | ✅ |
| 1955 | 청명 | 04-05 22:39 | 04-05 22:39 | 0 | ✅ |
| 1955 | 입하 | 05-06 16:18 | 05-06 16:18 | 0 | ✅ |
| 1955 | 망종 | 06-06 20:43 | 06-06 20:44 | 1 | ✅ |
| 1955 | 소서 | 07-08 07:06 | 07-08 07:06 | 0 | ✅ |
| 1955 | 입추 | 08-08 16:50 | 08-08 16:50 | 0 | ✅ |
| 1955 | 백로 | 09-08 19:32 | 09-08 19:32 | 0 | ✅ |
| 1955 | 한로 | 10-09 10:52 | 10-09 10:52 | 0 | ✅ |
| 1955 | 입동 | 11-08 13:45 | 11-08 13:45 | 0 | ✅ |
| 1955 | 대설 | 12-08 06:23 | 12-08 06:23 | 0 | ✅ |
| 1970 | 소한 | 01-06 03:02 | 01-06 03:02 | 0 | ✅ |
| 1970 | 입춘 | 02-04 14:46 | 02-04 14:46 | 0 | ✅ |
| 1970 | 경칩 | 03-06 08:58 | 03-06 08:58 | 0 | ✅ |
| 1970 | 청명 | 04-05 14:02 | 04-05 14:02 | 0 | ✅ |
| 1970 | 입하 | 05-06 07:34 | 05-06 07:34 | 0 | ✅ |
| 1970 | 망종 | 06-06 11:52 | 06-06 11:52 | 0 | ✅ |
| 1970 | 소서 | 07-07 22:11 | 07-07 22:11 | 0 | ✅ |
| 1970 | 입추 | 08-08 07:54 | 08-08 07:54 | 0 | ✅ |
| 1970 | 백로 | 09-08 10:38 | 09-08 10:38 | 0 | ✅ |
| 1970 | 한로 | 10-09 02:02 | 10-09 02:02 | 0 | ✅ |
| 1970 | 입동 | 11-08 04:58 | 11-08 04:58 | 0 | ✅ |
| 1970 | 대설 | 12-07 21:37 | 12-07 21:37 | 0 | ✅ |
| 1987 | 소한 | 01-06 06:13 | 01-06 06:13 | 0 | ✅ |
| 1987 | 입춘 | 02-04 17:52 | 02-04 17:52 | 0 | ✅ |
| 1987 | 경칩 | 03-06 11:54 | 03-06 11:54 | 0 | ✅ |
| 1987 | 청명 | 04-05 16:44 | 04-05 16:44 | 0 | ✅ |
| 1987 | 입하 | 05-06 10:06 | 05-06 10:06 | 0 | ✅ |
| 1987 | 망종 | 06-06 14:19 | 06-06 14:19 | 0 | ✅ |
| 1987 | 소서 | 07-08 00:39 | 07-08 00:39 | 0 | ✅ |
| 1987 | 입추 | 08-08 10:29 | 08-08 10:29 | 0 | ✅ |
| 1987 | 백로 | 09-08 13:24 | 09-08 13:24 | 0 | ✅ |
| 1987 | 한로 | 10-09 05:00 | 10-09 05:00 | 0 | ✅ |
| 1987 | 입동 | 11-08 08:06 | 11-08 08:06 | 0 | ✅ |
| 1987 | 대설 | 12-08 00:52 | 12-08 00:52 | 0 | ✅ |
| 2000 | 소한 | 01-06 10:01 | 01-06 10:01 | 0 | ✅ |
| 2000 | 입춘 | 02-04 21:40 | 02-04 21:40 | 0 | ✅ |
| 2000 | 경칩 | 03-05 15:43 | 03-05 15:43 | 0 | ✅ |
| 2000 | 청명 | 04-04 20:32 | 04-04 20:32 | 0 | ✅ |
| 2000 | 입하 | 05-05 13:50 | 05-05 13:50 | 0 | ✅ |
| 2000 | 망종 | 06-05 17:59 | 06-05 17:59 | 0 | ✅ |
| 2000 | 소서 | 07-07 04:14 | 07-07 04:14 | 0 | ✅ |
| 2000 | 입추 | 08-07 14:03 | 08-07 14:03 | 0 | ✅ |
| 2000 | 백로 | 09-07 16:59 | 09-07 16:59 | 0 | ✅ |
| 2000 | 한로 | 10-08 08:38 | 10-08 08:38 | 0 | ✅ |
| 2000 | 입동 | 11-07 11:48 | 11-07 11:48 | 0 | ✅ |
| 2000 | 대설 | 12-07 04:37 | 12-07 04:37 | 0 | ✅ |
| 2024 | 소한 | 01-06 05:49 | 01-06 05:49 | 0 | ✅ |
| 2024 | 입춘 | 02-04 17:27 | 02-04 17:27 | 0 | ✅ |
| 2024 | 경칩 | 03-05 11:23 | 03-05 11:23 | 0 | ✅ |
| 2024 | 청명 | 04-04 16:02 | 04-04 16:02 | 0 | ✅ |
| 2024 | 입하 | 05-05 09:10 | 05-05 09:10 | 0 | ✅ |
| 2024 | 망종 | 06-05 13:10 | 06-05 13:10 | 0 | ✅ |
| 2024 | 소서 | 07-06 23:20 | 07-06 23:20 | 0 | ✅ |
| 2024 | 입추 | 08-07 09:09 | 08-07 09:09 | 0 | ✅ |
| 2024 | 백로 | 09-07 12:11 | 09-07 12:11 | 0 | ✅ |
| 2024 | 한로 | 10-08 04:00 | 10-08 04:00 | 0 | ✅ |
| 2024 | 입동 | 11-07 07:20 | 11-07 07:20 | 0 | ✅ |
| 2024 | 대설 | 12-07 00:17 | 12-07 00:17 | 0 | ✅ |
| 2026 | 소한 | 01-05 17:23 | 01-05 17:23 | 0 | ✅ |
| 2026 | 입춘 | 02-04 05:02 | 02-04 05:02 | 0 | ✅ |
| 2026 | 경칩 | 03-05 22:59 | 03-05 22:59 | 0 | ✅ |
| 2026 | 청명 | 04-05 03:40 | 04-05 03:40 | 0 | ✅ |
| 2026 | 입하 | 05-05 20:49 | 05-05 20:49 | 0 | ✅ |
| 2026 | 망종 | 06-06 00:48 | 06-06 00:48 | 0 | ✅ |
| 2026 | 소서 | 07-07 10:57 | 07-07 10:57 | 0 | ✅ |
| 2026 | 입추 | 08-07 20:43 | 08-07 20:43 | 0 | ✅ |
| 2026 | 백로 | 09-07 23:41 | 09-07 23:41 | 0 | ✅ |
| 2026 | 한로 | 10-08 15:29 | 10-08 15:29 | 0 | ✅ |
| 2026 | 입동 | 11-07 18:52 | 11-07 18:52 | 0 | ✅ |
| 2026 | 대설 | 12-07 11:53 | 12-07 11:52 | -1 | ✅ |
| 2027 | 소한 | 01-05 23:10 | 01-05 23:10 | 0 | ✅ |
| 2027 | 입춘 | 02-04 10:46 | 02-04 10:46 | 0 | ✅ |
| 2027 | 경칩 | 03-06 04:40 | 03-06 04:39 | -1 | ✅ |
| 2027 | 청명 | 04-05 09:17 | 04-05 09:17 | 0 | ✅ |
| 2027 | 입하 | 05-06 02:25 | 05-06 02:25 | 0 | ✅ |
| 2027 | 망종 | 06-06 06:26 | 06-06 06:26 | 0 | ✅ |
| 2027 | 소서 | 07-07 16:37 | 07-07 16:37 | 0 | ✅ |
| 2027 | 입추 | 08-08 02:27 | 08-08 02:27 | 0 | ✅ |
| 2027 | 백로 | 09-08 05:28 | 09-08 05:28 | 0 | ✅ |
| 2027 | 한로 | 10-08 21:17 | 10-08 21:17 | 0 | ✅ |
| 2027 | 입동 | 11-08 00:39 | 11-08 00:38 | -1 | ✅ |
| 2027 | 대설 | 12-07 17:38 | 12-07 17:37 | -1 | ✅ |

## 3. 밤 11시 출생 (학파 차이)

- 1999-12-31 23:00: 자료 A 기묘 병자 무오 임자 (23시에 날 바뀜) / 자료 B 기묘 병자 정사 경자 (그날 일간으로 자시) / 우리 기묘 병자 정사 임자 (야자시: 일주 그날, 시주는 다음 날 자시)
- 세 곳이 모두 다르다. 우리 리포트는 기본으로 경도 보정을 하므로 시계 23:00~23:31 출생은 해시로 들어가고, 23:32~00:31 출생만 이 문제에 걸린다. SOP: 이 시간대 주문은 '야자시 기준으로 계산했다'는 한 줄을 리포트에 넣고, 원하면 다른 기준판을 무료로 다시 보낸다.

## 출처
- 자료 A MiniWebtool 사주팔자 만세력: https://miniwebtool.com/ko/사주팔자-만세력/ (입력값·결과 `data/miniwebtool_1223.tsv`, 받는 스크립트 `data/miniwebtool_fetch.cjs`)
- 자료 B DateDB 만세력: https://datedb.net/tool/manse/ (페이지 하단 데이터 출처: 한국천문연구원)
- 자료 C 일본 국립천문대 력계산실 24절기: https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_sy.cgi
- 2024 입춘 17:27 교차 확인: https://month2k.com/dates/division24/2024

## 남은 한계 (판매 문구·검수에 반영)
- 서머타임 시작·끝 '시각'은 날짜 단위 근사(경계일 출생은 검수 때 사람이 확인).
- 경도 보정은 서울 기준 −32분 고정(부산 등은 몇 분 차이). 시진 경계(홀수 시 ±15분) 출생은 검수 표시.
- 음력 입력은 korean_lunar_calendar 지원 범위(1000~2050년).
