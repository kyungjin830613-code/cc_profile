// 기기 안 저장(토스 Storage, 밖은 localStorage). 서버에는 아무것도 보내지 않는다.
// 받은 스노우볼·보낸 스노우볼(각 최대 60개, 최근 것부터), 첫 안내 여부, 마지막으로 쓴 내 이름.
import { MAX_FROM, decodeCard, encodeCard, tidy, type CardData } from './codec';

export const STORE_KEY = 'snowball-card.v1';
export const SHELF_MAX = 60;

export type Saved = CardData & { code: string; at: number };
export type Data = { onboarded: boolean; received: Saved[]; sent: Saved[]; myName: string; motionAsked: boolean };

export const emptyData = (): Data => ({ onboarded: false, received: [], sent: [], myName: '', motionAsked: false });

/** 같은 카드(코드)는 한 번만, 최근 것이 앞 */
export function addTo(list: Saved[], card: CardData, at: number): Saved[] {
  const code = encodeCard(card);
  const rest = list.filter((s) => s.code !== code);
  return [{ ...card, code, at }, ...rest].slice(0, SHELF_MAX);
}

export function serialize(d: Data): string {
  const pack = (l: Saved[]) => l.map((s) => [s.code, s.at]);
  return JSON.stringify({ v: 1, o: d.onboarded, r: pack(d.received), s: pack(d.sent), n: d.myName, m: d.motionAsked });
}

/** 깨진 값은 버리고, 코드는 다시 해독해서 검사한 것만 살린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object') return d;
    const unpack = (v: unknown): Saved[] => {
      if (!Array.isArray(v)) return [];
      const out: Saved[] = [];
      for (const it of v) {
        if (!Array.isArray(it) || typeof it[0] !== 'string' || typeof it[1] !== 'number') continue;
        const r = decodeCard(it[0]);
        if (r.ok && !out.some((s) => s.code === it[0])) out.push({ ...r.card, code: it[0], at: it[1] });
      }
      return out.slice(0, SHELF_MAX);
    };
    d.onboarded = j.o === true;
    d.received = unpack(j.r);
    d.sent = unpack(j.s);
    d.myName = typeof j.n === 'string' ? tidy({ scene: 0, to: '', msg: '', from: Array.from(j.n).slice(0, MAX_FROM).join('') }).from : '';
    d.motionAsked = j.m === true;
  } catch {
    /* 처음 상태로 */
  }
  return d;
}

/** 받은 카드에 답장할 때 채울 값: 받는 사람 = 보낸 사람 이름, 보내는 사람 = 내가 받은 호칭이 아니라 내 이름(저장된 것) */
export function replyDraft(received: CardData, myName: string): CardData {
  return { scene: received.scene, to: received.from.trim(), msg: '', from: myName };
}
