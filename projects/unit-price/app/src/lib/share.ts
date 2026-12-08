// 공유할 결과 글. 상품 이름(사용자가 넣은 것)·가격·양·기준당 값만 담는다.
import { compare, labelOf, type ItemInput } from './compare';
import { won } from './num';
import type { Family } from './units';

export const APP_TITLE = '단가 비교 계산기';
export const DISCLAIMER = '입력한 값으로 계산한 결과예요.';

export function shareText(items: ItemInput[], bases: Partial<Record<Family, string>>, link = ''): string {
  const r = compare(items, bases);
  if (r.kind !== 'ok') return '';
  const lines: string[] = [`단가 비교 결과 (${r.base.label}당)`, ''];
  for (const row of r.rows) {
    const tail = row.cheapest ? (r.allSame ? '모두 같아요' : '가장 싸요') : `가장 싼 것보다 ${won(row.more)} 더`;
    lines.push(`${row.place}. ${row.label}: ${r.base.label}당 ${won(row.per)} (${tail})`);
    lines.push(`   ${row.detail}`);
  }
  lines.push('', `→ ${r.sentence.text}`);
  // 빈 칸으로 빠진 상품이 있으면 알려 준다
  const left = items.filter((it, i) => !r.rows.some((x) => x.index === i) && (it.price.trim() || it.amount.trim())).map((it) => labelOf(it, items.indexOf(it)));
  if (left.length) lines.push(`(${left.join('·')}: 값이 비어 있거나 잘못돼 빼고 비교했어요)`);
  lines.push('', DISCLAIMER, `— ${APP_TITLE}`);
  if (link) lines.push(link);
  return lines.join('\n');
}
