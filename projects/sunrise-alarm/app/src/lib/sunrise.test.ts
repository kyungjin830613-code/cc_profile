import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { dayTimes, hhmm, horizonDip, kstMidnight, sunAltitude, KST_OFFSET_MS } from './sun';
import { addDays, isDay, kstDay, monthDays, prettyDay } from './dates';
import { countdown, newYearDay, newYearTarget, phaseOf } from './season';
import { SPOTS, SAFETY, SPOT_NOTICE, firstOnLand, spotById, spotTimes } from './spots';
import { PLACES, placeById, searchPlaces } from './places';
import { cleanWish, emptyData, lastWeek, restore, serialize, toggleNewYear, toggleSeen, WISH_MAX, type Data } from './store';
import { BANNED, findBanned } from './banned';
import { NOTICE, dayDiffText, eunNeun, euroRo, untilText } from './copy';
import { logoSvg, sceneSvg, stampSvg } from './art';
import { cardMessage, cardTitle } from './shareImage';
import { skyPhase, starAlpha } from './sky';

const at = (iso: string) => new Date(iso).getTime();
/** 공표 시각 'HH:MM'(KST)과 계산값의 차이(초) */
function diffSec(day: string, computed: number | null, published: string): number {
  const [h, m] = published.split(':').map(Number);
  return Math.abs((computed as number) - (kstMidnight(day) + (h * 60 + m) * 60_000)) / 1000;
}

// ─────────────────────────────────────────────
// 한국천문연구원(KASI) 공표값 대조. 계산은 해발 0m, 시청 좌표.
// 출처(웹에서 확인, 2026-12-01):
//  A. 2026-01-01 해돋이(천문연 발표): 머니투데이 https://www.mt.co.kr/tech/2025/12/24/2025122410220451514
//     전자신문 https://www.etnews.com/20251229000012 , 국제뉴스 https://www.gukjenews.com/news/articleView.html?idxno=3471216
//     "독도 7시26분, 울산 간절곶·방어진 7시31분, 서울 7시47분, 강릉 7시40분, 대전 7시42분, 청주 7시42분, 전주 7시41분,
//      광주 7시41분, 대구 7시36분, 부산 7시32분, 제주 7시38분"
//  B. 2027-01-01 동해안(천문연 자료 인용 글): https://www.yugacrew.com/crewletter/gangwon-sunrise-spots ,
//     https://www.yugacrew.com/crewletter/pohang-sunrise , https://www.yugacrew.com/crewletter/donghae-sunrise-time
//     "강릉 7시40분, 속초 7시42분, 동해 7시38분, 포항 7시33분"
//  C. 2024-06-21 하지 서울 일출 5시11분·일몰 19시57분(천문우주지식정보 인용): 불교방송 https://news.bbsi.co.kr/news/articleView.html?idxno=3159511
//  D. 2013-12-22 동지 서울 일출 07:43:30·일몰 17:17:30: 위키백과 '동지' https://ko.wikipedia.org/wiki/%EB%8F%99%EC%A7%80
//  E. 2026-05-03 서울 05:35/19:24, 강릉 일출 05:27(천문연 자료 인용): 한국강사신문 https://www.lecturernews.com/news/articleView.html?idxno=201510
//  F. 2026-09-19 서울 06:17/18:34(천문연 자료 인용): 한국강사신문 https://www.lecturernews.com/news/articleView.html?idxno=210665
//  G. 2027-01-01 부산·울산 7시32분(천문연 '월별 해/달 출몰시각' 인용 글, 해발 0m): https://www.yugacrew.com/crewletter/busan-sunrise-spots
//  (2026-12-05 확인: 천문연의 2027년 새해 해돋이 공식 발표는 아직 없다. 나오면 독도·간절곶·서울을 B·G처럼 추가)
// ─────────────────────────────────────────────
const C = {
  서울: [37.5665, 126.978], 강릉: [37.7519, 128.8761], 대전: [36.3504, 127.3845], 청주: [36.6424, 127.489], 전주: [35.8242, 127.148],
  광주: [35.1595, 126.8526], 대구: [35.8714, 128.6014], 부산: [35.1796, 129.0756], 제주: [33.4996, 126.5312], 독도: [37.241, 131.865],
  간절곶: [35.359, 129.3606], 속초: [38.207, 128.5918], 동해: [37.5247, 129.1143], 포항: [36.019, 129.3435], 울산: [35.5384, 129.3114],
} as const;
type K = keyof typeof C;
const KASI: [string, string, K, 'rise' | 'set', string][] = [
  ['A', '2026-01-01', '서울', 'rise', '07:47'],
  ['A', '2026-01-01', '강릉', 'rise', '07:40'],
  ['A', '2026-01-01', '대전', 'rise', '07:42'],
  ['A', '2026-01-01', '청주', 'rise', '07:42'],
  ['A', '2026-01-01', '전주', 'rise', '07:41'],
  ['A', '2026-01-01', '광주', 'rise', '07:41'],
  ['A', '2026-01-01', '대구', 'rise', '07:36'],
  ['A', '2026-01-01', '부산', 'rise', '07:32'],
  ['A', '2026-01-01', '제주', 'rise', '07:38'],
  ['A', '2026-01-01', '독도', 'rise', '07:26'],
  ['A', '2026-01-01', '간절곶', 'rise', '07:31'],
  ['B', '2027-01-01', '강릉', 'rise', '07:40'],
  ['B', '2027-01-01', '속초', 'rise', '07:42'],
  ['B', '2027-01-01', '동해', 'rise', '07:38'],
  ['B', '2027-01-01', '포항', 'rise', '07:33'],
  ['G', '2027-01-01', '부산', 'rise', '07:32'],
  ['G', '2027-01-01', '울산', 'rise', '07:32'],
  ['C', '2024-06-21', '서울', 'rise', '05:11'],
  ['C', '2024-06-21', '서울', 'set', '19:57'],
  ['E', '2026-05-03', '서울', 'rise', '05:35'],
  ['E', '2026-05-03', '서울', 'set', '19:24'],
  ['E', '2026-05-03', '강릉', 'rise', '05:27'],
  ['F', '2026-09-19', '서울', 'rise', '06:17'],
  ['F', '2026-09-19', '서울', 'set', '18:34'],
];

