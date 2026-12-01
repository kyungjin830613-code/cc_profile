import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGE_NOTE, SIZE_HINT, ageTable, ageText, birthFromAge, birthdayIn, ddayText, humanAge, monthsBetween, nextBirthday, nextMilestone, togetherDays } from './age';
import { addDays, weekOf } from './date';
import {
  MAX_PETS, addEntry, addEvent, addFamily, addPet, currentPet, emptyData, entriesOf, eventRows, isDone, itemsFor, removeEntry, removePet, restore, setWeight, streak, summarize, switchPet,
  toggleItem, updatePet, weekSummary, weightSeries, type Data, type PetInput,
} from './store';
import { ICONS, petSvg, pawSvg } from './art';
import { BANNED, NOTICE, findBanned } from './banned';

const TODAY = '2026-11-30'; // 월요일
const dogIn = (over: Partial<PetInput> = {}): PetInput => ({ name: '보리', kind: 'dog', size: 'small', birth: '2021-04-10', birthKnown: true, since: '2021-06-01', color: 0, ...over });
const catIn = (over: Partial<PetInput> = {}): PetInput => ({ name: '나비', kind: 'cat', birth: '2019-08-15', birthKnown: true, since: '2019-10-01', color: 2, ...over });
const withPets = (): Data => addPet(addPet(emptyData(), { ...dogIn(), id: 'dog1' }), { ...catIn(), id: 'cat1' });

describe('사람 나이 환산', () => {
  it('강아지는 첫해 15세·둘째 해 24세, 그 뒤 크기별로 소형 4·중형 5·대형 6세씩', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      expect(humanAge('dog', size, 12)).toBe(15);
      expect(humanAge('dog', size, 24)).toBe(24);
    }
    expect(humanAge('dog', 'small', 36)).toBe(28);
    expect(humanAge('dog', 'medium', 36)).toBe(29);
    expect(humanAge('dog', 'large', 36)).toBe(30);
    expect(humanAge('dog', 'small', 60)).toBe(36);
    expect(humanAge('dog', 'medium', 60)).toBe(39);
    expect(humanAge('dog', 'large', 60)).toBe(42);
    expect(humanAge('dog', 'large', 120)).toBe(72);
  });
  it('한 살 전·두 살 전은 사이를 고르게 나눈다(내림)', () => {
    expect(humanAge('dog', 'small', 0)).toBe(0);
    expect(humanAge('dog', 'small', 6)).toBe(7);
    expect(humanAge('cat', undefined, 18)).toBe(19);
    expect(humanAge('dog', 'large', 30)).toBe(27);
  });
  it('고양이는 첫해 15세·둘째 해 24세, 그 뒤 4세씩. 기타 동물은 환산하지 않는다', () => {
    expect(humanAge('cat', undefined, 12)).toBe(15);
    expect(humanAge('cat', undefined, 36)).toBe(28);
    expect(humanAge('cat', undefined, 120)).toBe(56);
    expect(humanAge('other', undefined, 36)).toBeNull();
    expect(ageTable('other')).toEqual([]);
    const t = ageTable('dog', 'large', 15);
    expect(t).toHaveLength(15);
    expect(t.slice(0, 3).map((r) => r.human)).toEqual([15, 24, 30]);
    expect(ageTable('cat').map((r) => r.human).slice(0, 4)).toEqual([15, 24, 28, 32]);
  });
  it('꽉 찬 개월 수와 나이 글자(말일생·윤일생 포함)', () => {
    expect(monthsBetween('2021-04-10', TODAY)).toBe(67);
    expect(monthsBetween('2026-11-10', TODAY)).toBe(0);
    expect(monthsBetween('2021-01-31', '2021-02-28')).toBe(1);
    expect(monthsBetween('2024-02-29', '2025-02-28')).toBe(12);
    expect(monthsBetween('2024-03-15', '2025-03-14')).toBe(11);
    expect(ageText(67)).toBe('5살 7개월');
    expect(ageText(24)).toBe('2살');
    expect(ageText(4)).toBe('4개월');
    expect(birthFromAge(2, 3, TODAY)).toBe('2024-08-30');
    expect(monthsBetween(birthFromAge(2, 3, TODAY), TODAY)).toBe(27);
  });
});

