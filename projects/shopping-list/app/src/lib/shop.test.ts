import { describe, expect, it } from 'vitest';
import { ALIASES, CORNERS, CORNER_IDS, ITEMS, STARTERS, choseong, findItem, guessCorner, isCorner, suggest } from './dict';
import { parseMany, parseOne, qtyText } from './parse';
import { addItems, allChecked, budgetOf, deleteTemplate, diffLine, emptyData, finishTrip, monthStats, moveCorner, normalizeOrder, prevMonthKey, progress, restore, saveTemplate, sections, toggleItem, topFavorites, updateItem, type Data, type Lite } from './store';
import { MAX_SHARE, decodeList, encodeList, listFromSearch, listText } from './link';
import { ART_KINDS, artSvg } from './art';

const add = (d: Data, text: string) => addItems(d, parseMany(text));

describe('품목 사전', () => {
  it('300개 이상, 이름 중복 없음, 코너·단위 유효', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length);
    for (const it of ITEMS) {
      expect(isCorner(it.corner)).toBe(true);
      expect(it.corner).not.toBe('etc');
      expect(it.unit.length).toBeGreaterThan(0);
      expect(it.name).not.toMatch(/\s/);
    }
  });
  it('코너는 10개 내외(기타 포함 13개 이하), 모든 코너에 품목이 있다', () => {
    expect(CORNERS.length).toBeLessThanOrEqual(13);
    for (const c of CORNER_IDS.filter((c) => c !== 'etc')) expect(ITEMS.filter((i) => i.corner === c).length).toBeGreaterThanOrEqual(15);
  });
  it('별칭·기본 품목은 사전에 있다', () => {
    for (const to of Object.values(ALIASES)) expect(findItem(to)).not.toBeNull();
    for (const s of STARTERS) expect(findItem(s)).not.toBeNull();
    expect(findItem('달걀')?.name).toBe('계란');
    expect(findItem('청양 고추')?.name).toBe('청양고추');
  });
});

describe('자동 완성·초성', () => {
  it('앞부분 일치가 먼저, 자주 산 것이 위로', () => {
    expect(suggest('우')[0].name).toBe('우유');
    expect(suggest('버섯').map((s) => s.name)[0]).toBe('버섯');
    expect(suggest('버섯').map((s) => s.name)).toContain('표고버섯');
    expect(suggest('우', { 우둔살: 5 })[0].name).toBe('우둔살');
    expect(suggest('')).toEqual([]);
  });
  it('초성·섞어 쓰기·별칭으로 찾는다', () => {
    expect(choseong('우유')).toBe('ㅇㅇ');
    expect(suggest('ㄱㄹ').map((s) => s.name)).toContain('계란');
    expect(suggest('ㅋㅊㅌ').map((s) => s.name)).toContain('키친타월');
    expect(suggest('콩ㄴ')[0].name).toBe('콩나물');
    expect(suggest('달걀').map((s) => s.name)).toContain('계란');
  });
  it('사전에 없는 내 품목도 나온다', () => {
    const r = suggest('수제', {}, [{ name: '수제그래놀라', corner: 'grain', unit: '봉' }]);
    expect(r.map((s) => s.name)).toContain('수제그래놀라');
    expect(r.find((s) => s.name === '수제그래놀라')?.mine).toBe(true);
  });
});

