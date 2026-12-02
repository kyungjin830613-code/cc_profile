// 같은 날 친구끼리 비교: 서로 다른 띠·별자리끼리 문구가 얼마나 겹치는지, 30일 비반복이 모든 칸에서 지켜지는지.
// projects/daily-fortune 에서 `app/node_modules/.bin/vite-node tools/compare.ts`
import { addDays } from '../app/src/lib/dates.ts';
import { fortuneOf, subjectOf } from '../app/src/lib/fortune.ts';
import { FIELD_IDS } from '../app/src/lib/content/fields.ts';

const start = '2026-12-01';
const days = Array.from({ length: 365 }, (_, i) => addDays(start, i));
// 친구 무리처럼 1985~1996년생 12명(띠 12개), 별자리 12개
const ttiPeople = Array.from({ length: 12 }, (_, i) => subjectOf(`${1985 + i}-06-15`, 'tti'));
const starPeople = Array.from({ length: 12 }, (_, i) => subjectOf(`1990-${String(i + 1).padStart(2, '0')}-10`, 'star'));
type F = ReturnType<typeof fortuneOf>;
const slots = ['total', 'advice', 'thing', ...FIELD_IDS] as const;
const pick = (f: F, s: (typeof slots)[number]) => (s === 'total' || s === 'advice' || s === 'thing' ? f[s] : f.fields[s]);

for (const [name, people] of [
  ['띠 12명', ttiPeople],
  ['별자리 12개', starPeople],
] as const) {
  const same: Record<string, number> = {};
  let pairs = 0;
  let allDiff = 0;
  for (const d of days) {
    const fs = people.map((p) => fortuneOf(p, d));
    if (new Set(fs.map((f) => f.total)).size === fs.length) allDiff++;
    for (let a = 0; a < fs.length; a++)
      for (let b = a + 1; b < fs.length; b++) {
        pairs++;
        for (const s of slots) if (pick(fs[a], s) === pick(fs[b], s)) same[s] = (same[s] ?? 0) + 1;
      }
  }
  console.log(name, '짝', pairs, '같은 문구 비율', Object.fromEntries(Object.entries(same).map(([k, v]) => [k, ((v / pairs) * 100).toFixed(2) + '%'])), '12명 총운이 모두 다른 날', `${allDiff}/${days.length}`);
}

let bad = 0;
for (const p of [...ttiPeople, ...starPeople]) {
  const seq = days.map((d) => fortuneOf(p, d));
  for (const s of slots)
    for (let i = 0; i + 30 <= seq.length; i++) if (new Set(seq.slice(i, i + 30).map((f) => pick(f, s))).size !== 30) bad++;
}
console.log('30일 창 가운데 반복 있는 창(총운·조언·물건·분야 4개)', bad);
