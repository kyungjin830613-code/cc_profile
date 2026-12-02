// 문구 풀 크기·중복 확인: projects/daily-fortune 에서 `app/node_modules/.bin/vite-node tools/count.ts`
import { TOTAL } from '../app/src/lib/content/total.ts';
import { FIELDS } from '../app/src/lib/content/fields.ts';
import { ADVICE, LUCKY_THINGS, TIME_TIPS } from '../app/src/lib/content/extras.ts';

for (const [k, v] of Object.entries(TOTAL)) console.log('총운', k, v.length, '중복없음', new Set(v).size === v.length);
for (const [k, v] of Object.entries(FIELDS)) console.log('분야', k, v.length, '중복없음', new Set(v).size === v.length);
console.log('조언', ADVICE.length, new Set(ADVICE).size === ADVICE.length);
console.log('행운 물건', LUCKY_THINGS.length, '시간대 문구', Object.values(TIME_TIPS).flat().length);
