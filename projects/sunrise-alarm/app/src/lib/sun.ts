// 태양 위치·일출·일몰 계산(기기 안, 외부 API 없음).
// NOAA Solar Calculator(Meeus 『Astronomical Algorithms』 기반) 식을 그대로 옮겼다.
// - 일출·일몰: 해 윗가장자리가 지평선에 닿는 순간 = 해 중심 고도 -0.833°(대기 굴절 34′ + 해 반지름 16′)
// - 높은 곳: 지평선이 내려가 보이는 만큼(안부각 ≈ 1.76′·√높이m) 더 일찍 뜬다
// - 시간대: 한국 표준시(KST, UTC+9, 일광절약시간 없음)
// 시각은 모두 'UTC 밀리초'(Date.getTime 값)로 주고받고, 화면에 보일 때만 KST로 바꾼다.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;

/** 해 중심 고도 기준값(도) */
export const ALT = {
  /** 일출·일몰(대기 굴절 -0.833°) */
  horizon: -0.833,
  /** 시민박명: 해가 지평선 아래 6° */
  civil: -6,
  /** 블루아워 ↔ 골든아워 경계: 지평선 아래 4° */
  blue: -4,
  /** 골든아워 끝: 지평선 위 6° */
  golden: 6,
} as const;

/** 줄리안 세기(J2000.0 기준) */
function julianCentury(ms: number): number {
  const jd = ms / DAY_MS + 2440587.5;
  return (jd - 2451545) / 36525;
}

/** 그 순간의 태양 적위(도)와 균시차(분) */
export function solarCoords(ms: number): { decl: number; eqTime: number } {
  const T = julianCentury(ms);
  const L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) * DEG;
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const L0r = L0 * RAD;
  const eqTime =
    4 *
    DEG *
    (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
  return { decl, eqTime };
}

/** 그 순간 그 자리의 해 고도(도, 대기 굴절 보정 전 기하 고도) */
export function sunAltitude(ms: number, lat: number, lon: number): number {
  const { decl, eqTime } = solarCoords(ms);
  const utcMin = (((ms % DAY_MS) + DAY_MS) % DAY_MS) / 60_000;
  const trueSolarMin = (((utcMin + eqTime + 4 * lon) % 1440) + 1440) % 1440;
  const ha = trueSolarMin / 4 - 180;
  const cosZ = Math.sin(lat * RAD) * Math.sin(decl * RAD) + Math.cos(lat * RAD) * Math.cos(decl * RAD) * Math.cos(ha * RAD);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) * DEG;
}

/** 높이(m)에서 지평선이 내려가 보이는 각(도). 해발 0m면 0 */
export function horizonDip(elevationM: number): number {
  return elevationM > 0 ? (1.76 * Math.sqrt(elevationM)) / 60 : 0;
}

/** KST 날짜 'YYYY-MM-DD'의 0시(KST)를 UTC 밀리초로 */
export function kstMidnight(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - KST_OFFSET_MS;
}

/**
 * 그 날(KST) 해 중심 고도가 alt°가 되는 순간(UTC ms). 아침(rising)·저녁(setting).
 * 그 고도에 닿지 않는 날(극지방 등)은 null.
 * 남중 시각 근처에서 시작해, 그 순간의 적위·균시차로 3번 고쳐 계산한다(오차 1초 미만).
 */
export function timeAtAltitude(day: string, lat: number, lon: number, alt: number, rising: boolean): number | null {
  const base = kstMidnight(day) + KST_OFFSET_MS; // 그 날짜의 UTC 0시
  let t = base + (720 - 4 * lon) * 60_000; // 대략 남중
  let result: number | null = null;
  for (let i = 0; i < 4; i++) {
    const { decl, eqTime } = solarCoords(t);
    const cosH = (Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(decl * RAD)) / (Math.cos(lat * RAD) * Math.cos(decl * RAD));
    if (cosH > 1 || cosH < -1) return null;
    const H = Math.acos(cosH) * DEG;
    const noonMin = 720 - 4 * lon - eqTime;
    const min = noonMin + (rising ? -4 * H : 4 * H);
    result = base + min * 60_000;
    t = result;
  }
  // 한국 경도에서 일출은 UTC로 전날 밤일 수 있다. KST 날짜 범위 [0시, 24시)에 들어오게 하루씩 옮긴다.
  const lo = kstMidnight(day);
  let r = result as number;
  while (r < lo) r += DAY_MS;
  while (r >= lo + DAY_MS) r -= DAY_MS;
  return r;
}