describe('여러 줄 파싱', () => {
  it('숫자·단위', () => {
    expect(parseOne('우유 2')).toMatchObject({ name: '우유', qty: 2, unit: '개', corner: 'dairy' });
    expect(parseOne('우유2개')).toMatchObject({ name: '우유', qty: 2, unit: '개' });
    expect(parseOne('쌀 10kg')).toMatchObject({ name: '쌀', qty: 10, unit: 'kg', corner: 'grain' });
    expect(parseOne('대파 x2')).toMatchObject({ name: '대파', qty: 2, unit: '단' });
    expect(parseOne('콩나물 1봉지')).toMatchObject({ name: '콩나물', qty: 1, unit: '봉' });
    expect(parseOne('두부')).toMatchObject({ name: '두부', qty: 1, unit: '모', corner: 'processed' });
  });
  it("한글 숫자 '한 판·두 개'", () => {
    expect(parseOne('계란 한 판')).toMatchObject({ name: '계란', qty: 1, unit: '판' });
    expect(parseOne('계란한판')).toMatchObject({ name: '계란', qty: 1, unit: '판' });
    expect(parseOne('사과 두 개')).toMatchObject({ name: '사과', qty: 2, unit: '개' });
    expect(parseOne('두부 세모')).toMatchObject({ name: '두부', qty: 3, unit: '모' });
    expect(parseOne('라면 다섯 봉지')).toMatchObject({ name: '라면', qty: 5, unit: '봉' });
    expect(parseOne('삼겹살 반 근')).toMatchObject({ name: '삼겹살', qty: 0.5, unit: '근' });
    expect(parseOne('달걀 열 개')).toMatchObject({ name: '계란', qty: 10, unit: '개' });
  });
  it('한 번에 여러 개: 쉼표·줄바꿈·글머리표·메모', () => {
    const r = parseMany('우유 2, 계란 한 판\n- 대파 1단\n• 두부 두 모 (부침용)\n\n3. 휴지');
    expect(r.map((x) => x.name)).toEqual(['우유', '계란', '대파', '두부', '휴지']);
    expect(r[3]).toMatchObject({ qty: 2, unit: '모', memo: '부침용' });
    expect(parseMany('생수 1,000 / 콜라 2').map((x) => x.name)).toEqual(['생수', '콜라']);
    expect(parseOne('   ')).toBeNull();
    expect(parseOne('123')).toBeNull();
  });
  it('사전에 없는 이름은 들어 있는 낱말로 코너를 짐작', () => {
    expect(guessCorner('저염 햄')).toBe('processed');
    expect(guessCorner('유기농 당근')).toBe('veg');
    expect(guessCorner('강아지 간식 츄르')).toBe('etc');
    expect(qtyText(2, '개')).toBe('2');
    expect(qtyText(1, '판')).toBe('1판');
  });
});

describe('목록·코너 정렬', () => {
  it('마트 동선 순으로 묶고, 담은 것은 코너 안에서 아래로', () => {
    let d = add(emptyData(), '휴지, 우유, 사과, 냉동만두, 대파, 양파');
    const ids = sections(d.items, d.order).map((s) => s.corner);
    expect(ids).toEqual(['fruit', 'veg', 'dairy', 'frozen', 'living']);
    const daepa = d.items.find((i) => i.name === '대파')!;
    d = toggleItem(d, daepa.id);
    const veg = sections(d.items, d.order).find((s) => s.corner === 'veg')!;
    expect(veg.items.map((i) => i.name)).toEqual(['양파', '대파']);
    expect(veg.done).toBe(1);
  });
  it('코너 순서 바꾸기·잘못된 순서 바로잡기', () => {
    const o = moveCorner(normalizeOrder([]), 'living', -1);
    expect(o.indexOf('living')).toBe(o.indexOf('frozen') - 1);
    expect(moveCorner(normalizeOrder([]), 'fruit', -1)[0]).toBe('fruit');
    const fixed = normalizeOrder(['frozen', 'frozen', 'nope', 'veg']);
    expect(fixed.slice(0, 2)).toEqual(['frozen', 'veg']);
    expect(fixed.length).toBe(CORNERS.length);
    const d = add(emptyData(), '우유, 냉동만두');
    expect(sections(d.items, ['frozen', 'dairy']).map((s) => s.corner)).toEqual(['frozen', 'dairy']);
  });
  it('같은 품목은 수량을 더하고 체크/해제·다 담음', () => {
    let d = add(emptyData(), '우유 2');
    d = add(d, '우유 1');
    expect(d.items.length).toBe(1);
    expect(d.items[0].qty).toBe(3);
    d = add(d, '계란 한 판');
    expect(allChecked(d.items)).toBe(false);
    for (const i of d.items) d = toggleItem(d, i.id);
    expect(allChecked(d.items)).toBe(true);
    expect(progress(d.items)).toEqual({ done: 2, total: 2 });
    d = toggleItem(d, d.items[0].id);
    expect(allChecked(d.items)).toBe(false);
    expect(allChecked([])).toBe(false);
  });
});