describe('생일 D-day·함께한 날', () => {
  it('다음 생일까지 남은 날과 몇 살이 되는지, 오늘이 생일이면 D-day', () => {
    expect(nextBirthday('2022-03-10', TODAY)).toEqual({ day: '2027-03-10', dday: 100, turns: 5 });
    expect(nextBirthday('2021-11-30', TODAY)).toEqual({ day: TODAY, dday: 0, turns: 5 });
    expect(nextBirthday('2021-12-01', TODAY)).toEqual({ day: '2026-12-01', dday: 1, turns: 5 });
    expect(ddayText(0)).toBe('D-day');
    expect(ddayText(3)).toBe('D-3');
    expect(ddayText(-2)).toBe('D+2');
  });
  it('2월 29일생: 평년에는 2월 28일, 윤년에는 2월 29일', () => {
    expect(birthdayIn('2020-02-29', 2027)).toBe('2027-02-28');
    expect(birthdayIn('2020-02-29', 2028)).toBe('2028-02-29');
    expect(nextBirthday('2020-02-29', TODAY)).toEqual({ day: '2027-02-28', dday: 90, turns: 7 });
    expect(nextBirthday('2020-02-29', '2027-12-01')).toEqual({ day: '2028-02-29', dday: 90, turns: 8 });
    expect(nextBirthday('2020-02-29', '2027-02-28').dday).toBe(0);
  });
  it('함께한 날은 온 날을 1일째로 세고, 100일 단위 기념일을 알려 준다', () => {
    expect(togetherDays(TODAY, TODAY)).toBe(1);
    expect(togetherDays('2025-11-30', TODAY)).toBe(366);
    expect(togetherDays('2023-11-30', TODAY)).toBe(1097); // 2024년 윤년 포함
    expect(togetherDays('2026-12-05', TODAY)).toBe(0);
    expect(nextMilestone('2026-08-23', TODAY)).toEqual({ n: 100, day: TODAY, dday: 0 });
    expect(nextMilestone('2026-11-30', TODAY)).toEqual({ n: 100, day: '2027-03-09', dday: 99 });
    expect(nextMilestone('2021-06-01', TODAY).n).toBe(2100);
  });
});

describe('여러 마리 등록·전환', () => {
  it('최대 5마리, 등록하면 그 아이로 바뀌고 전환·고치기·지우기가 된다', () => {
    let d = emptyData();
    for (let i = 0; i < MAX_PETS + 2; i++) d = addPet(d, { ...dogIn({ name: `아이${i}` }), id: `p${i}` });
    expect(d.pets).toHaveLength(MAX_PETS);
    expect(d.current).toBe('p4');
    d = switchPet(d, 'p1');
    expect(currentPet(d)?.name).toBe('아이1');
    expect(switchPet(d, '없음')).toBe(d);
    d = updatePet(d, 'p1', dogIn({ name: '  콩이  ', size: 'large', meds: ['아침 약', '아침 약', ''] }));
    expect(d.pets[1]).toMatchObject({ name: '콩이', size: 'large', meds: ['아침 약'] });
    d = removePet(d, 'p1');
    expect(d.pets).toHaveLength(MAX_PETS - 1);
    expect(d.current).toBe('p0');
    expect(addPet(emptyData(), dogIn({ name: '   ' })).pets).toHaveLength(0);
    expect(addPet(emptyData(), dogIn({ birth: '2021-02-30' })).pets).toHaveLength(0);
    expect(addPet(emptyData(), catIn({ size: 'large' })).pets[0].size).toBeUndefined();
  });
  it('체크 기록은 아이마다 따로 쌓이고, 지운 아이의 기록·일정·몸무게는 함께 사라진다', () => {
    let d = withPets();
    d = addEntry(d, 'dog1', TODAY, { item: 'meal', at: '08:00' });
    d = addEntry(d, 'cat1', TODAY, { item: 'water', at: '08:10' });
    d = addEvent(d, { petId: 'cat1', kind: 'bath', title: '', day: '2026-12-05' });
    d = setWeight(d, 'cat1', TODAY, 4.2);
    expect(entriesOf(d, 'dog1', TODAY).map((e) => e.item)).toEqual(['meal']);
    expect(entriesOf(d, 'cat1', TODAY).map((e) => e.item)).toEqual(['water']);
    d = removePet(d, 'cat1');
    expect(d.logs.cat1).toBeUndefined();
    expect(d.weights.cat1).toBeUndefined();
    expect(d.events).toEqual([]);
    expect(addEntry(d, 'cat1', TODAY, { item: 'meal', at: '09:00' })).toBe(d);
  });
});

