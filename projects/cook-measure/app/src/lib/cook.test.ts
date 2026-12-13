import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { INGREDIENT, INGREDIENTS, UNIT, UNITS } from './ingredients';
import { amountError, biggerHint, convert, convertAll, formatAmount, parseAmount, unitFromText } from './convert';
import { EXAMPLE_RECIPE, factorText, parseLine, scaleLine, scaleText, scaledShare } from './scale';
import { MAX_FAVS, addFav, emptyData, removeFav, restore, serialize } from './store';

const ing = (id: string) => INGREDIENT[id];

describe('기준표', () => {
  it('한국 표준 계량: 1컵 200ml, 1큰술 15ml, 1작은술 5ml, 종이컵 약 180ml', () => {
    expect(UNIT.cup.size).toBe(200);
    expect(UNIT.tbsp.size).toBe(15);
    expect(UNIT.tsp.size).toBe(5);
    expect(UNIT.paper.size).toBe(180);
    expect(UNIT.paper.rough).toBe(true);
    expect(UNIT.spoon.rough).toBe(true);
  });
  it('재료 밀도는 상식 범위(0.3~1.6 g/ml), 이름·id는 겹치지 않는다', () => {
    for (const i of INGREDIENTS) {
      expect(i.density).toBeGreaterThan(0.3);
      expect(i.density).toBeLessThan(1.6);
    }
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    expect(new Set(INGREDIENTS.map((i) => i.name)).size).toBe(INGREDIENTS.length);
    expect(new Set(UNITS.map((u) => u.label)).size).toBe(UNITS.length);
  });
  it('요청한 재료가 모두 있다', () => {
    const names = INGREDIENTS.map((i) => i.name);
    for (const n of ['물', '설탕', '소금', '밀가루', '간장', '식용유', '쌀', '고춧가루']) expect(names).toContain(n);
  });
});

describe('양 읽기', () => {
  it.each([
    ['2', 2],
    ['1.5', 1.5],
    ['1,5', 1.5],
    ['.5', 0.5],
    ['1/2', 0.5],
    ['1 1/2', 1.5],
    ['1과 1/2', 1.5],
    ['2와 1/2', 2.5],
    ['1과1/3', 1 + 1 / 3],
    ['½', 0.5],
    ['1½', 1.5],
    ['¾', 0.75],
    ['２', 2],
    [' 3 ', 3],
  ])('%s → %f', (s, n) => {
    expect(parseAmount(s)).toBeCloseTo(n, 6);
  });
  it.each(['', '두', 'abc', '1/0', '1..2', '-1', '1/2/3'])('못 읽음: "%s"', (s) => {
    expect(parseAmount(s)).toBeNull();
  });
  it('입력 오류 문장', () => {
    expect(amountError('')).toMatch('양을');
    expect(amountError('abc')).toMatch('숫자로');
    expect(amountError('0')).toMatch('0보다');
    expect(amountError('1000000')).toMatch('너무');
    expect(amountError('1/2')).toBeNull();
  });
});

describe('단위 바꾸기', () => {
  it('부피끼리는 재료와 상관없다: 1컵 = 13과 1/3큰술 = 40작은술 = 200ml', () => {
    expect(convert(1, 'cup', 'tbsp', ing('sugar'))).toBeCloseTo(200 / 15);
    expect(convert(1, 'cup', 'tsp', ing('flour'))).toBeCloseTo(40);
    expect(convert(1, 'cup', 'ml', ing('salt'))).toBe(200);
    expect(convert(1, 'tbsp', 'tsp', ing('water'))).toBe(3);
    expect(convert(1, 'paper', 'cup', ing('water'))).toBeCloseTo(0.9);
    expect(convert(2, 'l', 'cup', ing('water'))).toBe(10);
  });
  it('부피 → 무게(대략): 물 1컵 200g, 설탕 1컵 170g, 밀가루 1컵 106g, 소금 1큰술 18g, 간장 1큰술 17.25g', () => {
    expect(convert(1, 'cup', 'g', ing('water'))).toBe(200);
    expect(convert(1, 'cup', 'g', ing('sugar'))).toBeCloseTo(170);
    expect(convert(1, 'cup', 'g', ing('flour'))).toBeCloseTo(106);
    expect(convert(1, 'tbsp', 'g', ing('salt'))).toBeCloseTo(18);
    expect(convert(1, 'tbsp', 'g', ing('soy'))).toBeCloseTo(17.25);
    expect(convert(1, 'tbsp', 'g', ing('chili'))).toBeCloseTo(6.75);
    expect(convert(1, 'cup', 'g', ing('rice'))).toBeCloseTo(160);
    expect(convert(1, 'tbsp', 'g', ing('oil'))).toBeCloseTo(13.8);
  });
  it('무게 → 부피: 설탕 100g ≈ 117.6ml, 쌀 1kg = 6과 1/4컵', () => {
    expect(convert(100, 'g', 'ml', ing('sugar'))).toBeCloseTo(117.647, 2);
    expect(convert(1, 'kg', 'cup', ing('rice'))).toBeCloseTo(6.25);
  });
  it('왕복하면 원래 값', () => {
    for (const i of INGREDIENTS)
      for (const a of UNITS)
        for (const b of UNITS) {
          const there = convert(3, a.id, b.id, i);
          expect(convert(there, b.id, a.id, i)).toBeCloseTo(3, 9);
        }
  });
  it('결과 표: 고른 단위는 빼고, 부피↔무게와 종이컵·밥숟가락은 대략 표시', () => {
    const rows = convertAll(1, 'cup', 'sugar');
    expect(rows.find((r) => r.unit.id === 'cup')).toBeUndefined();
    const g = rows.find((r) => r.unit.id === 'g')!;
    expect(g.text).toBe('170');
    expect(g.approx).toBe(true);
    expect(rows.find((r) => r.unit.id === 'tbsp')!.text).toBe('13과 1/3');
    expect(rows.find((r) => r.unit.id === 'ml')!.approx).toBe(false);
    expect(rows.find((r) => r.unit.id === 'paper')!.approx).toBe(true);
    expect(rows.find((r) => r.unit.id === 'kg')).toBeUndefined(); // 1kg 미만은 숨김
  });
  it('모르는 재료 id는 물로', () => {
    expect(convertAll(1, 'cup', 'nope').find((r) => r.unit.id === 'g')!.text).toBe('200');
  });
  it('큰 단위 도움말', () => {
    expect(biggerHint(3, 'tsp')).toBe('= 1큰술');
    expect(biggerHint(4, 'tbsp')).toBe('= 약 1/3컵');
    expect(biggerHint(8, 'tbsp')).toBe('= 약 2/3컵');
    expect(biggerHint(1, 'tbsp')).toBeNull();
    expect(biggerHint(1, 'cup')).toBeNull();
  });
});