/** 해가 가장 높은 순간(남중, UTC ms) */
export function solarNoon(day: string, lon: number): number {
  const base = kstMidnight(day) + KST_OFFSET_MS; // 그 날짜 UTC 0시
  let noon = base + (720 - 4 * lon) * 60_000;
  for (let i = 0; i < 2; i++) noon = base + (720 - 4 * lon - solarCoords(noon).eqTime) * 60_000;
  const lo = kstMidnight(day);
  while (noon < lo) noon += DAY_MS;
  while (noon >= lo + DAY_MS) noon -= DAY_MS;
  return noon;
}

export type DayTimes = {
  day: string;
  /** 시민박명 시작(해 -6°) */
  civilDawn: number | null;
  /** 아침 블루아워 끝 = 아침 골든아워 시작(해 -4°) */
  blueEnd: number | null;
  sunrise: number | null;
  /** 아침 골든아워 끝(해 +6°) */
  goldenEnd: number | null;
  noon: number;
  /** 저녁 골든아워 시작(해 +6°) */
  goldenStart: number | null;
  sunset: number | null;
  /** 저녁 골든아워 끝 = 저녁 블루아워 시작(해 -4°) */
  blueStart: number | null;
  /** 시민박명 끝(해 -6°) */
  civilDusk: number | null;
  /** 낮 길이(일출~일몰, 초) */
  daySeconds: number;
};

/** 그 날(KST) 그 자리의 해 시각 모음. elevationM이 있으면 일출·일몰만 높은 곳 보정 */
export function dayTimes(day: string, lat: number, lon: number, elevationM = 0): DayTimes {
  const h0 = ALT.horizon - horizonDip(elevationM);
  const sunrise = timeAtAltitude(day, lat, lon, h0, true);
  const sunset = timeAtAltitude(day, lat, lon, h0, false);
  return {
    day,
    civilDawn: timeAtAltitude(day, lat, lon, ALT.civil, true),
    blueEnd: timeAtAltitude(day, lat, lon, ALT.blue, true),
    sunrise,
    goldenEnd: timeAtAltitude(day, lat, lon, ALT.golden, true),
    noon: solarNoon(day, lon),
    goldenStart: timeAtAltitude(day, lat, lon, ALT.golden, false),
    sunset,
    blueStart: timeAtAltitude(day, lat, lon, ALT.blue, false),
    civilDusk: timeAtAltitude(day, lat, lon, ALT.civil, false),
    daySeconds: sunrise !== null && sunset !== null ? Math.round((sunset - sunrise) / 1000) : 0,
  };
}

/** UTC ms → KST 'HH:MM'(초는 반올림) */
export function hhmm(ms: number | null): string {
  if (ms === null) return '--:--';
  const t = Math.round((ms + KST_OFFSET_MS) / 60_000) * 60_000;
  const d = new Date(t);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** UTC ms → KST 'HH:MM:SS' */
export function hhmmss(ms: number): string {
  const d = new Date(Math.round((ms + KST_OFFSET_MS) / 1000) * 1000);
  return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map((v) => String(v).padStart(2, '0')).join(':');
}

/** UTC ms → KST 하루 중 분(0~1439.99) */
export function kstMinuteOfDay(ms: number): number {
  return ((((ms + KST_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS) / 60_000;
}

/** 초 → '9시간 34분' */
export function durationText(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)}시간 ${m % 60}분`;
}