describe('오늘 체크', () => {
  it('원탭 체크가 저장되고, 누가 했는지·산책 분이 남는다', () => {
    let d = addFamily(addFamily(withPets(), '엄마'), '아빠');
    d = addEntry(d, 'dog1', TODAY, { item: 'meal', at: '07:30', by: '엄마' });
    d = addEntry(d, 'dog1', TODAY, { item: 'meal', at: '18:30', by: '아빠' });
    d = addEntry(d, 'dog1', TODAY, { item: 'walk', at: '19:00', min: 30, by: '아빠' });
    d = addEntry(d, 'dog1', TODAY, { item: 'walk', at: '21:00', min: 20 });
    const s = summarize(entriesOf(d, 'dog1', TODAY));
    expect(s.count).toEqual({ meal: 2, walk: 2 });
    expect(s.walkMin).toBe(50);
    expect(s.by).toEqual({ 엄마: 1, 아빠: 2 });
    expect(isDone(entriesOf(d, 'dog1', TODAY), 'dog')).toBe(false); // 물이 아직
    d = toggleItem(d, 'dog1', TODAY, 'water', '20:00');
    expect(isDone(entriesOf(d, 'dog1', TODAY), 'dog')).toBe(true);
    d = toggleItem(d, 'dog1', TODAY, 'water', '20:01'); // 다시 누르면 지워진다
    expect(summarize(entriesOf(d, 'dog1', TODAY)).count.water).toBeUndefined();
    const first = entriesOf(d, 'dog1', TODAY)[0];
    d = removeEntry(d, 'dog1', TODAY, first.id);
    expect(entriesOf(d, 'dog1', TODAY)).toHaveLength(3);
  });
  it('날짜가 넘어가면 오늘 체크는 빈 칸에서 다시 시작하고, 어제 기록은 그대로 남는다', () => {
    let d = withPets();
    d = addEntry(d, 'dog1', TODAY, { item: 'meal', at: '23:50' });
    d = toggleItem(d, 'dog1', TODAY, 'water', '23:55');
    const tomorrow = addDays(TODAY, 1);
    expect(tomorrow).toBe('2026-12-01');
    expect(entriesOf(d, 'dog1', tomorrow)).toEqual([]);
    expect(entriesOf(d, 'dog1', TODAY)).toHaveLength(2);
    d = toggleItem(d, 'dog1', tomorrow, 'water', '00:05');
    expect(entriesOf(d, 'dog1', tomorrow)).toHaveLength(1);
    expect(entriesOf(d, 'dog1', TODAY)).toHaveLength(2);
  });
  it('항목: 고양이는 놀이, 약은 사용자가 만든 이름만. 도장 기준은 강아지 밥·물·산책, 고양이 밥·물', () => {
    const d = updatePet(withPets(), 'cat1', catIn({ meds: ['저녁 약'] }));
    const cat = d.pets.find((p) => p.id === 'cat1')!;
    expect(itemsFor(cat).map((i) => i.label)).toEqual(['밥', '물', '놀이', '간식', '배변', '양치', '저녁 약']);
    expect(itemsFor(d.pets[0]).map((i) => i.label)).toContain('산책');
    const e = [{ id: '1', item: 'meal', at: '08:00' }, { id: '2', item: 'water', at: '08:00' }];
    expect(isDone(e, 'cat')).toBe(true);
    expect(isDone(e, 'dog')).toBe(false);
  });
});

describe('일정', () => {
  it('다가오는 일정은 가까운 순, 지난 일정은 최근 순, D-day 계산', () => {
    let d = withPets();
    d = addEvent(d, { petId: 'dog1', kind: 'groom', title: '미용', day: '2026-12-12' });
    d = addEvent(d, { petId: 'dog1', kind: 'vaccine', title: '접종', day: TODAY });
    d = addEvent(d, { petId: 'cat1', kind: 'vet', title: '', day: '2026-12-02' });
    d = addEvent(d, { petId: 'dog1', kind: 'bath', title: '목욕', day: '2026-11-20' });
    d = addEvent(d, { petId: 'dog1', kind: 'etc', title: '사진', day: '2026-11-28' });
    expect(addEvent(d, { petId: 'dog1', kind: 'etc', title: '', day: '2026-13-01' })).toBe(d);
    const all = eventRows(d, null, TODAY);
    expect(all.upcoming.map((e) => [e.title, e.dday])).toEqual([['접종', 0], ['병원 예약', 2], ['미용', 12]]);
    expect(all.past.map((e) => [e.title, e.dday])).toEqual([['사진', -2], ['목욕', -10]]);
    expect(eventRows(d, 'cat1', TODAY).upcoming.map((e) => e.title)).toEqual(['병원 예약']);
  });
});