describe('일출·일몰 계산 — 한국천문연구원 공표값 대조(±1분)', () => {
  it.each(KASI)('[%s] %s %s %s %s', (_src, day, place, kind, published) => {
    const [lat, lon] = C[place];
    const t = dayTimes(day, lat, lon);
    const v = kind === 'rise' ? t.sunrise : t.sunset;
    expect(diffSec(day, v, published)).toBeLessThanOrEqual(60);
    // 분 단위(반올림) 표기까지 같다
    expect(hhmm(v)).toBe(published);
  });
  it('[D] 2013 동지 서울 07:43:30 · 17:17:30 (초 단위 ±60초)', () => {
    const t = dayTimes('2013-12-22', ...C.서울);
    expect(Math.abs((t.sunrise as number) - at('2013-12-22T07:43:30+09:00')) / 1000).toBeLessThanOrEqual(60);
    expect(Math.abs((t.sunset as number) - at('2013-12-22T17:17:30+09:00')) / 1000).toBeLessThanOrEqual(60);
  });
  it('대조 24건의 최대 오차가 1분 이내', () => {
    const max = Math.max(...KASI.map(([, day, place, kind, pub]) => {
      const [la, lo] = C[place];
      const t = dayTimes(day, la, lo);
      return diffSec(day, kind === 'rise' ? t.sunrise : t.sunset, pub);
    }));
    expect(max).toBeLessThanOrEqual(60);
  });
});

