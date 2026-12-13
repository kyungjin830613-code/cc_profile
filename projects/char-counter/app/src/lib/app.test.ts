import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { _setSegmenterForTest, countText, fitIndex, graphemes, limitState, normalize, removeInvisible, unitOf, commas } from './count';
import { BACKUP_KEY, MAX_DRAFTS, STORE_KEY, TEXT_MAX, cleanTitle, emptyData, newDraft, nextTitle, parseLimit, restore, serialize, sortedDrafts } from './store';
import { clock, whenText } from './dates';

const NOW = Date.parse('2026-12-13T15:05:00+09:00');

describe('기본 글자 수', () => {
  it('빈 글은 모두 0', () => {
    expect(countText('')).toEqual({ with: 0, without: 0, byte2: 0, byte3: 0, lines: 0, paragraphs: 0, invisible: 0 });
  });
  it('한글·영문·숫자·공백', () => {
    const c = countText('안녕 하세요 abc 12');
    expect(c.with).toBe(13);
    expect(c.without).toBe(10);
    // 한글 5자 ×2 + 영문·숫자 5 + 공백 3
    expect(c.byte2).toBe(18);
    // 한글 5자 ×3 + 8
    expect(c.byte3).toBe(23);
    expect(c.lines).toBe(1);
    expect(c.paragraphs).toBe(1);
  });
  it('기호·전각 문자', () => {
    const c = countText('（주）・“따옴표”');
    expect(c.with).toBe(9);
    expect(c.byte2).toBe(18);
    expect(c.byte3).toBe(27);
  });
  it('한자·일본어는 한글처럼 2·3바이트', () => {
    const c = countText('漢字かな');
    expect(c.with).toBe(4);
    expect(c.byte2).toBe(8);
    expect(c.byte3).toBe(12);
  });
  it('라틴 확장(é 한 코드)은 UTF-8 2바이트', () => {
    expect(countText('é').byte3).toBe(2);
    expect(countText('é').byte2).toBe(2);
  });
});

describe('공백(전각 포함)', () => {
  it('스페이스·탭·전각 공백·줄 바꿈 없는 공백은 공백 제외에서 빠진다', () => {
    const c = countText('가\u3000나\t다\u00A0라 마');
    expect(c.with).toBe(9);
    expect(c.without).toBe(5);
  });
  it('전각 공백은 한글 2바이트·UTF-8 3바이트', () => {
    const c = countText('\u3000');
    expect(c.byte2).toBe(2);
    expect(c.byte3).toBe(3);
    expect(c.without).toBe(0);
  });
  it('공백만 있는 글', () => {
    const c = countText('   ');
    expect(c.with).toBe(3);
    expect(c.without).toBe(0);
    expect(c.paragraphs).toBe(0);
    expect(c.lines).toBe(1);
  });
});

describe('줄바꿈(CRLF·CR·LF)', () => {
  it('CRLF·CR·LF 모두 같은 값', () => {
    const a = countText('가나\r\n다라\r\n');
    const b = countText('가나\n다라\n');
    const c = countText('가나\r다라\r');
    expect(a).toEqual(b);
    expect(c).toEqual(b);
    expect(b.with).toBe(6);
    expect(b.without).toBe(4);
    expect(b.lines).toBe(3);
  });
  it('normalize는 \\r을 남기지 않는다', () => {
    expect(normalize('a\r\nb\rc\n')).toBe('a\nb\nc\n');
    expect(normalize('\r\r\n')).toBe('\n\n');
  });
  it('줄바꿈 2자 규칙: 공백 포함·바이트만 늘고 공백 제외는 그대로', () => {
    const one = countText('가\n나\r\n다', 1);
    const two = countText('가\n나\r\n다', 2);
    expect(one.with).toBe(5);
    expect(two.with).toBe(7);
    expect(two.without).toBe(one.without);
    expect(two.byte2).toBe(one.byte2 + 2);
    expect(two.byte3).toBe(one.byte3 + 2);
  });
  it('줄 수: 빈 줄도 한 줄, 끝 줄바꿈 뒤도 한 줄', () => {
    expect(countText('a').lines).toBe(1);
    expect(countText('a\n').lines).toBe(2);
    expect(countText('a\n\n\nb').lines).toBe(4);
    expect(countText('\n').lines).toBe(2);
  });
  it('문단 수: 빈 줄(공백만 있는 줄 포함)로 나눈 덩어리', () => {
    expect(countText('첫째 줄\n둘째 줄').paragraphs).toBe(1);
    expect(countText('문단1\n\n문단2').paragraphs).toBe(2);
    expect(countText('문단1\n  \u3000 \n\n문단2\n이어짐\n\n\n문단3\n').paragraphs).toBe(3);
    expect(countText('\n\n\n').paragraphs).toBe(0);
    expect(countText('\r\n\r\n가\r\n\r\n나').paragraphs).toBe(2);
  });
});

