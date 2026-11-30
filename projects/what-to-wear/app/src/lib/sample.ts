// 고정 샘플(Open-Meteo 응답과 같은 모양). 테스트와 스크린샷에서 네트워크 없이 쓴다.
import { addDays } from './store.ts';

const p2 = (n: number) => String(n).padStart(2, '0');
/** 하루 기온 곡선: 새벽 5시 최저, 오후 3시 최고 */
const curve = (h: number, min: number, max: number) => {
  const k = h >= 5 && h <= 15 ? (1 - Math.cos((Math.PI * (h - 5)) / 10)) / 2 : (1 + Math.cos((Math.PI * (((h + 24 - 15) % 24))) / 14)) / 2;
  return Math.round((min + (max - min) * k) * 10) / 10;
};

/** today 기준 어제·오늘·내일 72시간. 어제는 3도 더 따뜻하고, 오늘 저녁에 비 소식 */
export function sampleForecast(today: string, opt: { min?: number; max?: number } = {}) {
  const min = opt.min ?? 1;
  const max = opt.max ?? 11;
  const days = [addDays(today, -1), today, addDays(today, 1)];
  const ranges = [[min + 3, max + 3], [min, max], [min - 1, max - 2]];
  const time: string[] = [];
  const temp: number[] = [];
  const feel: number[] = [];
  const rain: number[] = [];
  const wind: number[] = [];
  days.forEach((d, di) => {
    for (let h = 0; h < 24; h++) {
      const t = curve(h, ranges[di][0], ranges[di][1]);
      const w = 2 + (h >= 12 && h <= 20 ? 3 : 1) + di;
      time.push(`${d}T${p2(h)}:00`);
      temp.push(t);
      feel.push(Math.round((t - w * 0.7) * 10) / 10);
      rain.push(di === 1 ? (h >= 17 && h <= 22 ? 60 : h >= 12 ? 30 : 10) : 5);
      wind.push(w);
    }
  });
  return {
    hourly: { time, temperature_2m: temp, apparent_temperature: feel, precipitation_probability: rain, wind_speed_10m: wind },
    daily: { time: days, temperature_2m_max: ranges.map((r) => r[1]), temperature_2m_min: ranges.map((r) => r[0]) },
  };
}

export function sampleAir(today: string) {
  const days = [addDays(today, -1), today, addDays(today, 1)];
  const time: string[] = [];
  const pm10: number[] = [];
  const pm25: number[] = [];
  days.forEach((d) => {
    for (let h = 0; h < 24; h++) {
      time.push(`${d}T${p2(h)}:00`);
      pm10.push(h >= 6 && h <= 10 ? 88 : 45);
      pm25.push(h >= 6 && h <= 10 ? 38 : 20);
    }
  });
  return { hourly: { time, pm10, pm2_5: pm25 } };
}
