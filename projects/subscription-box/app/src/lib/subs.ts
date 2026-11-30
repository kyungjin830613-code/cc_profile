// 구독 계산: 월/연 환산, 다음 결제일(말일·윤년·31일 결제), D-day 정렬, 나눠 내기, 고민 중 절약액, 카테고리 합계
export type Cycle = 'month' | 'year';
export type CategoryId = 'video' | 'music' | 'shop' | 'delivery' | 'cloud' | 'ai' | 'read' | 'etc';

export type Sub = {
  id: string;
  name: string;
  /** 결제 한 번에 내는 전체 금액(원) */
  amount: number;
  cycle: Cycle;
  /** 결제일(1~31). 그 달에 없는 날이면 말일에 결제 */
  day: number;
  /** 연 결제일 때 결제 달(1~12) */
  month: number;
  category: CategoryId;
  /** 해지 고민 중 */
  thinking: boolean;
  /** 같이 내는 사람 수(나 포함). 1이면 혼자 */
  people: number;
};

export const CATEGORIES: { id: CategoryId; label: string; color: string }[] = [
  { id: 'video', label: '영상', color: '#f45b69' },
  { id: 'music', label: '음악', color: '#8b5cf6' },
  { id: 'shop', label: '쇼핑 멤버십', color: '#f59e0b' },
  { id: 'delivery', label: '배달', color: '#10b981' },
  { id: 'cloud', label: '클라우드', color: '#3b82f6' },
  { id: 'ai', label: 'AI', color: '#14b8a6' },
  { id: 'read', label: '책·뉴스', color: '#a16207' },
  { id: 'etc', label: '기타', color: '#64748b' },
];
export const categoryOf = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

/** 빠른 추가 예시. 요금은 대표적인 예시일 뿐이라 화면에 '예시'로 표시하고 사용자가 고친다 */
export type Preset = { name: string; amount: number; cycle: Cycle; category: CategoryId };
export const PRESETS: Preset[] = [
  { name: '넷플릭스', amount: 13500, cycle: 'month', category: 'video' },
  { name: '유튜브 프리미엄', amount: 14900, cycle: 'month', category: 'video' },
  { name: '티빙', amount: 13500, cycle: 'month', category: 'video' },
  { name: '디즈니+', amount: 9900, cycle: 'month', category: 'video' },
  { name: '웨이브', amount: 10900, cycle: 'month', category: 'video' },
  { name: '쿠팡플레이', amount: 7890, cycle: 'month', category: 'video' },
  { name: '멜론', amount: 10900, cycle: 'month', category: 'music' },
  { name: '스포티파이', amount: 11990, cycle: 'month', category: 'music' },
  { name: '지니뮤직', amount: 8400, cycle: 'month', category: 'music' },
  { name: '쿠팡 와우', amount: 7890, cycle: 'month', category: 'shop' },
  { name: '네이버플러스 멤버십', amount: 4900, cycle: 'month', category: 'shop' },
  { name: '컬리멤버스', amount: 1900, cycle: 'month', category: 'shop' },
  { name: '배민클럽', amount: 3990, cycle: 'month', category: 'delivery' },
  { name: '요기패스', amount: 4900, cycle: 'month', category: 'delivery' },
  { name: 'iCloud+', amount: 4400, cycle: 'month', category: 'cloud' },
  { name: 'Google One', amount: 2400, cycle: 'month', category: 'cloud' },
  { name: 'ChatGPT Plus', amount: 29000, cycle: 'month', category: 'ai' },
  { name: 'Claude Pro', amount: 29000, cycle: 'month', category: 'ai' },
  { name: '밀리의 서재', amount: 9900, cycle: 'month', category: 'read' },
  { name: '리디셀렉트', amount: 4900, cycle: 'month', category: 'read' },
];

/** 원 단위 표시: 12,900원 */
export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

/** 나눠 내기 1인당 몫. 10원 단위로 올려서 모자라지 않게 한다 */
export function splitShare(amount: number, people: number): { each: number; extra: number } {
  const n = Math.max(1, Math.floor(people) || 1);
  if (n === 1) return { each: amount, extra: 0 };
  const each = Math.ceil(amount / n / 10) * 10;
  return { each, extra: each * n - amount };
}

/** 내가 실제로 내는 한 번 결제 금액(나눠 내면 내 몫) */
export const myAmount = (s: Sub) => splitShare(s.amount, s.people).each;

/** 한 달 환산(연 결제는 12로 나눠 반올림) */
export const monthlyOf = (s: Sub) => (s.cycle === 'month' ? myAmount(s) : Math.round(myAmount(s) / 12));
/** 1년 환산 */
export const yearlyOf = (s: Sub) => (s.cycle === 'month' ? myAmount(s) * 12 : myAmount(s));