describe('예산·지난 가격', () => {
  it('예상 합계 = 1개당 가격 × 수량, 담은 것 합계·예산 넘침', () => {
    let d = add(emptyData(), '우유 2, 계란 1판, 대파');
    const [milk, egg] = d.items;
    d = updateItem(d, milk.id, { price: 2980 });
    d = updateItem(d, egg.id, { price: 7480 });
    d = toggleItem(d, milk.id);
    const b = budgetOf(d.items, 10000);
    expect(b.expected).toBe(2980 * 2 + 7480);
    expect(b.inCart).toBe(5960);
    expect(b.priced).toBe(2);
    expect(b.unpriced).toBe(1);
    expect(b.over).toBe(13440 - 10000);
    expect(budgetOf(d.items, 0).ratio).toBe(0);
  });
  it('가격을 넣으면 기억했다가 다음에 담을 때 채운다', () => {
    let d = add(emptyData(), '두부');
    d = updateItem(d, d.items[0].id, { price: 1500 });
    expect(d.prices['두부']).toBe(1500);
    d = toggleItem(d, d.items[0].id);
    d = finishTrip(d, '2026-11-20', 1500);
    expect(d.items.length).toBe(0);
    d = add(d, '두부 2');
    expect(d.items[0].price).toBe(1500);
    expect(budgetOf(d.items, 0).expected).toBe(3000);
  });
});

describe('장보기 끝·단골·템플릿·월 집계', () => {
  it('담은 것만 기록하고 안 담은 것은 남긴다, 단골 Top 10·지난 목록', () => {
    let d = add(emptyData(), '우유, 계란, 대파');
    d = toggleItem(d, d.items[0].id);
    d = toggleItem(d, d.items[1].id);
    d = finishTrip(d, '2026-11-10', 12000);
    expect(d.items.map((i) => i.name)).toEqual(['대파']);
    expect(d.last.map((i) => i.name)).toEqual(['우유', '계란']);
    expect(d.trips[0]).toMatchObject({ day: '2026-11-10', amount: 12000, count: 2 });
    d = add(d, '우유');
    d = toggleItem(d, d.items.find((i) => i.name === '우유')!.id);
    d = finishTrip(d, '2026-11-12', 3000);
    expect(topFavorites(d.freq)[0]).toEqual({ name: '우유', count: 2 });
    expect(topFavorites({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10, k: 11 }).length).toBe(10);
    expect(finishTrip(emptyData(), '2026-11-12', 1000).trips.length).toBe(0);
  });
  it('템플릿 저장·덮어쓰기·삭제', () => {
    let d = add(emptyData(), '배추 10포기, 무 5, 고춧가루');
    d = saveTemplate(d, '김장', d.items);
    expect(d.templates[0].items.length).toBe(3);
    d = saveTemplate(d, '김장', d.items.slice(0, 1));
    expect(d.templates.length).toBe(1);
    expect(d.templates[0].items.length).toBe(1);
    d = saveTemplate(d, '  ', d.items);
    expect(d.templates.length).toBe(1);
    d = deleteTemplate(d, d.templates[0].id);
    expect(d.templates.length).toBe(0);
  });
  it('이번 달 n회·n원·지난달보다 n원, 많이 산 코너', () => {
    const trips = [
      { day: '2026-10-05', amount: 50000, count: 3, corners: { veg: 3 }, names: ['대파'] },
      { day: '2026-11-03', amount: 30000, count: 4, corners: { veg: 1, dairy: 3 }, names: ['우유', '대파'] },
      { day: '2026-11-21', amount: 12000, count: 2, corners: { dairy: 2 }, names: ['우유'] },
    ];
    const s = monthStats(trips, '2026-11-30');
    expect(s).toMatchObject({ month: 11, count: 2, total: 42000, items: 6, prevTotal: 50000, diff: -8000 });
    expect(s.corners[0]).toMatchObject({ corner: 'dairy', n: 5 });
    expect(s.top[0]).toBe('우유');
    expect(diffLine(s.diff)).toBe('지난달보다 8,000원 덜 썼어요');
    expect(monthStats(trips, '2026-10-30').diff).toBeNull();
    expect(prevMonthKey('2027-01')).toBe('2026-12');
  });
});

