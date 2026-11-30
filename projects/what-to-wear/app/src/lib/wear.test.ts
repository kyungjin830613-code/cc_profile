import { describe, expect, it } from 'vitest';
import { BODY_OFFSET, LEVELS, carryItems, effective, learnedOffset, levelIndex, outfitFor, totalOffset, type Feel } from './outfit';
import { PLACES, REGIONS, placeById } from './places';
import { airUrl, dayRange, defaultSlot, diffFromYesterday, diffText, dustLevel, fetchForecast, forecastUrl, parseAir, parseForecast, rainFrom, slotSummary, type Forecast } from './weather';
import { sampleAir, sampleForecast } from './sample';
import { addDays, bestStreak, emptyData, hasWeekBadge, last7, prettyDay, recordFeel, restore, streak, visit } from './store';
import { ART_KINDS, artSvg, skyKind } from './art';

const TODAY = '2026-11-30';
const fc = (): Forecast => ({ ...parseForecast(sampleForecast(TODAY)), air: parseAir(sampleAir(TODAY)) });
const titleAt = (feel: number) => outfitFor(effective(feel, 0)).title;

describe('옷 추천 규칙(체감온도 경계)', () => {
  it('8단계 경계값이 정확하다', () => {
    const cases: [number, string][] = [
      [35, '민소매·반바지'], [28, '민소매·반바지'],
      [27, '반팔'], [23, '반팔'],
      [22, '얇은 긴팔'], [20, '얇은 긴팔'],
      [19, '니트·가디건'], [17, '니트·가디건'],
      [16, '자켓·트렌치'], [12, '자켓·트렌치'],
      [11, '코트'], [9, '코트'],
      [8, '두꺼운 코트·히트텍'], [5, '두꺼운 코트·히트텍'],
      [4, '패딩·목도리·장갑'], [-10, '패딩·목도리·장갑'],
    ];
    for (const [t, want] of cases) expect(titleAt(t), `${t}도`).toBe(want);
  });
  it('소수점 체감은 반올림해서 단계를 고른다', () => {
    expect(titleAt(27.6)).toBe('민소매·반바지');
    expect(titleAt(27.4)).toBe('반팔');
    expect(titleAt(4.4)).toBe('패딩·목도리·장갑');
    expect(titleAt(4.5)).toBe('두꺼운 코트·히트텍');
  });
  it('모든 단계에 상의·하의·한 줄 요약이 있고, 추울수록 단계 번호가 커진다', () => {
    expect(LEVELS).toHaveLength(8);
    for (const l of LEVELS) {
      expect(l.top.name.length).toBeGreaterThan(0);
      expect(l.bottom.name.length).toBeGreaterThan(0);
      expect(l.line.length).toBeGreaterThan(5);
    }
    let prev = -1;
    for (let t = 40; t >= -20; t--) {
      const i = levelIndex(t);
      expect(i).toBeGreaterThanOrEqual(prev);
      prev = i;
    }
    expect(outfitFor(30).outer).toBeNull();
    expect(outfitFor(0).outer?.kind).toBe('padding');
  });
});

describe('체질 보정과 학습', () => {
  it('추위 잘 탐 -3도, 보통 0, 더위 잘 탐 +3도', () => {
    expect(BODY_OFFSET).toEqual({ cold: -3, normal: 0, hot: 3 });
    // 체감 14도: 보통이면 자켓, 추위 잘 타면(11도) 코트, 더위 잘 타면(17도) 가디건
    expect(outfitFor(effective(14, totalOffset('normal', {}))).title).toBe('자켓·트렌치');
    expect(outfitFor(effective(14, totalOffset('cold', {}))).title).toBe('코트');
    expect(outfitFor(effective(14, totalOffset('hot', {}))).title).toBe('니트·가디건');
  });
  it("'추웠어요'가 쌓이면 더 따뜻하게(-0.5도씩), 최대 2도", () => {
    const log = (fs: Feel[]) => Object.fromEntries(fs.map((f, i) => [addDays(TODAY, i - fs.length), f]));
    expect(learnedOffset({})).toBe(0);
    expect(learnedOffset(log(['cold', 'cold']))).toBe(-1);
    expect(learnedOffset(log(['hot', 'ok', 'hot', 'hot']))).toBe(1.5);
    expect(learnedOffset(log(['cold', 'hot']))).toBe(0);
    expect(learnedOffset(log(Array(9).fill('cold')))).toBe(-2);
    // 최근 10개만 본다: 오래된 '추웠어요' 5개 뒤에 '딱 좋아요' 10개면 0
    expect(learnedOffset(log([...Array(5).fill('cold'), ...Array(10).fill('ok')]))).toBe(0);
    // 학습이 실제 추천을 바꾼다: 체감 12도 자켓 → 추웠어요 6번이면 9도 코트
    expect(outfitFor(effective(12, totalOffset('normal', log(Array(6).fill('cold')))))!.title).toBe('코트');
  });
});