describe('빛 시간 순서·낮 길이', () => {
  it('새벽빛 < 블루아워 끝 < 일출 < 골든아워 끝 < 남중 < 저녁 골든아워 < 일몰 < 블루아워 시작 < 시민박명 끝', () => {
    for (const day of ['2026-12-22', '2027-01-01', '2027-03-21', '2027-06-21', '2027-09-23']) {
      for (const p of [PLACES[0], placeById('jeju')!, placeById('sokcho')!]) {
        const t = dayTimes(day, p.lat, p.lon);
        const seq = [t.civilDawn, t.blueEnd, t.sunrise, t.goldenEnd, t.noon, t.goldenStart, t.sunset, t.blueStart, t.civilDusk] as number[];
        for (let i = 1; i < seq.length; i++) expect(seq[i]).toBeGreaterThan(seq[i - 1]);
        // 모두 그 KST 날짜 안
        for (const v of seq) expect(kstDay(v)).toBe(day);
      }
    }
  });
  it('일출·일몰 순간의 해 고도는 -0.833° 근처(대기 굴절)', () => {
    const t = dayTimes('2027-01-01', ...C.서울);
    expect(sunAltitude(t.sunrise as number, ...C.서울)).toBeCloseTo(-0.833, 1);
    expect(sunAltitude(t.sunset as number, ...C.서울)).toBeCloseTo(-0.833, 1);
  });
  it('동지 지나면 낮이 길어지고, 하지 지나면 짧아진다', () => {
    const len = (d: string) => dayTimes(d, ...C.서울).daySeconds;
    expect(len('2026-12-25')).toBeGreaterThan(len('2026-12-22'));
    expect(len('2027-06-25')).toBeLessThan(len('2027-06-21'));
    expect(len('2027-03-10')).toBeGreaterThan(len('2027-03-09'));
    expect(len('2027-06-21')).toBeGreaterThan(len('2026-12-22') + 5 * 3600);
  });
  it('어제보다 n분 늘었어요 문구', () => {
    expect(dayDiffText(36000, 35900)).toBe('어제보다 1분 40초 늘었어요');
    expect(dayDiffText(35900, 35940)).toBe('어제보다 40초 줄었어요');
    expect(dayDiffText(35900, 35898)).toBe('어제와 거의 같아요');
    expect(untilText(72 * 60_000)).toBe('1시간 12분');
    expect(untilText(30_000)).toBe('1분 미만');
  });
  it('높은 곳은 일찍 뜬다(해발 100m당 약 2분, 천문연 설명과 같은 크기)', () => {
    const low = dayTimes('2027-01-01', ...C.서울).sunrise as number;
    const high = dayTimes('2027-01-01', ...C.서울, 100).sunrise as number;
    const min = (low - high) / 60_000;
    expect(min).toBeGreaterThan(1.3);
    expect(min).toBeLessThan(2.5);
    expect(horizonDip(0)).toBe(0);
  });
});