describe('숫자 글', () => {
  const frac = { fraction: true };
  const plain = { fraction: false };
  it.each([
    [0.5, '1/2'],
    [0.25, '1/4'],
    [1 / 3, '1/3'],
    [0.66, '2/3'],
    [1.5, '1과 1/2'],
    [2, '2'],
    [2.98, '3'],
    [13.333, '13과 1/3'],
    [0.1, '0.1'],
    [25.4, '25'],
  ])('분수 %f → %s', (n, t) => {
    expect(formatAmount(n, frac).text).toBe(t);
  });
  it('분수 반올림 차이가 크면 approx', () => {
    expect(formatAmount(1.4, frac).approx).toBe(true); // 1과 1/3로 보임
    expect(formatAmount(1.5, frac).approx).toBe(false);
  });
  it.each([
    [170, '170'],
    [1234.4, '1,234'],
    [6.75, '6.8'],
    [0.456, '0.46'],
    [17.25, '17'],
  ])('g·ml %f → %s', (n, t) => {
    expect(formatAmount(n, plain).text).toBe(t);
  });
  it('0·이상한 값', () => {
    expect(formatAmount(0, frac).text).toBe('0');
    expect(formatAmount(Number.NaN, plain).text).toBe('0');
  });
  it('단위 글자 읽기', () => {
    expect(unitFromText('큰술')).toBe('tbsp');
    expect(unitFromText('T')).toBe('tbsp');
    expect(unitFromText('t')).toBe('tsp');
    expect(unitFromText('작은술')).toBe('tsp');
    expect(unitFromText('종이컵')).toBe('paper');
    expect(unitFromText('컵')).toBe('cup');
    expect(unitFromText('숟가락')).toBe('spoon');
    expect(unitFromText('ml')).toBe('ml');
    expect(unitFromText('g')).toBe('g');
    expect(unitFromText('개')).toBeNull();
  });
});