describe('챙길 것 배지', () => {
  const base: { eff: number; rain: number; wind: number; gap: number | null; pm10: number | null; pm25: number | null } = { eff: 15, rain: 0, wind: 2, gap: 6, pm10: 20, pm25: 10 };
  const ids = (o: Partial<typeof base>) => carryItems({ ...base, ...o }).map((c) => c.id);
  it('강수 50% 이상 우산, 30~49% 접이식 우산, 29% 이하 없음', () => {
    expect(ids({ rain: 50 })).toContain('umbrella');
    expect(ids({ rain: 49 })).toContain('foldUmbrella');
    expect(ids({ rain: 30 })).toContain('foldUmbrella');
    expect(ids({ rain: 29 })).toEqual([]);
  });
  it('보정 체감 4도 이하 목도리·장갑, 일교차 10도 이상 겉옷 챙기기', () => {
    expect(ids({ eff: 4 })).toEqual(['scarf', 'gloves']);
    expect(ids({ eff: 5 })).toEqual([]);
    expect(ids({ eff: 9, wind: 8 })).toEqual(['scarf']);
    expect(ids({ gap: 10 })).toEqual(['outer']);
    expect(ids({ gap: 9.9 })).toEqual([]);
    // 이미 두꺼운 겉옷(보정 체감 8도 이하)이면 '겉옷 챙기기'는 겹치므로 생략
    expect(ids({ gap: 12, eff: 8 })).toEqual([]);
  });
  it('미세먼지 나쁨이면 마스크, 데이터가 없으면 마스크 배지 없음', () => {
    expect(ids({ pm10: 81 })).toEqual(['mask']);
    expect(ids({ pm25: 36 })).toEqual(['mask']);
    expect(ids({ pm10: 80, pm25: 35 })).toEqual([]);
    expect(ids({ pm10: null, pm25: null })).toEqual([]);
    expect(dustLevel(null, null)).toBe('unknown');
    expect(dustLevel(90, 10)).toBe('bad');
    expect(dustLevel(40, 10)).toBe('normal');
    expect(dustLevel(20, 10)).toBe('good');
  });
});

