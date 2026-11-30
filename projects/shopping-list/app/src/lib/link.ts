// 가족에게 보내는 목록 링크. 품목 이름·수량·단위만(가격·메모·기록 없음), 최대 30개.
// 사전 품목은 사전 번호(36진수)로 줄여 쓰고, 사전에 없는 이름만 글자로 넣은 뒤 base64url로 감싼다.
// 한 칸 형식: <번호 | ~이름>[.수량][:단위]  (수량 1·사전 기본 단위면 생략), 칸 사이는 ','
import { ITEMS, dictIndex, guessCorner } from './dict';
import type { Lite } from './store';
import { qtyText } from './parse';

export const MAX_SHARE = 30;
export const PARAM = 'l';

function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s: string): string {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const clean = (s: string) => s.replace(/[,.:~\s]/g, '').slice(0, 20);

export function encodeList(items: Lite[]): string {
  const parts = items.slice(0, MAX_SHARE).map((it) => {
    const i = dictIndex(it.name);
    const head = i >= 0 ? i.toString(36) : `~${clean(it.name)}`;
    const q = it.qty !== 1 ? `.${String(it.qty).replace('.', '_')}` : '';
    const u = i >= 0 && ITEMS[i].unit === it.unit ? '' : `:${clean(it.unit)}`;
    return head + q + u;
  });
  return b64urlEncode(parts.join(','));
}

/** 깨진 값·모르는 번호는 조용히 버리고, 30개까지만 */
export function decodeList(code: string): Lite[] {
  if (!code || code.length > 2000 || !/^[A-Za-z0-9_-]+$/.test(code)) return [];
  let text: string;
  try {
    text = b64urlDecode(code);
  } catch {
    return [];
  }
  const out: Lite[] = [];
  for (const part of text.split(',')) {
    if (out.length >= MAX_SHARE) break;
    const m = part.match(/^(~[^.:]{1,20}|[0-9a-z]{1,3})(?:\.([0-9]{1,3}(?:_[0-9])?))?(?::([^.:]{1,4}))?$/);
    if (!m) continue;
    const qty = m[2] ? Number(m[2].replace('_', '.')) : 1;
    if (!(qty > 0 && qty <= 999)) continue;
    if (m[1].startsWith('~')) {
      const name = m[1].slice(1);
      out.push({ name, corner: guessCorner(name), qty, unit: m[3] ?? '개' });
    } else {
      const it = ITEMS[parseInt(m[1], 36)];
      if (!it) continue;
      out.push({ name: it.name, corner: it.corner, qty, unit: m[3] ?? it.unit });
    }
  }
  return out;
}

/** 주소의 ?l=… 에서 목록을 꺼낸다 */
export function listFromSearch(search: string): Lite[] {
  try {
    return decodeList(new URLSearchParams(search).get(PARAM) ?? '');
  } catch {
    return [];
  }
}

/** "우유 2 / 계란 1판 / 대파 1단" */
export const listText = (items: Lite[]) => items.map((i) => `${i.name} ${qtyText(i.qty, i.unit)}`).join(' / ');
