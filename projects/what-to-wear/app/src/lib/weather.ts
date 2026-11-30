// Open-Meteo(키 없음, CC BY 4.0)에서 시간별 날씨·미세먼지를 받아 앱에서 쓰기 좋은 모양으로 바꾼다.
import type { Place } from './places';

export type Hour = { time: string; temp: number; feel: number; rain: number; wind: number };
export type Day = { date: string; max: number; min: number };
export type Air = { time: string; pm10: number | null; pm25: number | null };
export type Forecast = { hours: Hour[]; days: Day[]; air: Air[] };

export type SlotId = 'commute' | 'noon' | 'evening' | 'night';
export const SLOTS: { id: SlotId; label: string; range: string; hours: number[] }[] = [
  { id: 'commute', label: '출근', range: '07~09시', hours: [7, 8, 9] },
  { id: 'noon', label: '낮', range: '12~14시', hours: [12, 13, 14] },
  { id: 'evening', label: '퇴근', range: '18~20시', hours: [18, 19, 20] },
  { id: 'night', label: '밤', range: '21~23시', hours: [21, 22, 23] },
];

export const FORECAST_API = 'https://api.open-meteo.com/v1/forecast';
export const AIR_API = 'https://air-quality-api.open-meteo.com/v1/air-quality';

export function forecastUrl(p: Pick<Place, 'lat' | 'lon'>): string {
  const q = new URLSearchParams({
    latitude: String(p.lat),
    longitude: String(p.lon),
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min',
    wind_speed_unit: 'ms',
    past_days: '1',
    forecast_days: '2',
    timezone: 'Asia/Seoul',
  });
  return `${FORECAST_API}?${q}`;
}

export function airUrl(p: Pick<Place, 'lat' | 'lon'>): string {
  const q = new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lon), hourly: 'pm10,pm2_5', past_days: '1', forecast_days: '2', timezone: 'Asia/Seoul' });
  return `${AIR_API}?${q}`;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** 날씨 응답 → Forecast. 모양이 다르면 오류를 던진다(화면에서 '다시 시도' 안내) */
export function parseForecast(json: unknown): Pick<Forecast, 'hours' | 'days'> {
  const j = json as { hourly?: Record<string, unknown[]>; daily?: Record<string, unknown[]> };
  const h = j?.hourly;
  const d = j?.daily;
  if (!h || !Array.isArray(h.time) || !d || !Array.isArray(d.time)) throw new Error('날씨 정보 모양이 달라요');
  const hours: Hour[] = [];
  h.time.forEach((t, i) => {
    const temp = num(h.temperature_2m?.[i]);
    const feel = num(h.apparent_temperature?.[i]);
    if (typeof t !== 'string' || temp === null) return;
    hours.push({ time: t, temp, feel: feel ?? temp, rain: num(h.precipitation_probability?.[i]) ?? 0, wind: num(h.wind_speed_10m?.[i]) ?? 0 });
  });
  const days: Day[] = [];
  d.time.forEach((t, i) => {
    const max = num(d.temperature_2m_max?.[i]);
    const min = num(d.temperature_2m_min?.[i]);
    if (typeof t === 'string' && max !== null && min !== null) days.push({ date: t, max, min });
  });
  if (hours.length === 0) throw new Error('날씨 정보가 비어 있어요');
  return { hours, days };
}

/** 미세먼지 응답 → Air[]. 실패해도 날씨는 보여 줘야 하므로 오류 대신 빈 배열 */
export function parseAir(json: unknown): Air[] {
  const h = (json as { hourly?: Record<string, unknown[]> })?.hourly;
  if (!h || !Array.isArray(h.time)) return [];
  return h.time.flatMap((t, i) => (typeof t === 'string' ? [{ time: t, pm10: num(h.pm10?.[i]), pm25: num(h.pm2_5?.[i]) }] : []));
}

export async function fetchForecast(p: Place, f: typeof fetch = fetch): Promise<Forecast> {
  const res = await f(forecastUrl(p));
  if (!res.ok) throw new Error(`날씨 서버 응답 ${res.status}`);
  const base = parseForecast(await res.json());
  let air: Air[] = [];
  try {
    const a = await f(airUrl(p));
    if (a.ok) air = parseAir(await a.json());
  } catch {
    /* 미세먼지는 없어도 된다 */
  }
  return { ...base, air };
}

