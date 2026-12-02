// 문구 결 점검: 같은 틀·같은 낱말이 얼마나 되풀이되는지.
// projects/daily-fortune 에서 `app/node_modules/.bin/vite-node tools/style.ts`
import { TOTAL, TONES } from '../app/src/lib/content/total.ts';
import { FIELDS, FIELD_IDS } from '../app/src/lib/content/fields.ts';
import { ADVICE } from '../app/src/lib/content/extras.ts';

const pct = (a: number, b: number) => `${a}/${b} (${Math.round((a / b) * 100)}%)`;
function report(name: string, pool: string[]) {
  const first = pool.map((s) => s.slice(0, s.indexOf('. ') + 1));
  const rest = pool.map((s) => s.slice(s.indexOf('. ') + 2));
  console.log(`\n[${name}] ${pool.length}줄`);
  console.log('  첫 문장이 "~날이에요."', pct(first.filter((s) => s.endsWith('날이에요.')).length, pool.length));
  console.log('  둘째 문장이 "~보세요."', pct(rest.filter((s) => s.endsWith('보세요.')).length, pool.length));
  const words = new Map<string, number>();
  for (const s of pool) for (const w of new Set(s.replace(/[.,'?!]/g, '').split(' '))) words.set(w, (words.get(w) ?? 0) + 1);
  const top = [...words].filter(([w]) => w.length > 1).sort((a, b) => b[1] - a[1]).slice(0, 14);
  console.log('  많이 나온 낱말', top.map(([w, n]) => `${w}${n}`).join(' '));
}
for (const t of TONES) report(`총운 ${t}`, TOTAL[t]);
for (const f of FIELD_IDS) report(`분야 ${f}`, FIELDS[f]);
console.log('\n[조언]', ADVICE.length, '줄');