describe('몸무게', () => {
  it('하루 한 번(같은 날은 덮어쓰기), 날짜순, 이상한 값은 버린다', () => {
    let d = withPets();
    d = setWeight(d, 'dog1', '2026-11-20', 5.12345);
    d = setWeight(d, 'dog1', '2026-11-01', 5);
    d = setWeight(d, 'dog1', '2026-11-20', 5.3);
    expect(setWeight(d, 'dog1', TODAY, -1)).toBe(d);
    expect(setWeight(d, 'dog1', TODAY, Number.NaN)).toBe(d);
    expect(weightSeries(d, 'dog1')).toEqual([{ day: '2026-11-01', kg: 5 }, { day: '2026-11-20', kg: 5.3 }]);
  });
});

describe('주간 돌아보기', () => {
  it('월요일 시작 7일, 산책 총 시간·도장·항목·가족별 집계, 연속 일수', () => {
    const today = '2026-12-03'; // 목요일
    expect(weekOf(today)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    let d = addFamily(withPets(), '나');
    const full = (day: string, min: number, by?: string) => {
      d = addEntry(d, 'dog1', day, { item: 'meal', at: '08:00', by });
      d = addEntry(d, 'dog1', day, { item: 'water', at: '08:01' });
      d = addEntry(d, 'dog1', day, { item: 'walk', at: '19:00', min, by });
    };
    full('2026-11-29', 60); // 지난주(빠짐)
    full('2026-11-30', 30, '나');
    full('2026-12-01', 40);
    d = addEntry(d, 'dog1', '2026-12-02', { item: 'meal', at: '08:00' }); // 도장 아님
    full('2026-12-03', 25, '나');
    const dog = d.pets[0];
    const w = weekSummary(d, dog, today);
    expect(w.walkMin).toBe(95);
    expect(w.walkCount).toBe(3);
    expect(w.doneDays).toBe(3);
    expect(w.days.map((x) => x.done)).toEqual([true, true, false, true, false, false, false]);
    expect(w.days.find((x) => x.isToday)?.label).toBe('목');
    expect(w.days.filter((x) => x.future)).toHaveLength(3);
    expect(w.count).toEqual({ meal: 4, water: 3, walk: 3 });
    expect(w.by).toEqual({ 나: 4 });
    expect(w.total).toBe(10);
    expect(streak(d, dog, today)).toBe(1);
    expect(streak(d, dog, '2026-12-01')).toBe(3);
    // 고양이는 산책 없이 밥·물이면 도장
    d = addEntry(d, 'cat1', today, { item: 'meal', at: '08:00' });
    d = addEntry(d, 'cat1', today, { item: 'water', at: '08:00' });
    expect(weekSummary(d, d.pets[1], today).doneDays).toBe(1);
  });
});

describe('그림', () => {
  it('반려동물 그림은 종류·표정마다 만들어지고, 글자가 없으며 꼬리 묶음이 있다', () => {
    for (const kind of ['dog', 'cat', 'other'] as const) {
      for (const mood of ['happy', 'calm', 'sleepy'] as const) {
        const s = petSvg({ kind, size: 'large', color: '#3f3a40', mood, bg: '#fff' });
        expect(s.startsWith('<svg')).toBe(true);
        expect(s).toContain('class="tail"');
        expect(s).not.toMatch(/<text|<tspan/);
      }
    }
    expect(petSvg({ kind: 'dog', size: 'small', color: '#f2b36b' })).not.toBe(petSvg({ kind: 'dog', size: 'large', color: '#f2b36b' }));
    expect(pawSvg('#000')).not.toMatch(/<text/);
    expect(Object.values(ICONS).join('')).not.toMatch(/<text/);
  });
});

describe('저장 복원', () => {
  it('저장한 값을 그대로 되살리고, 깨진 값은 버린다', () => {
    let d = addFamily(withPets(), '엄마');
    d = { ...d, onboarded: true, by: '엄마', cardName: false };
    d = updatePet(d, 'dog1', dogIn({ meds: ['아침 약'] }));
    d = addEntry(d, 'dog1', TODAY, { id: 'e1', item: 'walk', at: '07:00', min: 30, by: '엄마' });
    d = addEntry(d, 'dog1', TODAY, { id: 'e2', item: 'med:아침 약', at: '07:05' });
    d = addEvent(d, { id: 'v1', petId: 'cat1', kind: 'groom', title: '미용', day: '2026-12-10' });
    d = setWeight(d, 'dog1', TODAY, 5.4);
    d = switchPet(d, 'cat1');
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨진')).toEqual(emptyData());
    expect(restore('[1,2]')).toEqual(emptyData());
    const odd = restore(
      JSON.stringify({
        onboarded: true,
        current: '없음',
        by: '모르는 사람',
        family: ['아빠', 3, '아빠'],
        pets: [{ id: 'a', name: '콩', kind: 'cat', birth: '2020-01-01', since: '2020-02-01', color: 99 }, { id: 'b', name: '이상', kind: 'fish', birth: '2020-01-01', since: '2020-01-01' }, null],
        logs: { a: { '2026-11-30': [{ item: 'meal', at: '08:00' }, { item: 'walk', at: '09:00' }, { item: 'water', at: '아침' }], nope: [{ item: 'meal', at: '08:00' }] }, ghost: { '2026-11-30': [{ item: 'meal', at: '08:00' }] } },
        events: [{ petId: 'a', kind: 'vet', title: '', day: '2026-12-01' }, { petId: 'a', kind: '수술', day: '2026-12-01' }, { petId: 'ghost', kind: 'bath', day: '2026-12-01' }],
        weights: { a: { '2026-11-30': 4.1, '2026-11-29': -2, bad: 3 } },
      }),
    );
    expect(odd.pets.map((p) => p.id)).toEqual(['a']);
    expect(odd.pets[0].color).toBe(4);
    expect(odd.current).toBe('a');
    expect(odd.family).toEqual(['아빠']);
    expect(odd.by).toBe('');
    expect(Object.keys(odd.logs)).toEqual(['a']);
    expect(odd.logs.a['2026-11-30'].map((e) => e.item)).toEqual(['meal']);
    expect(odd.events.map((e) => e.title)).toEqual(['병원 예약']);
    expect(odd.weights.a).toEqual({ '2026-11-30': 4.1 });
    expect(odd.cardName).toBe(false); // 값이 없으면 이름은 가림
    expect(restore(JSON.stringify({ ...JSON.parse(JSON.stringify(emptyData())), cardName: true })).cardName).toBe(true);
    expect(emptyData().cardName).toBe(false);
  });
});

describe('검수 금지어', () => {
  it('금지어 검사기가 진단·사료 추천·광고·판정 문구를 잡는다', () => {
    expect(findBanned('비만 진단과 치료')).toEqual(expect.arrayContaining(['비만', '진단', '치료']));
    expect(findBanned('이 사료 추천, 쿠폰 할인')).toEqual(expect.arrayContaining(['추천', '쿠폰', '할인']));
    expect(findBanned('1년마다 접종을 권장해요')).toEqual(['권장']);
    expect(findBanned('오늘 밥을 챙겼어요')).toEqual([]);
    expect(BANNED.length).toBeGreaterThan(20);
  });
  it('화면 소스 전체와 HTML에 금지어가 없고, 하단 고지는 모든 화면에 있다', () => {
    const src = join(__dirname, '..');
    const files = ['App.tsx', 'main.tsx', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.includes('test') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(src, f), 'utf8')), f).toEqual([]);
    expect(findBanned(readFileSync(join(src, '..', 'index.html'), 'utf8'))).toEqual([]);
    expect(findBanned(NOTICE)).toEqual([]);
    expect(NOTICE).toBe('건강 문제는 수의사와 상담하세요. 이 앱은 의료 서비스가 아닙니다.');
    expect(readFileSync(join(src, 'App.tsx'), 'utf8')).toContain('{NOTICE}');
  });
});