describe('이모지·서로게이트 쌍', () => {
  afterEach(() => _setSegmenterForTest(true));
  it('이모지 하나는 1자, 한글 2바이트 4, UTF-8 4', () => {
    const c = countText('😀');
    expect(c.with).toBe(1);
    expect(c.without).toBe(1);
    expect(c.byte2).toBe(4);
    expect(c.byte3).toBe(4);
  });
  it('가족 이모지(ZWJ 묶음)·피부색·국기도 1자', () => {
    expect(countText('👨‍👩‍👧').with).toBe(1);
    expect(countText('👍🏽').with).toBe(1);
    expect(countText('🇰🇷').with).toBe(1);
    expect(countText('🇰🇷🇺🇸').with).toBe(2);
    expect(countText('❤\uFE0F').with).toBe(1);
  });
  it('가족 이모지 바이트: UTF-8은 실제 길이(18), 한글 2는 UTF-16 칸 기준', () => {
    const s = '👨‍👩‍👧';
    expect(countText(s).byte3).toBe(new TextEncoder().encode(s).length);
    expect(countText(s).byte3).toBe(18);
    // 서로게이트 6칸×2 + ZWJ 2칸×2
    expect(countText(s).byte2).toBe(16);
  });
  it('결합 문자(e + \u0301)는 1자', () => {
    expect(countText('e\u0301').with).toBe(1);
  });
  it('UTF-8 바이트는 TextEncoder와 같다(여러 글)', () => {
    for (const s of ['자소서 😀 test', '가\u3000나', '漢字 é ñ', '🇰🇷 대한민국 👨‍👩‍👧 ok', '\u200B숨은']) expect(countText(s).byte3).toBe(new TextEncoder().encode(s).length);
  });
  it('짝 없는 서로게이트는 1자, UTF-8 3바이트(U+FFFD)', () => {
    const c = countText('\ud83d');
    expect(c.with).toBe(1);
    expect(c.byte3).toBe(3);
  });
  it('Segmenter가 없는 휴대폰에서도 같은 값', () => {
    const samples = ['👨‍👩‍👧 가족', '👍🏽', '🇰🇷🇺🇸', 'e\u0301', '❤\uFE0F 하트', '😀😀', '가나다 abc', '1️⃣'];
    const want = samples.map((s) => countText(s));
    _setSegmenterForTest(false);
    expect(samples.map((s) => countText(s))).toEqual(want);
    expect(graphemes('🇰🇷🇺🇸')).toEqual(['🇰🇷', '🇺🇸']);
  });
});

