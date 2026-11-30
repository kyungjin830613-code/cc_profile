// 입력 한 줄/여러 줄을 품목으로 바꾼다. "우유 2, 계란 한 판" → 우유 2개, 계란 1판
import { findItem, guessCorner, type CornerId } from './dict';

export type Parsed = { name: string; corner: CornerId; qty: number; unit: string; memo: string };

/** 알아듣는 단위(앞쪽이 우선). 바꿔 부르는 말은 아래 UNIT_NORMAL에서 하나로 */
export const UNITS = ['봉지', '봉', '판', '팩', '병', '캔', '통', '묶음', '단', '모', '마리', '근', '포기', '송이', '줄', '롤', '박스', '상자', '장', '포', '망', '알', '컵', '세트', '다발', '쪽', '두름', 'kg', 'g', 'ml', 'L', '키로', '킬로', '리터', '개'];
const UNIT_NORMAL: Record<string, string> = { 봉지: '봉', 상자: '박스', 키로: 'kg', 킬로: 'kg', 리터: 'L', l: 'L', KG: 'kg', Kg: 'kg', G: 'g', ML: 'ml' };
const normUnit = (u: string) => UNIT_NORMAL[u] ?? u;

/** 한글 수 낱말 */
const KNUM: [string, number][] = [
  ['열다섯', 15], ['열두', 12], ['열둘', 12], ['열한', 11], ['열하나', 11], ['열', 10], ['스무', 20], ['스물', 20],
  ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['아홉', 9],
  ['하나', 1], ['한', 1], ['둘', 2], ['두', 2], ['셋', 3], ['세', 3], ['석', 3], ['넷', 4], ['네', 4], ['넉', 4], ['반', 0.5],
];
const KNUM_RE = KNUM.map(([w]) => w).join('|');
const UNIT_RE = [...UNITS, 'l', 'KG', 'Kg', 'G', 'ML'].sort((a, b) => b.length - a.length).join('|');
const knum = (w: string) => KNUM.find(([k]) => k === w)?.[1] ?? 1;

const BULLET = /^\s*(?:[-*•·▪◦□■☐☑✓✔○●>]+|\d+[.)])\s*/;

/** 한 덩어리("계란 한 판", "우유2", "대파 x2", "두부 두 모 (부침용)")를 품목으로 */
export function parseOne(raw: string): Parsed | null {
  let s = raw.replace(BULLET, '').trim();
  if (!s) return null;
  let memo = '';
  const m = s.match(/[(（[]([^)）\]]*)[)）\]]/);
  if (m) {
    memo = m[1].trim().slice(0, 30);
    s = s.replace(m[0], ' ').trim();
  }
  s = s.replace(/\s+/g, ' ');
  let name = s;
  let qty = 0;
  let unit = '';

  // ① 숫자: "우유 2", "우유2개", "쌀 10kg", "대파 x2", "사과 1.5kg"
  const d = s.match(new RegExp(`^(.+?)\\s*(?:[xX×*]\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${UNIT_RE})?$`));
  // ② 한글 수: "계란 한 판", "두부 두모", "사과 세 개", 붙여 쓰면 단위가 있어야("계란한판")
  const k1 = s.match(new RegExp(`^(.+?)\\s+(${KNUM_RE})\\s*(${UNIT_RE})?$`));
  const k2 = s.match(new RegExp(`^(.+?)(${KNUM_RE})\\s*(${UNIT_RE})$`));
  // ③ 단위만: "계란 판"은 드물어서 무시하고, "우유 1개" 같은 건 ①이 맡는다
  if (d && d[1].trim()) {
    name = d[1];
    qty = Number(d[2]);
    unit = d[3] ?? '';
  } else if (k1 && k1[1].trim()) {
    name = k1[1];
    qty = knum(k1[2]);
    unit = k1[3] ?? '';
  } else if (k2 && k2[1].trim()) {
    name = k2[1];
    qty = knum(k2[2]);
    unit = k2[3];
  }
  name = name.replace(/[,，:;]+$/, '').trim().slice(0, 20);
  if (!name || /^\d+$/.test(name)) return null;
  const hit = findItem(name);
  if (hit) name = hit.name;
  return {
    name,
    corner: hit?.corner ?? guessCorner(name),
    qty: qty > 0 ? Math.min(Math.round(qty * 10) / 10, 999) : 1,
    unit: unit ? normUnit(unit) : (hit?.unit ?? '개'),
    memo,
  };
}

/** 여러 줄 붙여넣기: 줄바꿈·쉼표·슬래시로 나눈다(숫자 사이 쉼표 "1,000"은 나누지 않음) */
export function parseMany(text: string, max = 50): Parsed[] {
  const parts = text
    .replace(/(\d),(\d{3})/g, '$1$2')
    .split(/[\n\r,，、;/|]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const out: Parsed[] = [];
  for (const p of parts) {
    const r = parseOne(p);
    if (r) out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

/** 수량 글자: 단위가 '개'면 숫자만("우유 2"), 아니면 붙여서("계란 1판") */
export function qtyText(qty: number, unit: string): string {
  const q = Number.isInteger(qty) ? String(qty) : String(Math.round(qty * 10) / 10);
  return unit === '개' ? q : `${q}${unit}`;
}