describe('사람 나이 환산 안내(출처 기준)', () => {
  it('참고용·공식 기준 아님을 분명히 말하고 금지어가 없음', () => {
    expect(AGE_NOTE).toContain('참고용');
    expect(AGE_NOTE).toContain('공식 기준이 아니');
    expect(findBanned(AGE_NOTE)).toEqual([]);
  });
  it('크기 구분 kg은 미국 기준 20lb·50lb(약 9kg·23kg)와 맞음', () => {
    expect(SIZE_HINT.small).toContain('9kg');
    expect(SIZE_HINT.medium).toContain('9~23kg');
    expect(SIZE_HINT.large).toContain('23kg');
  });
  it('AVMA·AKC 대략 계산법: 첫해 15, 둘째 해 24, 중형은 그 뒤 해마다 +5', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      expect(humanAge('dog', size, 12)).toBe(15);
      expect(humanAge('dog', size, 24)).toBe(24);
    }
    expect(humanAge('dog', 'medium', 36)).toBe(29);
    expect(humanAge('dog', 'medium', 60)).toBe(39);
    // 고양이: 1살 15, 2살 24, 3살 28, 4살 32(International Cat Care·AAHA 표와 같은 값)
    expect([12, 24, 36, 48].map((m) => humanAge('cat', undefined, m))).toEqual([15, 24, 28, 32]);
  });
});