describe('날짜·자정·연도 경계(KST)', () => {
  it('자정 직전·직후 날짜', () => {
    expect(kstDay(at('2026-12-31T23:59:59+09:00'))).toBe('2026-12-31');
    expect(kstDay(at('2027-01-01T00:00:00+09:00'))).toBe('2027-01-01');
    expect(kstDay(at('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(isDay('2027-02-29')).toBe(false);
    expect(monthDays('2027-02-10')).toHaveLength(28);
  });
  it('1월 1일 일출은 1월 1일 KST 안에 있다(UTC로는 전날)', () => {
    const t = dayTimes('2027-01-01', ...C.서울);
    expect(kstDay(t.sunrise as number)).toBe('2027-01-01');
    expect(new Date(t.sunrise as number).getUTCDate()).toBe(31);
    expect(KST_OFFSET_MS).toBe(9 * 3600_000);
  });
});

describe('새해 해맞이 모드·카운트다운', () => {
  it('12/1~1/1만 해맞이 모드', () => {
    expect(newYearTarget(at('2026-11-30T23:59:59+09:00'))).toBeNull();
    expect(newYearTarget(at('2026-12-01T00:00:00+09:00'))).toBe(2027);
    expect(newYearTarget(at('2026-12-31T23:59:59+09:00'))).toBe(2027);
    expect(newYearTarget(at('2027-01-01T00:00:01+09:00'))).toBe(2027);
    expect(newYearTarget(at('2027-01-01T23:59:59+09:00'))).toBe(2027);
    expect(newYearTarget(at('2027-01-02T00:00:00+09:00'))).toBeNull();
  });
  it('1월 1일 0시 전후 카운트다운과 단계', () => {
    const sunrise = dayTimes(newYearDay(2027), ...C.간절곶).sunrise as number;
    const before = at('2026-12-31T23:59:59+09:00');
    const after = at('2027-01-01T00:00:01+09:00');
    expect(phaseOf(before, 2027, sunrise)).toBe('waiting');
    expect(phaseOf(after, 2027, sunrise)).toBe('newYearNight');
    expect(phaseOf(sunrise + 1000, 2027, sunrise)).toBe('risen');
    const cd = countdown(after, sunrise);
    expect(cd.days).toBe(0);
    expect(cd.hours).toBe(7);
    expect(cd.minutes).toBe(31);
    expect(cd.done).toBe(false);
    const c2 = countdown(at('2026-12-03T20:10:00+09:00'), sunrise);
    expect(c2.days).toBe(28);
    expect(c2.hours * 3600 + c2.minutes * 60 + c2.seconds).toBe(c2.totalSeconds - c2.days * 86400);
    expect(countdown(sunrise + 5000, sunrise)).toMatchObject({ totalSeconds: 0, done: true });
  });
});

describe('해맞이 명소', () => {
  it('30곳 이상, id 중복 없음, 좌표는 우리나라 범위, 높이는 0~2000m, 팁 있음', () => {
    expect(SPOTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    expect(new Set(SPOTS.map((s) => s.name)).size).toBe(SPOTS.length);
    for (const s of SPOTS) {
      expect(s.lat).toBeGreaterThan(33);
      expect(s.lat).toBeLessThan(38.7);
      expect(s.lon).toBeGreaterThan(124.5);
      expect(s.lon).toBeLessThan(132);
      expect(s.elev).toBeGreaterThanOrEqual(0);
      expect(s.elev).toBeLessThan(2000);
      expect(s.tip.length).toBeGreaterThan(5);
      expect(s.tip.length).toBeLessThanOrEqual(45);
    }
    for (const id of ['jeongdongjin', 'homigot', 'ganjeolgot', 'seongsan', 'haeundae', 'hyangiram', 'namsan', 'bukhansan', 'dokdo']) expect(spotById(id)).not.toBeNull();
  });
  it('가장 먼저 해 뜨는 곳: 이른 순서, 같은 분은 같은 번호, 독도 1번째·육지는 간절곶(천문연 발표와 같음)', () => {
    for (const y of [2026, 2027]) {
      const rows = spotTimes(newYearDay(y));
      for (let i = 1; i < rows.length; i++) {
        expect(rows[i].sunrise).toBeGreaterThanOrEqual(rows[i - 1].sunrise);
        if (rows[i].minute === rows[i - 1].minute) expect(rows[i].rank).toBe(rows[i - 1].rank);
        else expect(rows[i].rank).toBe(i + 1);
      }
      expect(rows[0].spot.id).toBe('dokdo');
      expect(hhmm(rows[0].sunrise)).toBe('07:26');
      const land = firstOnLand(rows);
      expect(land[0].spot.id).toBe('ganjeolgot');
      expect(hhmm(land[0].sunrise)).toBe('07:31');
      // 방어진(대왕암공원)도 같은 분 — 천문연 "간절곶·방어진 7시31분"
      expect(land.map((r) => r.spot.id)).toContain('daewangam');
    }
  });
  it('봉우리 높이만큼 빨라지는 분을 따로 계산(북한산 백운대 836m ≈ 5분)', () => {
    const r = spotTimes('2027-01-01').find((x) => x.spot.id === 'bukhansan')!;
    expect(r.earlierOnTop).toBeGreaterThanOrEqual(4);
    expect(r.earlierOnTop).toBeLessThanOrEqual(7);
    expect(spotTimes('2027-01-01').find((x) => x.spot.id === 'jeongdongjin')!.earlierOnTop).toBe(0);
  });
});

describe('동네 목록', () => {
  it('70곳 이상, id 중복 없음, 좌표 범위, 찾기(띄어쓰기 무시)', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(70);
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(p.lat).toBeGreaterThan(33);
      expect(p.lat).toBeLessThan(38.7);
      expect(p.lon).toBeGreaterThan(124.5);
      expect(p.lon).toBeLessThan(131);
    }
    expect(searchPlaces('마포').map((p) => p.id)).toEqual(['seoul-mapo']);
    expect(searchPlaces(' 서울 강남').map((p) => p.id)).toContain('seoul-gangnam');
    expect(searchPlaces('없는동네')).toHaveLength(0);
    expect(searchPlaces('')).toHaveLength(PLACES.length);
  });
});

describe('저장·복원', () => {
  it('저장한 값이 그대로 돌아온다', () => {
    let d: Data = { ...emptyData(), onboarded: true, placeId: 'seoul-mapo', spotId: 'homigot', keepWish: true, wish: '가족 건강', wishOnCard: true };
    d = toggleSeen(d, '2026-12-03');
    d = toggleNewYear(d, 2027);
    const r = restore(serialize(d));
    expect(r).toEqual(d);
    expect(r.seen).toEqual(['2026-12-03', '2027-01-01']);
    expect(toggleNewYear(r, 2027).seen).toEqual(['2026-12-03']);
    expect(toggleSeen(r, '2026-12-03').seen).toEqual(['2027-01-01']);
  });
  it('소원은 기억하기를 켰을 때만 저장', () => {
    const d = { ...emptyData(), onboarded: true, placeId: 'busan', wish: '비밀 소원', keepWish: false };
    expect(serialize(d)).not.toContain('비밀 소원');
    expect(restore(JSON.stringify({ ...d, wish: '비밀 소원' })).wish).toBe('');
  });
  it('깨진 값·모르는 값은 버린다', () => {
    expect(restore('{깨짐')).toEqual(emptyData());
    expect(restore(null)).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: true, placeId: 'mars', spotId: 'nope', seen: ['2026-12-03', 'x', '2027-02-30', '2026-12-03'], newYears: [2027, 'a', 1800] }));
    expect(r.onboarded).toBe(false);
    expect(r.placeId).toBeNull();
    expect(r.spotId).toBeNull();
    expect(r.seen).toEqual(['2026-12-03']);
    expect(r.newYears).toEqual([2027]);
  });
  it('소원 다듬기(30자, 줄바꿈 없음)·최근 7일 도장', () => {
    expect([...cleanWish('가'.repeat(50))]).toHaveLength(WISH_MAX);
    expect(cleanWish('첫줄\n둘째  줄')).toBe('첫줄 둘째 줄');
    const w = lastWeek({ ...emptyData(), seen: ['2026-12-01', '2026-12-03'] }, '2026-12-03');
    expect(w.map((x) => x.seen)).toEqual([false, false, false, false, true, false, true]);
    expect(w[0].day).toBe('2026-11-27');
  });
});