export const monthlyTotal = (subs: Sub[]) => subs.reduce((a, s) => a + monthlyOf(s), 0);
export const yearlyTotal = (subs: Sub[]) => subs.reduce((a, s) => a + yearlyOf(s), 0);

/** '고민 중' 구독만 정리하면 1년에 아끼는 돈 */
export function thinkingSavings(subs: Sub[]): { count: number; yearly: number; monthly: number } {
  const t = subs.filter((s) => s.thinking);
  return { count: t.length, yearly: yearlyTotal(t), monthly: monthlyTotal(t) };
}

// ── 날짜 ──
const p2 = (n: number) => String(n).padStart(2, '0');
export const ymd = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`;
export const dayOf = (d: Date) => ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const lastDayOf = (y: number, m: number) => new Date(y, m, 0).getDate();
const parse = (day: string) => day.split('-').map(Number) as [number, number, number];

export function addDays(day: string, n: number): string {
  const [y, m, d] = parse(day);
  return dayOf(new Date(y, m - 1, d + n));
}

/** a에서 b까지 며칠(b가 뒤면 양수) */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parse(a);
  const [y2, m2, d2] = parse(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** 결제일이 그 달에 없으면(31일, 2월 29·30일) 그 달 말일 */
const billOn = (y: number, m: number, day: number) => ymd(y, m, Math.min(day, lastDayOf(y, m)));

/** 오늘 포함, 다음 결제일 */
export function nextBill(s: Pick<Sub, 'cycle' | 'day' | 'month'>, today: string): string {
  const [y, m] = parse(today);
  if (s.cycle === 'month') {
    const cur = billOn(y, m, s.day);
    if (cur >= today) return cur;
    return m === 12 ? billOn(y + 1, 1, s.day) : billOn(y, m + 1, s.day);
  }
  const cur = billOn(y, s.month, s.day);
  return cur >= today ? cur : billOn(y + 1, s.month, s.day);
}

export const ddayText = (n: number) => (n === 0 ? '오늘' : `D-${n}`);

export type Upcoming = { sub: Sub; date: string; dday: number };

/** 다음 결제가 가까운 순(같은 날이면 금액 큰 순, 이름 순) */
export function upcoming(subs: Sub[], today: string): Upcoming[] {
  return subs
    .map((sub) => {
      const date = nextBill(sub, today);
      return { sub, date, dday: daysBetween(today, date) };
    })
    .sort((a, b) => a.dday - b.dday || myAmount(b.sub) - myAmount(a.sub) || a.sub.name.localeCompare(b.sub.name, 'ko'));
}

/** n일 안(오늘 포함)에 결제되는 구독 */
export const dueSoon = (subs: Sub[], today: string, within = 3) => upcoming(subs, today).filter((u) => u.dday <= within);

/** 카테고리별 한 달 환산 합계와 비율(큰 순). 0원 카테고리는 뺀다 */
export function categoryTotals(subs: Sub[]): { id: CategoryId; label: string; color: string; monthly: number; ratio: number }[] {
  const total = monthlyTotal(subs);
  return CATEGORIES.map((c) => {
    const monthly = monthlyTotal(subs.filter((s) => s.category === c.id));
    return { ...c, monthly, ratio: total ? monthly / total : 0 };
  })
    .filter((c) => c.monthly > 0)
    .sort((a, b) => b.monthly - a.monthly);
}

/** 이번 달(달력 기준) 실제로 결제되는 금액: 월 결제 전부 + 이번 달이 결제 달인 연 결제 */
export function billedInMonth(subs: Sub[], month: string): number {
  const m = Number(month.slice(5, 7));
  return subs.reduce((a, s) => a + (s.cycle === 'month' || s.month === m ? myAmount(s) : 0), 0);
}

export const monthKey = (day: string) => day.slice(0, 7);
export function prevMonthKey(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${p2(m - 1)}`;
}

export function prettyDate(day: string): string {
  const [y, m, d] = parse(day);
  return `${m}월 ${d}일 ${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
}
export const shortDate = (day: string) => {
  const [, m, d] = parse(day);
  return `${m}/${d}`;
};

/** 결제 주기 문구: 매월 31일(없는 달은 말일) / 매년 3월 15일 */
export function cycleText(s: Pick<Sub, 'cycle' | 'day' | 'month'>): string {
  if (s.cycle === 'month') return `매월 ${s.day}일${s.day >= 29 ? '(없는 달은 말일)' : ''}`;
  return `매년 ${s.month}월 ${s.day}일`;
}