describe('인분 조절', () => {
  it('줄 읽기', () => {
    expect(parseLine('간장 2큰술')).toMatchObject({ name: '간장', amount: 2, unit: '큰술' });
    expect(parseLine('물 2와 1/2컵')).toMatchObject({ name: '물', amount: 2.5, unit: '컵' });
    expect(parseLine('두부 1/2모')).toMatchObject({ name: '두부', amount: 0.5, unit: '모' });
    expect(parseLine('돼지고기 150g')).toMatchObject({ name: '돼지고기', amount: 150, unit: 'g' });
    expect(parseLine('설탕 1~2큰술')).toMatchObject({ name: '설탕', amount: 1, amount2: 2, unit: '큰술' });
    expect(parseLine('- 다진 마늘: 1 1/2 큰술')).toMatchObject({ name: '다진 마늘', amount: 1.5, unit: '큰술' });
    expect(parseLine('소금 약간')).toMatchObject({ name: '소금 약간', amount: null });
    expect(parseLine('계란 ２개')).toMatchObject({ name: '계란', amount: 2, unit: '개' });
  });
  it('2인분 → 4인분은 두 배', () => {
    const r = scaleText('간장 2큰술\n물 2와 1/2컵\n두부 1/2모\n돼지고기 150g\n소금 약간', 2, 4);
    expect(r.map((l) => l.text)).toEqual(['간장 4큰술', '물 5컵', '두부 1모', '돼지고기 300g', '소금 약간']);
  });
  it('4인분 → 1인분, 분수로 정리', () => {
    const r = scaleText('설탕 3큰술\n물 3컵\n계란 3개\n고춧가루 2큰술', 4, 1);
    expect(r.map((l) => l.text)).toEqual(['설탕 3/4큰술', '물 3/4컵', '계란 약 1개', '고춧가루 1/2큰술']);
  });
  it('3인분 → 2인분 범위·셀 수 있는 단위', () => {
    const r = scaleText('설탕 1~2큰술\n양파 1개', 3, 2);
    expect(r[0].text).toBe('설탕 2/3~1과 1/3큰술');
    expect(r[1].text).toBe('양파 약 1/2개');
  });
  it('반올림이 크면 "약"을 붙인다', () => {
    expect(scaleLine(parseLine('물 1컵'), 1.4).text).toBe('물 약 1과 1/3컵');
    expect(scaleLine(parseLine('물 500ml'), 1 / 3).text).toBe('물 167ml');
  });
  it('같은 인분이면 그대로', () => {
    const l = scaleLine(parseLine('간장 2큰술'), 1);
    expect(l.text).toBe('간장 2큰술');
    expect(l.changed).toBe(false);
  });
  it('빈 줄은 빼고 40줄까지', () => {
    expect(scaleText('\n\n간장 1큰술\n\n', 1, 2)).toHaveLength(1);
    expect(scaleText(Array(60).fill('물 1컵').join('\n'), 1, 2)).toHaveLength(40);
  });
  it('예시 김치찌개 2 → 3인분', () => {
    const r = scaleText(EXAMPLE_RECIPE.text, 2, 3).map((l) => l.text);
    expect(r).toContain('김치 3컵');
    expect(r).toContain('돼지고기 225g');
    expect(r).toContain('물 3과 3/4컵');
    expect(r).toContain('고춧가루 1과 1/2큰술');
    expect(r).toContain('소금 약간');
  });
  it('배수·공유 글', () => {
    expect(factorText(2, 3)).toBe('1.5배');
    expect(factorText(3, 1)).toBe('0.33배');
    const s = scaledShare('김치찌개', 2, 4, scaleText('간장 2큰술', 2, 4), '요리 계량 변환기');
    expect(s).toContain('김치찌개 2인분 → 4인분 (2배)');
    expect(s).toContain('· 간장 4큰술');
    expect(s).toContain('대략');
  });
});

describe('저장', () => {
  it('빈 값·깨진 값', () => {
    expect(restore(null).data).toEqual(emptyData());
    const bad = restore('{oops');
    expect(bad.data).toEqual(emptyData());
    expect(bad.keep).toBe('{oops');
    expect(restore('{"v":9}').keep).toBe('{"v":9}');
  });
  it('저장 → 복원은 같다', () => {
    let d = emptyData();
    d = addFav(d, { ing: 'soy', amount: '2', unit: 'tbsp' }, 'a', 1);
    d = { ...d, recipe: { title: '찌개', from: 3, to: 5, text: '물 1컵' }, introDone: true };
    expect(restore(serialize(d)).data).toEqual(d);
  });
  it('잘못된 항목은 버린다', () => {
    const raw = JSON.stringify({ v: 1, last: { ing: 'x', amount: '1', unit: 'cup' }, favs: [{ id: 'a', ing: 'salt', amount: '1', unit: 'zz' }, { id: 'b', ing: 'salt', amount: '1', unit: 'tsp' }], recipe: { from: 0, to: 999, text: 5 } });
    const d = restore(raw).data;
    expect(d.last).toEqual(emptyData().last);
    expect(d.favs.map((f) => f.id)).toEqual(['b']);
    expect(d.recipe).toEqual({ title: '', from: 2, to: 4, text: '' });
  });
  it('즐겨찾기: 같은 것은 맨 위로, 30개까지, 지우기', () => {
    let d = emptyData();
    for (let i = 0; i < 35; i++) d = addFav(d, { ing: 'water', amount: String(i + 1), unit: 'cup' }, `id${i}`, i);
    expect(d.favs).toHaveLength(MAX_FAVS);
    d = addFav(d, { ing: 'water', amount: '20', unit: 'cup' }, 'again', 99);
    expect(d.favs[0].id).toBe('again');
    expect(d.favs).toHaveLength(MAX_FAVS);
    d = removeFav(d, 'again');
    expect(d.favs.some((f) => f.amount === '20')).toBe(false);
  });
});

describe('정책 문구 검사(소스 전체)', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|css)$/.test(f) && !f.endsWith('.test.ts')) files.push(p);
    }
  };
  walk(join(__dirname, '..'));
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  it('건강·의학 효능, 상품 홍보, 가격·할인 말이 없다', () => {
    for (const w of ['칼로리', '다이어트', '효능', '질병', '치료', '최저가', '할인', '쿠팡', '구매', '단가', '광고', '당뇨', '혈압']) expect(all).not.toContain(w);
  });
  it('외부 주소·서버 전송이 없다', () => {
    expect(all).not.toMatch(/fetch\(|XMLHttpRequest|https?:\/\//);
  });
  it('대략 고지가 있다', () => {
    expect(all).toContain('대략');
  });
});