describe('그림·공유·문구', () => {
  it('그림(로고·장면·도장)에 글자가 없다', () => {
    for (const svg of [logoSvg(), sceneSvg('sea', 1), sceneSvg('mountain', -5), sceneSvg('city', 8), stampSvg(true), stampSvg(false)]) {
      expect(svg).not.toMatch(/<text|<tspan|font-/);
      expect(svg.startsWith('<svg')).toBe(true);
    }
  });
  it('공유 카드 제목·글: 소원은 넣을 때만', () => {
    const base = { type: 'newyear' as const, year: 2027, where: '간절곶', time: '07:31', dateLine: '', kind: 'sea' as const };
    expect(cardTitle({ ...base, wish: '' })).toEqual(['2027 첫 해,', '간절곶에서 07:31']);
    expect(cardMessage({ ...base, wish: '' })).not.toContain('소원');
    expect(cardMessage({ ...base, wish: '가족 건강' })).toContain('새해 소원: 가족 건강');
  });
  it('하단 고지·안전 안내 문구', () => {
    expect(NOTICE).toBe('일출 시각은 계산값이며 지형·날씨에 따라 실제와 다를 수 있어요.');
    expect(SPOT_NOTICE).toContain('지자체 공지를 확인하세요');
    expect(SAFETY).toContain('미끄러워요');
  });
  it('하늘: 해가 오를수록 별이 사라지고, 고도별 이름', () => {
    expect(starAlpha(-15)).toBe(1);
    expect(starAlpha(-6)).toBeGreaterThan(starAlpha(-4.5));
    expect(starAlpha(0)).toBe(0);
    expect([skyPhase(-14), skyPhase(-8), skyPhase(-5), skyPhase(2), skyPhase(20)]).toEqual(['night', 'twilight', 'blue', 'golden', 'day']);
  });
});