describe('날씨 데이터', () => {
  it('요청 주소에 필요한 값이 모두 들어 있다(past_days=1, 서울 시간)', () => {
    const u = new URL(forecastUrl({ lat: 37.5, lon: 127 }));
    expect(u.origin + u.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(u.searchParams.get('hourly')).toBe('temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m');
    expect(u.searchParams.get('daily')).toBe('temperature_2m_max,temperature_2m_min');
    expect(u.searchParams.get('past_days')).toBe('1');
    expect(u.searchParams.get('timezone')).toBe('Asia/Seoul');
    expect(u.searchParams.get('wind_speed_unit')).toBe('ms');
    const a = new URL(airUrl({ lat: 37.5, lon: 127 }));
    expect(a.host).toBe('air-quality-api.open-meteo.com');
    expect(a.searchParams.get('hourly')).toBe('pm10,pm2_5');
  });
  it('샘플 응답을 읽어 시간대 요약·최고최저·어제 비교를 만든다', () => {
    const f = fc();
    expect(f.hours).toHaveLength(72);
    const c = slotSummary(f, TODAY, 'commute')!;
    const n = slotSummary(f, TODAY, 'noon')!;
    expect(n.temp).toBeGreaterThan(c.temp);
    expect(c.pm10).toBe(88);
    expect(slotSummary(f, TODAY, 'evening')!.rain).toBe(60);
    expect(rainFrom(f, TODAY, 7)).toBe(60);
    expect(dayRange(f, TODAY)).toEqual({ date: TODAY, max: 11, min: 1 });
    expect(diffFromYesterday(f, TODAY, addDays(TODAY, -1), 'noon')).toBe(-3);
    expect(diffFromYesterday(f, TODAY, '2026-01-01', 'noon')).toBeNull();
  });
  it('어제 비교 문구', () => {
    expect(diffText(-3)).toBe('어제보다 3도 낮아요');
    expect(diffText(2)).toBe('어제보다 2도 높아요');
    expect(diffText(0)).toBe('어제와 비슷해요');
    expect(diffText(null)).toBe('');
  });
  it('깨진 응답은 오류, 빈 값은 건너뛰고, 미세먼지 실패는 빈 배열', () => {
    expect(() => parseForecast({})).toThrow();
    expect(() => parseForecast({ hourly: { time: [] }, daily: { time: [] } })).toThrow();
    const p = parseForecast({ hourly: { time: ['2026-11-30T07:00', '2026-11-30T08:00'], temperature_2m: [3, null], apparent_temperature: [null, 1] }, daily: { time: ['2026-11-30'], temperature_2m_max: [9], temperature_2m_min: [null] } });
    expect(p.hours).toEqual([{ time: '2026-11-30T07:00', temp: 3, feel: 3, rain: 0, wind: 0 }]);
    expect(p.days).toEqual([]);
    expect(parseAir(null)).toEqual([]);
  });
  it('서버 오류면 fetchForecast가 실패하고, 미세먼지만 실패하면 날씨는 보여 준다', async () => {
    const place = PLACES[0];
    const fail = (async () => new Response('x', { status: 500 })) as typeof fetch;
    await expect(fetchForecast(place, fail)).rejects.toThrow();
    const half = (async (u: string | URL | Request) => (String(u).includes('air-quality') ? Promise.reject(new Error('막힘')) : new Response(JSON.stringify(sampleForecast(TODAY))))) as typeof fetch;
    const r = await fetchForecast(place, half);
    expect(r.hours.length).toBe(72);
    expect(r.air).toEqual([]);
  });
  it('지금 시각에 맞는 기본 시간대 탭', () => {
    expect(defaultSlot(6)).toBe('commute');
    expect(defaultSlot(12)).toBe('noon');
    expect(defaultSlot(19)).toBe('evening');
    expect(defaultSlot(22)).toBe('night');
  });
});

describe('동네 목록', () => {
  it('서울 25구 포함 약 60곳, id 중복 없음, 좌표가 한국 안', () => {
    expect(PLACES.filter((p) => p.region === 'seoul')).toHaveLength(25);
    expect(PLACES.length).toBeGreaterThanOrEqual(55);
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    expect(new Set(PLACES.map((p) => p.name)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(p.lat, p.name).toBeGreaterThan(33);
      expect(p.lat, p.name).toBeLessThan(38.7);
      expect(p.lon, p.name).toBeGreaterThan(124.5);
      expect(p.lon, p.name).toBeLessThan(130);
      expect(REGIONS.some((r) => r.id === p.region)).toBe(true);
    }
    expect(placeById('seoul-mapo')?.name).toBe('서울 마포구');
    expect(placeById('nowhere')).toBeNull();
  });
});

describe('연속 확인 도장과 저장', () => {
  it('하루 한 번만 도장, 연속 일수, 최근 7일, 7일 배지', () => {
    let d = emptyData();
    for (let i = 6; i >= 0; i--) d = visit(visit(d, addDays(TODAY, -i)), addDays(TODAY, -i));
    expect(d.visits).toHaveLength(7);
    expect(streak(d.visits, TODAY)).toBe(7);
    expect(hasWeekBadge(d.visits)).toBe(true);
    expect(last7(d.visits, TODAY).every((w) => w.done)).toBe(true);
    const broken = d.visits.filter((x) => x !== addDays(TODAY, -3));
    expect(streak(broken, TODAY)).toBe(3);
    expect(bestStreak(broken)).toBe(3);
    expect(hasWeekBadge(broken)).toBe(false);
    // 오늘 아직 안 열었으면 어제까지 이어진 날 수
    expect(streak(['2026-11-28', '2026-11-29'], TODAY)).toBe(2);
    // 달 넘김
    expect(streak(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2);
  });
  it('저장값 되살리기: 깨진 값·모르는 동네·이상한 기록은 버린다', () => {
    const d = recordFeel({ ...emptyData(), onboarded: true, place: 'busan', body: 'cold' }, TODAY, 'cold');
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore('{깨짐')).toEqual(emptyData());
    expect(restore(null)).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: true, place: 'mars', body: 'x', visits: ['2026-11-30', 'x', 3, '2026-11-30'], feel: { '2026-11-29': 'hot', bad: 'cold', '2026-11-28': 'meh' } }));
    expect(r.place).toBeNull();
    expect(r.body).toBe('normal');
    expect(r.visits).toEqual(['2026-11-30']);
    expect(r.feel).toEqual({ '2026-11-29': 'hot' });
    expect(prettyDay(TODAY)).toBe('11월 30일 월요일');
  });
});

describe('그림', () => {
  it('그림이 모두 있고 서로 다르며 글자가 없다', () => {
    const svgs = ART_KINDS.map(artSvg);
    expect(new Set(svgs).size).toBe(ART_KINDS.length);
    for (const s of svgs) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text/);
    }
    expect(skyKind({ rain: 60, temp: 5, hour: 12 })).toBe('rain');
    expect(skyKind({ rain: 60, temp: 0, hour: 12 })).toBe('snow');
    expect(skyKind({ rain: 0, temp: 5, hour: 21 })).toBe('moon');
    expect(skyKind({ rain: 0, temp: 5, hour: 12 })).toBe('sun');
  });
});