describe('보이지 않는 문자', () => {
  it('폭 없는 공백·BOM·소프트 하이픈을 센다', () => {
    const c = countText('가\u200B나\uFEFF다\u00AD');
    expect(c.invisible).toBe(3);
    expect(c.with).toBe(6);
  });
  it('지우기: 이모지 안 ZWJ는 남기고 나머지는 지운다', () => {
    expect(removeInvisible('가\u200B나\uFEFF다')).toBe('가나다');
    expect(removeInvisible('👨‍👩‍👧\u200B')).toBe('👨‍👩‍👧');
    expect(removeInvisible('가\u200D나')).toBe('가나');
  });
  it('이모지 속 ZWJ는 보이지 않는 문자로 세지 않는다', () => {
    expect(countText('👨‍👩‍👧').invisible).toBe(0);
  });
});

describe('제한·넘친 부분', () => {
  it('fitIndex: 공백 포함 5자', () => {
    expect(fitIndex('가나다라마바사', 5, 'with')).toBe(5);
    expect(fitIndex('가나다', 5, 'with')).toBe(3);
  });
  it('fitIndex: 공백 제외는 공백을 건너뛴다', () => {
    const s = '가 나 다 라';
    expect(fitIndex(s, 3, 'without')).toBe(6); // '가 나 다 ' 까지
    expect(s.slice(fitIndex(s, 3, 'without'))).toBe('라');
  });
  it('fitIndex: 이모지를 반으로 자르지 않는다', () => {
    const s = '가😀나';
    expect(fitIndex(s, 2, 'with')).toBe(3);
    expect(fitIndex(s, 4, 'byte2')).toBe(1); // 가(2) + 😀(4) > 4
    expect(fitIndex('👨‍👩‍👧가', 1, 'with')).toBe('👨‍👩‍👧'.length);
  });
  it('fitIndex: 바이트 기준·줄바꿈 2자', () => {
    expect(fitIndex('ab가', 3, 'byte2')).toBe(2);
    expect(fitIndex('ab가', 4, 'byte2')).toBe(3);
    expect(fitIndex('가\n나', 2, 'with', 2)).toBe(1);
    expect(fitIndex('가\r\n나', 3, 'with', 2)).toBe(2); // 정규화된 글 '가\n나' 기준
  });
  it('unitOf', () => {
    expect(unitOf(' ', 'without', 1)).toBe(0);
    expect(unitOf('\n', 'with', 2)).toBe(2);
    expect(unitOf('가', 'byte3', 1)).toBe(3);
  });
  it('limitState', () => {
    expect(limitState(100, 500)).toMatchObject({ left: 400, over: 0, level: 'ok' });
    expect(limitState(450, 500).level).toBe('near');
    expect(limitState(500, 500)).toMatchObject({ left: 0, over: 0, level: 'full' });
    expect(limitState(523, 500)).toMatchObject({ left: 0, over: 23, level: 'over' });
  });
  it('commas', () => {
    expect(commas(1234567)).toBe('1,234,567');
  });
});