describe('금지어(광고·보상·확정·종교)', () => {
  it('명소 이름·팁·안내 문구에 없다', () => {
    const all = SPOTS.map((s) => `${s.name} ${s.tip}`).join('\n') + SPOT_NOTICE + SAFETY + NOTICE;
    expect(findBanned(all)).toEqual([]);
  });
  it('화면 소스 전체에 없다', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|css|html)$/.test(f) && !/banned\.ts$|\.test\.ts$/.test(f)) files.push(p);
      }
    };
    walk(join(__dirname, '..'));
    files.push(join(__dirname, '../../index.html'));
    expect(files.length).toBeGreaterThan(10);
    const hits = files.flatMap((f) => findBanned(readFileSync(f, 'utf8')).map((w) => `${f}: ${w}`));
    expect(hits).toEqual([]);
    expect(BANNED.length).toBeGreaterThan(20);
  });
});

// ─────────────────────────────────────────────
// 명소 좌표 그대로 공표값과 대조(2026-12-05 추가). 시청 좌표가 아니라 앱이 쓰는 명소 좌표로 계산한다.
//  A. 2026-01-01 독도 7:26, 간절곶 7:31(위 출처 A)
//  H. 2026-01-01 부산 해운대 7:32, 제주 성산일출봉 7:36, 강릉 정동진 7:39(천문연 인용 기사·안내 글, 검색 결과 요약으로 확인.
//     정동진은 7:38로 적은 블로그도 있어 ±1분 대조만 한다)
// ─────────────────────────────────────────────
describe('명소 좌표로 계산한 새해 일출 — 공표값 대조(±1분)', () => {
  const cases: [string, string, string][] = [
    ['2026-01-01', 'dokdo', '07:26'],
    ['2026-01-01', 'ganjeolgot', '07:31'],
    ['2026-01-01', 'haeundae', '07:32'],
    ['2026-01-01', 'seongsan', '07:36'],
    ['2026-01-01', 'jeongdongjin', '07:39'],
  ];
  it.each(cases)('%s %s %s', (day, id, pub) => {
    const s = spotById(id)!;
    expect(diffSec(day, dayTimes(day, s.lat, s.lon).sunrise, pub)).toBeLessThanOrEqual(60);
  });
  it('2027-01-01 앱에 보이는 시각(해발 0m): 독도 07:26 · 간절곶 07:31 · 호미곶 07:32 · 해운대 07:32 · 정동진 07:39 · 서울 07:47', () => {
    const show = (id: string) => hhmm(spotTimes('2027-01-01').find((r) => r.spot.id === id)!.sunrise);
    expect(show('dokdo')).toBe('07:26');
    expect(show('ganjeolgot')).toBe('07:31');
    expect(show('homigot')).toBe('07:32');
    expect(show('haeundae')).toBe('07:32');
    expect(show('jeongdongjin')).toBe('07:39');
    expect(hhmm(dayTimes('2027-01-01', ...C.서울).sunrise)).toBe('07:47');
  });
});