const hourOf = (time: string) => Number(time.slice(11, 13));
const dayOfTime = (time: string) => time.slice(0, 10);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const r1 = (n: number) => Math.round(n * 10) / 10;

export type Summary = { temp: number; feel: number; rain: number; wind: number; pm10: number | null; pm25: number | null };

/** 그날 특정 시각들의 평균 기온·체감, 가장 높은 강수확률·바람·미세먼지 */
export function summarize(fc: Forecast, day: string, hours: number[]): Summary | null {
  const hs = fc.hours.filter((h) => dayOfTime(h.time) === day && hours.includes(hourOf(h.time)));
  if (hs.length === 0) return null;
  const as = fc.air.filter((a) => dayOfTime(a.time) === day && hours.includes(hourOf(a.time)));
  const pm10s = as.map((a) => a.pm10).filter((v): v is number => v !== null);
  const pm25s = as.map((a) => a.pm25).filter((v): v is number => v !== null);
  return {
    temp: r1(avg(hs.map((h) => h.temp))),
    feel: r1(avg(hs.map((h) => h.feel))),
    rain: Math.max(...hs.map((h) => h.rain)),
    wind: r1(Math.max(...hs.map((h) => h.wind))),
    pm10: pm10s.length ? Math.round(Math.max(...pm10s)) : null,
    pm25: pm25s.length ? Math.round(Math.max(...pm25s)) : null,
  };
}

export const slotSummary = (fc: Forecast, day: string, slot: SlotId) => summarize(fc, day, SLOTS.find((s) => s.id === slot)!.hours);
export const nowSummary = (fc: Forecast, day: string, hour: number) => summarize(fc, day, [hour]);

/** 그 시간대부터 하루 끝까지 가장 높은 강수확률(나갈 때 우산을 챙길지) */
export function rainFrom(fc: Forecast, day: string, fromHour: number): number {
  const xs = fc.hours.filter((h) => dayOfTime(h.time) === day && hourOf(h.time) >= fromHour).map((h) => h.rain);
  return xs.length ? Math.max(...xs) : 0;
}

/** 그날 최고·최저. daily가 없으면 시간별 값으로 계산 */
export function dayRange(fc: Forecast, day: string): Day | null {
  const d = fc.days.find((x) => x.date === day);
  if (d) return d;
  const xs = fc.hours.filter((h) => dayOfTime(h.time) === day).map((h) => h.temp);
  return xs.length ? { date: day, max: Math.max(...xs), min: Math.min(...xs) } : null;
}

/** 지금 시각에 맞는 기본 시간대 탭 */
export function defaultSlot(hour: number): SlotId {
  if (hour < 11) return 'commute';
  if (hour < 16) return 'noon';
  if (hour < 21) return 'evening';
  return 'night';
}

/** 같은 시간대 기온 비교: 오늘 - 어제(반올림). 어제 값이 없으면 null */
export function diffFromYesterday(fc: Forecast, today: string, yesterday: string, slot: SlotId): number | null {
  const a = slotSummary(fc, today, slot);
  const b = slotSummary(fc, yesterday, slot);
  if (!a || !b) return null;
  return Math.round(a.temp - b.temp);
}

export function diffText(d: number | null): string {
  if (d === null) return '';
  if (d <= -1) return `어제보다 ${-d}도 낮아요`;
  if (d >= 1) return `어제보다 ${d}도 높아요`;
  return '어제와 비슷해요';
}

/** 미세먼지 단계(환경부 기준: PM10 81 이상, PM2.5 36 이상이면 나쁨) */
export function dustLevel(pm10: number | null, pm25: number | null): 'good' | 'normal' | 'bad' | 'unknown' {
  if (pm10 === null && pm25 === null) return 'unknown';
  if ((pm10 ?? 0) > 80 || (pm25 ?? 0) > 35) return 'bad';
  if ((pm10 ?? 0) > 30 || (pm25 ?? 0) > 15) return 'normal';
  return 'good';
}
export const DUST_LABEL = { good: '좋음', normal: '보통', bad: '나쁨', unknown: '정보 없음' } as const;