describe('저장', () => {
  it('새 문항 이름은 빈 번호부터', () => {
    const a = newDraft([], NOW);
    expect(a.title).toBe('문항 1');
    expect(a.limit).toBe(500);
    expect(a.basis).toBe('with');
    expect(nextTitle([{ ...a, title: '지원 동기' }])).toBe('문항 2');
    expect(nextTitle([a, { ...a, id: 'x', title: '문항 3' }])).toBe('문항 4');
  });
  it('새 문항은 직전 문항의 제한·기준을 이어받을 수 있다', () => {
    const d = newDraft([], NOW, { limit: 1000, basis: 'byte2' });
    expect(d).toMatchObject({ limit: 1000, basis: 'byte2' });
  });
  it('이름 다듬기', () => {
    expect(cleanTitle('  지원\n동기   그리고')).toBe('지원 동기 그리고');
    expect(Array.from(cleanTitle('가'.repeat(60))).length).toBe(40);
  });
  it('제한 칸 읽기', () => {
    expect(parseLimit('1,000')).toBe(1000);
    expect(parseLimit('５００자')).toBe(500);
    expect(parseLimit(' 1500 ')).toBe(1500);
    expect(parseLimit('0')).toBeNull();
    expect(parseLimit('abc')).toBeNull();
    expect(parseLimit('1.5')).toBeNull();
    expect(parseLimit('200000')).toBeNull();
  });
  it('저장·복원 왕복', () => {
    const d = emptyData();
    const a = { ...newDraft([], NOW), text: '안녕\r\n하세요 😀' };
    d.drafts.push(a);
    d.cur = a.id;
    d.nl = 2;
    const r = restore(serialize(d), NOW);
    expect(r.broken).toBe(false);
    expect(r.data).toEqual(d);
  });
  it('깨진 값·모르는 버전은 broken', () => {
    expect(restore('{', NOW).broken).toBe(true);
    expect(restore(JSON.stringify({ v: 2, drafts: [] }), NOW).broken).toBe(true);
    expect(restore(null, NOW)).toEqual({ data: emptyData(), broken: false });
  });
  it('이상한 칸은 고치고, 같은 id·50개 넘는 문항은 버린다', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `id${i}`, title: `t${i}`, text: 'x', limit: 500, basis: 'with', updated: NOW - i }));
    const r = restore(JSON.stringify({ v: 1, drafts: [{ id: 'id0', title: 'dup' }, ...many, 'junk'], cur: 'nope', nl: 5 }), NOW);
    expect(r.data.drafts.length).toBe(MAX_DRAFTS);
    expect(r.data.drafts[0].title).toBe('dup');
    expect(r.data.cur).toBeNull();
    expect(r.data.nl).toBe(1);
    const odd = restore(JSON.stringify({ v: 1, drafts: [{ id: 'a', title: '', text: 'y'.repeat(TEXT_MAX + 10), limit: -3, basis: 'zzz', updated: 'x' }] }), NOW).data.drafts[0];
    expect(odd).toMatchObject({ title: '이름 없는 문항', limit: null, basis: 'with', updated: NOW });
    expect(odd.text.length).toBe(TEXT_MAX);
  });
  it('최근에 고친 순서', () => {
    const a = { ...newDraft([], NOW), id: 'a', updated: 1 };
    const b = { ...a, id: 'b', updated: 3 };
    const c = { ...a, id: 'c', updated: 2 };
    expect(sortedDrafts([a, b, c]).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });
  it('저장 키', () => {
    expect(STORE_KEY).toBe('char-counter.v1');
    expect(BACKUP_KEY).toBe('char-counter.backup');
  });
});

describe('시간 글(KST)', () => {
  it('오늘·어제·올해', () => {
    expect(clock(NOW)).toBe('오후 3:05');
    expect(whenText(NOW - 60_000, NOW)).toBe('오늘 오후 3:04');
    expect(whenText(NOW - 86_400_000, NOW)).toBe('어제 오후 3:05');
    expect(whenText(Date.parse('2026-03-02T09:00:00+09:00'), NOW)).toBe('3월 2일 오전 9:00');
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const all = files(join(__dirname, '..'))
    .map(([, s]) => s)
    .join('\n');
  it('서버 전송·광고·결제·로그인·알림 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame|requestNotification|Notification\./);
  });
  it('권한이 필요한 토스 클립보드 API를 부르지 않는다', () => {
    expect(all).not.toMatch(/import[^;]*\b(setClipboardText|getClipboardText|Clipboard)\b[^;]*from '@apps-in-toss/);
  });
  it('외부 링크 없음', () => {
    expect(all).not.toMatch(/href=["']https?:|window\.open\(|openURL/);
  });
  it('AI 글쓰기·맞춤법 서버·합격 보장 같은 말 없음', () => {
    expect(all).not.toMatch(/\bAI\b|인공지능|GPT|자동 ?작성|대신 써|맞춤법 ?검사|합격 ?보장|합격률|무조건|1등|최고의/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'char-counter'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('char-counter');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'char-counter'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
});