describe('명소 좌표 확인(2026-12-05, 두 곳 이상 대조)', () => {
  /** 두 좌표 사이 거리(km) */
  const km = (a: [number, number], b: [number, number]) => {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const at2 = (id: string): [number, number] => [spotById(id)!.lat, spotById(id)!.lon];
  it('영덕 해맞이공원 = 창포말등대 옆(36°25′42″N 129°26′05″E, 영덕읍 창포리)', () => {
    expect(km(at2('yeongdeok'), [36.4284, 129.4348])).toBeLessThan(0.3);
  });
  it('마니산 = 정상·참성단(37°36′42″N 126°26′05″E, 해발 약 470m)', () => {
    expect(km(at2('manisan'), [37.6116, 126.4348])).toBeLessThan(0.3);
    expect(Math.abs(spotById('manisan')!.elev - 470)).toBeLessThan(5);
  });
  it('화진포해변 = 화진포호(38.467N 128.434E) 동쪽 바닷가, 2km 안', () => {
    const d = km(at2('hwajinpo'), [38.467, 128.434]);
    expect(d).toBeLessThan(2);
    expect(spotById('hwajinpo')!.lon).toBeGreaterThan(128.434);
  });
});

describe('기기 시간대와 상관없이 KST로 계산', () => {
  const zones = ['Asia/Seoul', 'UTC', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Europe/London'];
  const snapshot = () => {
    const now = at('2026-12-31T23:30:00+09:00');
    const t = dayTimes('2027-01-01', ...C.서울);
    return JSON.stringify({
      day: kstDay(now),
      next: addDays(kstDay(now), 1),
      target: newYearTarget(now),
      rise: hhmm(t.sunrise),
      riseDay: kstDay(t.sunrise as number),
      noon: hhmm(t.noon),
      cd: countdown(now, t.sunrise as number),
      pretty: prettyDay('2027-01-01'),
      first: spotTimes('2027-01-01')[0].spot.id,
    });
  };
  it.each(zones)('%s', (tz) => {
    const keep = process.env.TZ;
    process.env.TZ = 'Asia/Seoul';
    const base = snapshot();
    process.env.TZ = tz;
    try {
      // 시간대가 실제로 바뀌었는지(서울이 아니면 오프셋이 -540분이 아니다)
      if (tz !== 'Asia/Seoul') expect(new Date(at('2027-01-01T00:00:00Z')).getTimezoneOffset()).not.toBe(-540);
      expect(snapshot()).toBe(base);
      expect(JSON.parse(base).rise).toBe('07:47');
      expect(JSON.parse(base).pretty).toBe('1월 1일 금요일');
    } finally {
      process.env.TZ = keep;
    }
  });
});

describe('조사(은/는, 으로/로)', () => {
  it('받침에 맞게 붙는다', () => {
    expect(eunNeun('부산')).toBe('부산은');
    expect(eunNeun('마포구')).toBe('마포구는');
    expect(eunNeun('제주시')).toBe('제주시는');
    expect(euroRo('인천')).toBe('인천으로');
    expect(euroRo('서귀포')).toBe('서귀포로');
    expect(euroRo('서울')).toBe('서울로');
    expect(euroRo('강릉')).toBe('강릉으로');
  });
});