describe('가족에게 보내기 링크', () => {
  it('인코딩 → 디코딩이 같고, 사전 밖 이름·소수 수량·다른 단위도', () => {
    const list: Lite[] = [
      { name: '우유', corner: 'dairy', qty: 2, unit: '개' },
      { name: '계란', corner: 'dairy', qty: 1, unit: '판' },
      { name: '삼겹살', corner: 'meat', qty: 0.5, unit: '근' },
      { name: '사과', corner: 'fruit', qty: 3, unit: 'kg' },
      { name: '수제 그래놀라', corner: 'grain', qty: 1, unit: '봉' },
    ];
    const code = encodeList(list);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = decodeList(code);
    expect(back.slice(0, 4)).toEqual(list.slice(0, 4));
    expect(back[4]).toMatchObject({ name: '수제그래놀라', qty: 1, unit: '봉', corner: 'grain' });
    expect(listFromSearch(`?l=${code}&x=1`).length).toBe(5);
    expect(listText(list.slice(0, 2))).toBe('우유 2 / 계란 1판');
  });
  it('30개까지만, 깨진 값은 빈 목록', () => {
    const many: Lite[] = ITEMS.slice(0, 40).map((i) => ({ name: i.name, corner: i.corner, qty: 1, unit: i.unit }));
    const code = encodeList(many);
    expect(decodeList(code).length).toBe(MAX_SHARE);
    expect(code.length).toBeLessThan(200);
    expect(decodeList('')).toEqual([]);
    expect(decodeList('!!!')).toEqual([]);
    expect(decodeList('zzzz')).toEqual([]);
    expect(listFromSearch('?l=')).toEqual([]);
    expect(listFromSearch('')).toEqual([]);
  });
});

describe('저장 복원·그림', () => {
  it('저장한 값을 그대로 복원, 깨진 값은 버린다', () => {
    let d = add(emptyData(), '우유 2, 계란 한 판');
    d = updateItem(d, d.items[0].id, { price: 2980, memo: '저지방' });
    d = toggleItem(d, d.items[0].id);
    d = saveTemplate({ ...d, onboarded: true, budget: 50000, order: moveCorner(d.order, 'dairy', -1) }, '주말', d.items);
    d = finishTrip(d, '2026-11-29', 9000);
    const r = restore(JSON.stringify(d));
    expect(r).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    const bad = restore(JSON.stringify({ items: [{ name: '', qty: 1 }, { name: '콜라', corner: 'zzz', qty: -3, price: 'x' }], trips: [{ day: 'oops' }], order: 'x' }));
    expect(bad.items).toHaveLength(1);
    expect(bad.items[0]).toMatchObject({ name: '콜라', corner: 'etc', qty: 0.5, price: 0 });
    expect(bad.trips).toEqual([]);
    expect(bad.order.length).toBe(CORNERS.length);
  });
  it('그림 SVG에 글자가 없다', () => {
    for (const k of ART_KINDS) {
      const s = artSvg(k);
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text/);
      // 한 태그에 같은 속성이 두 번 있으면 그림이 깨진다
      for (const tag of s.match(/<[a-z]+\s[^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)="/g)].map((m) => m[1]);
        expect(new Set(names).size, `${k}: ${tag}`).toBe(names.length);
      }
    }
  });
});
