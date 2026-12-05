import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SCENES, drawSceneLayer } from './scenes';
import { PHRASES, PHRASE_GROUPS } from './phrases';
import { COMMON, MAX_CODE, MAX_FROM, MAX_MSG, MAX_TO, REJECT_CODE, charLen, codeFromSearch, decodeCard, encodeCard, linkQuery, sanitize, tidy, type CardData } from './codec';
import { BANNED_UI, euro, flagsOf, piiKinds, piiText, warnText } from './safety';
import { BADGE_DAYS, badges, ddays, kstDay, msToMidnight, specialOf } from './dates';
import { SHELF_MAX, addTo, emptyData, replyDraft, restore, serialize } from './store';
import { SnowSim, floorY } from './snow';
import { wrapLines } from './shareImage';

const card = (over: Partial<CardData> = {}): CardData => ({ scene: 2, to: '우리 팀장님', msg: '올해 정말 고마웠어요!', from: '지민', ...over });
const KST = (s: string) => new Date(`${s}+09:00`).getTime();

describe('장면 8종', () => {
  it('8개, id·이름 모두 다르고 요청한 장면이 다 있다', () => {
    expect(SCENES).toHaveLength(8);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(8);
    expect(new Set(SCENES.map((s) => s.name)).size).toBe(8);
    expect(SCENES.map((s) => s.name)).toEqual(['눈사람', '작은 마을', '트리', '등대와 바다', '산장', '고양이', '썰매', '새해 해돋이']);
  });
  it('장면 그림에 글자가 없다(fillText·strokeText를 부르지 않는다)', () => {
    let drawCalls = 0;
    const grad = { addColorStop: () => {} };
    const ctx = new Proxy(
      {},
      {
        get(_t, key) {
          if (key === 'fillText' || key === 'strokeText') throw new Error('글자를 그림');
          if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => grad;
          return () => {
            drawCalls++;
          };
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    for (const s of SCENES) {
      drawSceneLayer(ctx, s.id, 'back');
      drawSceneLayer(ctx, s.id, 'front');
    }
    expect(drawCalls).toBeGreaterThan(800);
    const src = readFileSync(join(__dirname, 'scenes.ts'), 'utf8') + readFileSync(join(__dirname, 'globe.ts'), 'utf8');
    expect(src).not.toMatch(/fillText|strokeText/);
  });
});

describe('추천 문구 30개', () => {
  it('5묶음 × 6개 = 30개, 모두 다르고 120자 이하·금지어·개인정보 없음', () => {
    expect(PHRASE_GROUPS).toHaveLength(5);
    for (const g of PHRASE_GROUPS) expect(g.items).toHaveLength(6);
    expect(PHRASES).toHaveLength(30);
    expect(new Set(PHRASES).size).toBe(30);
    for (const p of PHRASES) {
      expect(charLen(p)).toBeLessThanOrEqual(MAX_MSG);
      expect(flagsOf(p)).toEqual([]);
      expect(piiKinds(p)).toEqual([]);
    }
  });
  it('문구를 고치지 않고 보내면 문구 번호만 담겨 링크가 아주 짧다', () => {
    for (let i = 0; i < 30; i++) {
      const code = encodeCard(card({ msg: PHRASES[i] }));
      expect(code.length).toBeLessThan(40);
      const r = decodeCard(code);
      expect(r.ok && r.card.msg).toBe(PHRASES[i]);
    }
  });
});

describe('인코딩·디코딩', () => {
  it('자주 쓰는 기호 표는 64개, 겹침 없음, 한 글자씩', () => {
    expect(COMMON).toHaveLength(64);
    expect(new Set(COMMON).size).toBe(64);
    for (const c of COMMON) expect(Array.from(c)).toHaveLength(1);
  });
  it('한글·이모지·특수문자·줄바꿈 왕복', () => {
    const cases: CardData[] = [
      card(),
      card({ msg: '메리 크리스마스 🎄☃️❄️ 올해도 고마워 💛\n내년에도 잘 부탁해 ㅎㅎ ㅋㅋㅋ', from: '😺고양이' }),
      card({ to: 'Team Lead', msg: 'Thanks <3 & cheers! 100% "진심" (정말) ~^^ #1 @you [ok] {a} | \\ `tick` $5', from: '' }),
      card({ to: '할머니', msg: '日本語 中文 Ελληνικά — “quote” ‘single’ … · ♡♥★', scene: 7 }),
      card({ to: '👨‍👩‍👧', msg: '가족 이모지 👨‍👩‍👧 국기 🇰🇷 피부색 👍🏽', scene: 0 }),
      card({ to: '똠방각하', msg: '똠 뷁 힣 가 갂 — 한글 처음·끝 글자', scene: 5 }),
    ];
    for (const c of cases) {
      const code = encodeCard(c);
      expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
      const r = decodeCard(code);
      expect(r).toEqual({ ok: true, card: tidy(c) });
    }
  });
  it('한글 120자는 UTF-8+base64보다 짧고 상한 안에 들어간다', () => {
    const msg = '가'.repeat(MAX_MSG);
    const code = encodeCard(card({ to: '나'.repeat(MAX_TO), msg, from: '다'.repeat(MAX_FROM) }));
    const utf8b64 = Math.ceil((new TextEncoder().encode(msg).length * 4) / 3);
    expect(code.length).toBeLessThan(utf8b64 * 0.75);
    expect(code.length).toBeLessThanOrEqual(MAX_CODE);
    expect(linkQuery(code)).toBe(`?s=${code}`);
    expect(codeFromSearch(linkQuery(code))).toBe(code);
  });
  it('링크 길이 상한: 이모지만 가득 쓰면 상한을 넘는다(보내기 전 안내 대상)', () => {
    const code = encodeCard(card({ msg: '🎄'.repeat(MAX_MSG), to: '🎅'.repeat(MAX_TO), from: '⛄'.repeat(MAX_FROM) }));
    expect(code.length).toBeGreaterThan(MAX_CODE);
    expect(code.length).toBeLessThanOrEqual(REJECT_CODE);
    // 그래도 받는 쪽은 열 수 있다(상한은 보내는 쪽 안내용)
    expect(decodeCard(code).ok).toBe(true);
  });
  it('손상된 링크는 모두 거절한다', () => {
    const good = encodeCard(card());
    const bad = [
      null,
      '',
      'abc',
      good.slice(0, -1),
      good.slice(0, Math.floor(good.length / 2)),
      good + 'A',
      good + 'AAAA',
      good.replace(/.$/, (c) => (c === 'B' ? 'C' : 'B')),
      good.slice(0, 3) + (good[3] === 'x' ? 'y' : 'x') + good.slice(4),
      good + '%',
      good.replace(/./, '+'),
      'A'.repeat(REJECT_CODE + 1),
      '_'.repeat(60),
      'A'.repeat(60),
    ];
    for (const b of bad) expect(decodeCard(b).ok, String(b)).toBe(false);
    expect(decodeCard('A'.repeat(REJECT_CODE + 1))).toEqual({ ok: false, reason: 'too-long' });
    expect(decodeCard(null)).toEqual({ ok: false, reason: 'empty' });
  });
  it('한 글자만 바꿔도(무작위 2,000번) 대부분 거절되고, 열려도 길이 제한을 지킨다', () => {
    const good = encodeCard(card({ msg: '내년에도 우리 자주 보자! 늘 고마워 ♡' }));
    const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let seed = 42;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let opened = 0;
    for (let k = 0; k < 2000; k++) {
      const i = Math.floor(rnd() * good.length);
      const ch = B[Math.floor(rnd() * 64)];
      if (ch === good[i]) continue;
      const r = decodeCard(good.slice(0, i) + ch + good.slice(i + 1));
      if (r.ok) {
        opened++;
        expect(charLen(r.card.msg)).toBeLessThanOrEqual(MAX_MSG);
        expect(charLen(r.card.to)).toBeLessThanOrEqual(MAX_TO);
        expect(Array.from(r.card.msg).every((ch) => { const cp = ch.codePointAt(0)!; return cp === 10 || (cp >= 32 && cp !== 127); })).toBe(true);
      }
    }
    expect(opened / 2000).toBeLessThan(0.01);
  });
  it('길이 제한: 받는 쪽은 상한을 넘는 칸·제어 문자·빈 호칭을 거절', () => {
    // 길이 칸을 직접 조작한 코드는 검사값에서 걸린다. 여기선 보내는 쪽 다듬기를 확인
    expect(tidy(card({ to: '  우리\n팀장님  ', msg: '\n\n\n\n안녕\n\n\n\n끝  ' }))).toEqual(card({ to: '우리 팀장님', msg: '안녕\n\n끝' }));
    expect(decodeCard(encodeCard(card({ to: '   ' }))).ok).toBe(false);
    expect(decodeCard(encodeCard(card({ msg: ' ' }))).ok).toBe(false);
    expect(charLen('👍🏽')).toBe(2);
    expect(charLen('가나다')).toBe(3);
  });
});

describe('안전: 금지어(욕설·비하·성적·위협)', () => {
  const hits = ['씨발 진짜', '씨 발', '씨1발', 'ㅅㅂ', '병신같이', '개새끼야', '존나 싫어', '좆같네', '지랄하네', '꺼지고 닥쳐', '미친놈아', '틀딱', '김치녀', '섹스', '따먹고 싶다', '죽여버린다', '칼로 찌를거야', '가만 안 둬', '뒤져라', '신상 털어버린다'];
  const fine = [
    '다섯 시 발표 잘해',
    '시발점에 다시 서자',
    '우리 시바견 사진 보내줄게',
    '새끼손가락 걸고 약속',
    '늦게까지 자지 말고 푹 쉬어',
    '보지 못했던 영화 같이 보자',
    '미친 듯이 고마워요',
    '죽어라 공부하더니 합격했네',
    '분위기 죽인다',
    '닥쳐오는 추위 조심해',
    '등신대 사진 찍자',
    '엄마를 졸라서 산 케이크',
    '불이 꺼져서 깜짝 놀랐어',
    '존경하는 팀장님',
    '보존나무 숲에 가 보자',
    '공시 바로 합격하길',
    '개 새 옷 샀어',
  ];
  it('잡아야 할 말 20개를 모두 잡는다', () => {
    for (const h of hits) expect(flagsOf(h).length, h).toBeGreaterThan(0);
  });
  it('오탐 없음: 평범한 말 17개는 통과', () => {
    for (const f of fine) expect(flagsOf(f), f).toEqual([]);
  });
  it('경고 문구에 종류가 들어간다', () => {
    expect(warnText('씨발')).toContain('욕설');
    expect(warnText('죽여버린다')).toContain('겁을 주는 말');
    expect(warnText('고마워')).toBe('');
  });
});

describe('안전: 개인정보', () => {
  it('전화번호·계좌번호·주민번호·이메일을 알아챈다', () => {
    expect(piiKinds('연락줘 010-1234-5678')).toEqual(['전화번호']);
    expect(piiKinds('01012345678로 전화해')).toContain('전화번호');
    expect(piiKinds('02-345-6789')).toEqual(['전화번호']);
    expect(piiKinds('국민 123456-78-901234 로 보내줘')).toEqual(['계좌번호']);
    expect(piiKinds('110123456789')).toContain('계좌번호');
    expect(piiKinds('900101-1234567')).toContain('주민등록번호');
    expect(piiKinds('me@example.com')).toEqual(['이메일 주소']);
  });
  it('날짜·시간·금액은 개인정보로 보지 않는다', () => {
    for (const s of ['2026년 12월 25일', '12/25 19:00에 만나', '3만 5천원', '2026-12-31', '100% 진심', '1:1로 얘기해']) expect(piiKinds(s), s).toEqual([]);
  });
});

describe('답장·선반', () => {
  it('답장 자동 채움: 받는 사람 = 보낸 사람 이름, 보내는 사람 = 내 이름, 장면은 그대로', () => {
    expect(replyDraft(card({ from: '지민', scene: 4 }), '수아')).toEqual({ scene: 4, to: '지민', msg: '', from: '수아' });
    expect(replyDraft(card({ from: '' }), '').to).toBe('');
  });
  it('선반 저장 → 복원(같은 카드는 한 번, 최근 것 먼저, 최대 60개)', () => {
    let d = emptyData();
    d = { ...d, onboarded: true, myName: '수아', received: addTo(d.received, card(), 1000) };
    d = { ...d, received: addTo(d.received, card({ from: '민호' }), 2000) };
    d = { ...d, received: addTo(d.received, card(), 3000) };
    d = { ...d, sent: addTo(d.sent, card({ to: '엄마', msg: PHRASES[3] }), 4000) };
    const back = restore(serialize(d));
    expect(back.onboarded).toBe(true);
    expect(back.myName).toBe('수아');
    expect(back.received.map((s) => [s.from, s.at])).toEqual([
      ['지민', 3000],
      ['민호', 2000],
    ]);
    expect(back.sent[0].msg).toBe(PHRASES[3]);
    let many = emptyData().sent;
    for (let i = 0; i < 70; i++) many = addTo(many, card({ msg: `메시지 ${i}` }), i);
    expect(many).toHaveLength(SHELF_MAX);
  });
  it('깨진 저장 값은 버린다', () => {
    expect(restore('{')).toEqual(emptyData());
    expect(restore(null)).toEqual(emptyData());
    const r = restore(JSON.stringify({ v: 1, o: true, r: [['깨진코드', 1], ['AAAA', 2], 3, [encodeCard(card()), 5]], s: 'x', n: 123 }));
    expect(r.received).toHaveLength(1);
    expect(r.sent).toEqual([]);
    expect(r.myName).toBe('');
  });
});

describe('D-day·특별한 날(한국 시간)', () => {
  it('12/25 0시 경계', () => {
    expect(ddays(KST('2026-12-24T23:59:59')).christmas).toBe(1);
    expect(specialOf(KST('2026-12-24T23:59:59'))).toBe(null);
    expect(ddays(KST('2026-12-25T00:00:00')).christmas).toBe(0);
    expect(specialOf(KST('2026-12-25T00:00:00'))).toBe('christmas');
    expect(specialOf(KST('2026-12-25T23:59:59'))).toBe('christmas');
    expect(specialOf(KST('2026-12-26T00:00:00'))).toBe(null);
    expect(ddays(KST('2026-12-26T00:00:00')).christmas).toBe(364);
  });
  it('1/1 0시 경계와 새해 D-day', () => {
    expect(ddays(KST('2026-12-31T23:59:59')).newyear).toBe(1);
    expect(ddays(KST('2027-01-01T00:00:00')).newyear).toBe(0);
    expect(specialOf(KST('2027-01-01T00:00:00'))).toBe('newyear');
    expect(specialOf(KST('2027-01-02T00:00:00'))).toBe(null);
    expect(ddays(KST('2027-01-02T00:00:00')).newyear).toBe(364);
    expect(ddays(KST('2026-12-02T20:00:00'))).toEqual({ christmas: 23, newyear: 30 });
  });
  it('배지 문구: 가까운 날 먼저, 당일은 인사', () => {
    expect(badges(KST('2026-12-02T09:00:00')).map((b) => b.text)).toEqual(['크리스마스 D-23', '새해 D-30']);
    expect(badges(KST('2026-12-25T10:00:00'))[0]).toEqual({ id: 'christmas', text: '오늘은 크리스마스', today: true });
    expect(badges(KST('2026-12-28T10:00:00'))[0].text).toBe('새해 D-4');
    expect(badges(KST('2027-01-01T00:00:01'))[0].text).toBe('오늘은 새해 첫날');
  });
  it('자정 갱신: 다음 자정까지 남은 시간이 정확하고, 기기 시간대와 무관', () => {
    const t = KST('2026-12-24T23:59:30');
    expect(msToMidnight(t)).toBe(30_000);
    expect(kstDay(t + msToMidnight(t))).toBe(kstDay(t) + 1);
    expect(specialOf(t + msToMidnight(t))).toBe('christmas');
    // UTC로 12/24 15:00 = 한국 12/25 0시
    expect(specialOf(Date.UTC(2026, 11, 24, 15, 0, 0))).toBe('christmas');
  });
});

describe('눈 물리', () => {
  it('처음엔 모두 쌓여 있고, 흔들면 떠오르고, 잔잔해지면 다시 바닥에 쌓인다', () => {
    const s = new SnowSim(400, 3);
    expect(s.flying()).toBe(0);
    s.shake(1, 0, 1);
    expect(s.flying()).toBeGreaterThan(300);
    expect(s.energy).toBeGreaterThan(0.5);
    for (let i = 0; i < 60 * 1; i++) s.step(1 / 60);
    expect(s.flying()).toBeGreaterThan(200);
    for (let i = 0; i < 60 * 24; i++) s.step(1 / 60);
    expect(s.flying()).toBeLessThan(400 * 0.08);
    expect(s.energy).toBeLessThan(0.01);
  });
  it('눈송이는 늘 유리 구 안, 바닥 위에 있다', () => {
    const s = new SnowSim(300, 9);
    for (let k = 0; k < 5; k++) {
      s.shake(k % 2 ? 1 : -1, 0.3, 1);
      for (let i = 0; i < 90; i++) {
        s.step(1 / 60);
        for (let j = 0; j < s.n; j++) {
          expect(Math.hypot(s.x[j], s.y[j])).toBeLessThanOrEqual(0.9551);
          expect(s.y[j]).toBeLessThanOrEqual(floorY(s.x[j]) + 1e-4);
        }
      }
    }
  });
  it('큰 끊김(dt 2초)에도 튀지 않는다', () => {
    const s = new SnowSim(200, 1);
    s.shake(1, 1, 1);
    s.step(2);
    for (let j = 0; j < s.n; j++) expect(Number.isFinite(s.x[j]) && Number.isFinite(s.y[j])).toBe(true);
  });
});

describe('공유 카드 글 줄바꿈', () => {
  it('너비를 넘지 않고, 넘치면 말줄임', () => {
    const m = (s: string) => Array.from(s).length * 10;
    const lines = wrapLines(m, '올해 정말 고마웠어요 내년에도 잘 부탁드립니다 늘 건강하세요', 100, 3);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const l of lines) expect(m(l)).toBeLessThanOrEqual(100);
    expect(lines[2].endsWith('…')).toBe(true);
    expect(wrapLines(m, '짧은 글', 100, 3)).toEqual(['짧은 글']);
  });
});

describe('검수 주의', () => {
  const srcDir = join(__dirname, '..');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      if (f.isDirectory()) walk(join(d, f.name));
      else if (/\.(ts|tsx)$/.test(f.name) && !f.name.endsWith('.test.ts')) files.push(join(d, f.name));
    }
  };
  walk(srcDir);
  it('화면·문구 소스 어디에도 종교 색·점수·보상·민감 주제 말이 없다', () => {
    for (const f of files) {
      const src = readFileSync(f, 'utf8').replace(/export const BANNED_UI = \[[^\]]*\];/, '');
      for (const w of BANNED_UI) expect(src.includes(w), `${f}: ${w}`).toBe(false);
    }
    for (const p of PHRASES) for (const w of BANNED_UI) expect(p.includes(w)).toBe(false);
  });
  it('서버로 보내는 코드가 없다(fetch는 공유 이미지 data URL 변환에만)', () => {
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|https?:\/\/(?!www\.w3\.org)/);
      const fetches = src.match(/fetch\(/g) ?? [];
      if (fetches.length) expect(src).toContain('fetch(dataUrl)');
    }
  });
});

// ── 독립 검수(2026-12-02)에서 더한 것 ──
describe('독립 검수: 링크 왕복 36가지', () => {
  const msgs = [
    '안녕', '👨‍👩‍👧‍👦 가족 모두 건강하자', '🏳️‍🌈', '👍🏽👍🏿', '🇰🇷🇯🇵🇺🇸', '줄\n바꿈\n\n두 줄', '"큰따옴표" \'작은따옴표\'', '100% 진심', 'A&B&C', '#해시 #태그',
    '1+1=2', '끝 공백   ', '   앞 공백', '가'.repeat(MAX_MSG), '<script>alert(1)</script>', 'javascript:alert(1)', '%E0%A4%A 깨진 퍼센트', 'a=b&s=x', '?s=abc#frag', 'é 조합 é',
    '한자 漢字 かな', 'ㅋㅋㅋㅋ ㅠㅠ ㅎㅎ', '♡♥★☆❤…', '​제로폭', '\\백슬래시', '~!@#$%^&*()_+{}|:<>?', '`backtick`', '🎄❄️☃️ 메리 크리스마스', ' 앞 nbsp', '𝓜𝓪𝓽𝓱 글꼴',
    '탭\t문자', 'RTL ‮ 뒤집기', '\ud800짝 없는 서로게이트', '줄\r\n윈도 줄바꿈', '<img src=x onerror=alert(1)>', 'ㅎ'.repeat(MAX_MSG),
  ];
  it('만들기 → 링크(URL로 파싱) → 받기 결과가 보낸 사람이 미리보기에서 본 글과 한 글자도 다르지 않다', () => {
    expect(msgs.length).toBeGreaterThanOrEqual(36);
    for (const m of msgs) {
      for (const to of ['팀장님', '👨‍👩‍👧 엄마', '<b>x</b>']) {
        const c = { scene: 3, to, msg: m, from: '지민\t& co' };
        const t = tidy(c);
        const code = encodeCard(c);
        const url = new URL(`https://example.test/app${linkQuery(code)}`);
        expect(url.search).toBe(`?s=${code}`);
        const r = decodeCard(codeFromSearch(url.search));
        expect(r, JSON.stringify(m)).toEqual({ ok: true, card: t });
      }
    }
  });
  it('탭·글 방향 문자·짝 없는 서로게이트는 보내기 전에 지워져 링크가 깨지지 않는다', () => {
    expect(tidy(card({ msg: '탭\t문자' })).msg).toBe('탭 문자');
    expect(tidy(card({ msg: 'a‮b⁦c' })).msg).toBe('abc');
    expect(tidy(card({ msg: '\ud800가' })).msg).toBe('가');
    expect(tidy(card({ msg: '가\u0007나\u0085다' })).msg).toBe('가나다');
    expect(sanitize('👨‍👩‍👧‍👦')).toBe('👨‍👩‍👧‍👦');
  });
  it('120자 한글은 카톡·토스 공유에서 안전한 길이(400자 미만)', () => {
    expect(encodeCard(card({ to: '나'.repeat(MAX_TO), msg: '가'.repeat(MAX_MSG), from: '다'.repeat(MAX_FROM) })).length).toBeLessThan(400);
  });
  it('조작된 링크: 다른 장면 번호·스크립트 문자열·거대한 값은 열지 않는다', () => {
    const good = encodeCard(card({ scene: 1 }));
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_') {
      if (ch === good[0]) continue;
      // 첫 글자 = 판(3비트) + 장면(3비트): 장면만 바꿔도 검사값에서 걸린다
      expect(decodeCard(ch + good.slice(1)).ok, ch).toBe(false);
    }
    for (const s of ['<script>alert(1)</script>', 'javascript:alert(1)', '%3Cscript%3E', 'A'.repeat(100_000), `${good}<`, ' ' + good]) expect(decodeCard(s).ok).toBe(false);
    expect(codeFromSearch('?s=%3Cscript%3E')).toBe('<script'); // 0.1.1: 끝에 붙은 기호는 떼어 낸다
    expect(decodeCard(codeFromSearch('?s=%3Cscript%3E')).ok).toBe(false);
  });
  it('화면에 HTML로 넣는 코드가 없다(React 글자로만 그린다)', () => {
    const src = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8') + readFileSync(join(__dirname, '..', 'GlobeCanvas.tsx'), 'utf8');
    expect(src).not.toMatch(/dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
  });
});

describe('독립 검수: 안전 필터 표', () => {
  // 띄어쓰기·자모 분리·초성·변형 철자·영어 자판 포함
  const bad = [
    '씨발', '씨 발 놈아', 'ㅅ ㅂ', 'ㅆㅂ', '시1발', '시.발', '씨바', '십새끼', '개새끼', '개 새 끼', '개색기', '병신', '븅신', 'ㅂㅅ', '존나 싫어', '졸라 짜증', 'ㅈㄴ', '좆같네', '지랄하네', 'ㅈㄹ',
    '닥쳐', '꺼져', '미친놈', '미친년', 'ㅁㅊ', '엠창', '느금마', '니애미', '애미 없는', '틀딱', '한남충', '김치녀', '짱깨', '장애인 새끼', '등신', '또라이', '섹스하자', '야동 보내', '따먹고 싶다', '몸매 보여줘',
    '가슴 만지고 싶어', '죽여버린다', '죽일 거야', '뒤져라', '디져', '칼로 찔러버린다', '집 주소 알아', '자살해', '엿 먹어', '썅', 'fuck you', 'shit', 'ㅄ', '븅딱', 'ㅗ', 'sibal', 'tlqkf', '시ㅂ', 'ㅅ1ㅂ', '개.새.끼',
    '병 신', '씌발', '쒸발', '쉬발', '시빨', 'ㅈ같다', '엿같다', '좃', '염병할', '씹새끼',
  ];
  // 일상 문장(오탐이 나기 쉬운 말 위주)
  const fine = [
    '시발점', '시발역에서 만나', '개발 일정 끝', '다섯 시 발표', '죽어라 공부했어', '미친 듯이 좋아', '시바견 귀여워', '새끼손가락 걸고 약속', '새끼 고양이', '자지 말고 일찍 와',
    '보지 마', '분위기 죽인다', '닥쳐오는 추위', '등신대 샀어', '엄마를 졸라서', '불이 꺼져서', '개새해 복', '공시 바로 합격', '존경합니다', '보존해 주세요',
    '신발 샀어', '씨앗을 심어', '십 년 만이야', '병원 다녀왔어', '미친 척하고 고백', '맛이 죽여준다', '개꿀잼', '개좋아', '존맛', '졸업 축하해',
    '한남동에서 보자', '김치찌개 먹자', '장애물 넘기', '시베리아 추위', '섹시한 목소리', '뒤져 봐도 없네', '칼국수 먹자', '주소 알려줘', '팀장님 감사합니다', '엿기름',
    '쌍둥이', '새끼줄', '개나리', '시발택시', '죽도록 사랑해', '죽을 만큼 웃었어', '꼴찌 탈출', '씹어 먹어', '껌 씹다가', '꺼져가는 불씨',
    '촛불이 꺼져도', '졸라맨', '디저트 먹자', 'push it real good', '다섯 시 빨리 와', '쉬는 날 발 마사지', '웃겨 죽어', '지랄탄', '등신불', '성관계자 여러분',
  ];
  it(`잡아야 할 말 ${bad.length}개를 모두 잡는다`, () => {
    expect(bad.length).toBeGreaterThanOrEqual(30);
    expect(bad.filter((b) => flagsOf(b).length === 0)).toEqual([]);
  });
  it(`일상 문장 ${fine.length}개는 하나도 막지 않는다`, () => {
    expect(fine.length).toBeGreaterThanOrEqual(30);
    expect(fine.filter((f) => flagsOf(f).length > 0)).toEqual([]);
  });
  it('경고 문구의 조사: 받침 따라 로/으로', () => {
    expect(euro('욕설')).toBe('로');
    expect(euro('표현')).toBe('으로');
    expect(euro('말')).toBe('로');
    expect(warnText('섹스')).toContain('성적인 표현으로 보일');
    expect(warnText('씨발')).toContain('욕설로 보일');
  });
  it('개인정보: +82 전화번호도 알아채고, 이메일은 "숫자"라고 부르지 않는다', () => {
    expect(piiKinds('+82 10-1234-5678')).toEqual(['전화번호']);
    expect(piiKinds('010.1234.5678')).toEqual(['전화번호']);
    expect(piiKinds('900101 - 2345678')).toEqual(['주민등록번호']);
    expect(piiKinds('3333-01-1234567')).toEqual(['계좌번호']);
    expect(piiText('me@example.com')).toContain('이메일 주소처럼 보이는 내용이');
    for (const s of ['010-12-34', '20261225', '1,000,000원', '1234-5678']) expect(piiKinds(s), s).toEqual([]);
  });
});

describe('독립 검수: 날짜·저장·문구', () => {
  it('철 지난 배지(D-344 등)는 숨기고, 12/26~12/31은 새해만, 1월 중순은 없음', () => {
    expect(badges(KST('2026-12-24T23:59:59')).map((b) => b.text)).toEqual(['크리스마스 D-1', '새해 D-8']);
    expect(badges(KST('2026-12-26T00:00:00')).map((b) => b.text)).toEqual(['새해 D-6']);
    expect(badges(KST('2026-12-31T23:59:59')).map((b) => b.text)).toEqual(['새해 D-1']);
    expect(badges(KST('2027-01-01T00:00:00')).map((b) => b.text)).toEqual(['오늘은 새해 첫날']);
    expect(badges(KST('2027-01-02T00:00:00'))).toEqual([]);
    expect(badges(KST('2027-01-15T12:00:00'))).toEqual([]);
    expect(badges(KST('2027-10-26T12:00:00')).map((b) => b.text)).toEqual(['크리스마스 D-60']);
    expect(BADGE_DAYS).toBe(60);
  });
  it('저장된 내 이름은 이모지를 반으로 자르지 않는다', () => {
    const r = restore(JSON.stringify({ v: 1, o: true, r: [], s: [], n: '가나다라마바사아자👨‍👩‍👧', m: false }));
    expect(r.myName).toBe('가나다라마바사아자👨');
    expect(r.myName).not.toMatch(/\p{Cs}/u);
  });
  it('추천 문구: 상황별(부모님·연인·팀장님·친구) 문구가 있다', () => {
    expect(PHRASES.some((p) => p.includes('엄마 아빠'))).toBe(true);
    expect(PHRASES.some((p) => p.includes('사랑해'))).toBe(true);
    expect(PHRASES.some((p) => p.includes('이끌어 주셔서'))).toBe(true);
  });
});

describe('0.1.1 다듬기: 받은 링크 튼튼하게', () => {
  const good = encodeCard(card({ msg: '메리 🎄 해피 뉴이어 👨‍👩‍👧‍👦🇰🇷 고마워요 ♡\n내년에도 잘 부탁해요' }));
  it('이모지·줄바꿈 카드: URL로 만들고 다시 읽어도 한 글자도 안 틀린다', () => {
    const u = new URL(`https://example.invalid/${linkQuery(good)}`);
    const r = decodeCard(codeFromSearch(u.search));
    expect(r.ok && r.card.msg).toBe('메리 🎄 해피 뉴이어 👨‍👩‍👧‍👦🇰🇷 고마워요 ♡\n내년에도 잘 부탁해요');
  });
  it('메신저가 링크 끝에 붙인 마침표·괄호·따옴표·공백·한글이 있어도 열린다', () => {
    for (const tail of ['.', ')', '"', '!', ' ', '%20', '%E3%80%82', '>', '…', '요']) {
      const r = decodeCard(codeFromSearch(`?s=${good}${tail}`));
      expect(r.ok, tail).toBe(true);
    }
    // 다른 꼬리표가 뒤에 붙어도
    expect(decodeCard(codeFromSearch(`?s=${good}&utm_source=x`)).ok).toBe(true);
    expect(decodeCard(codeFromSearch(`?ref=a&s=${good}`)).ok).toBe(true);
  });
  it('이상한 주소·값은 앱을 멈추지 않고 거절로 끝난다', () => {
    const odd = ['?s=', '?s', '?s=%', '?s=%E0%A4%A', '?s=😀😀', '?s=<script>alert(1)</script>', '?s=' + 'A'.repeat(100_000), '?s=' + '!'.repeat(50_000) + 'A', '?s=%00%01', '?s=‮', 's=abc', ''];
    for (const q of odd) {
      const t0 = Date.now();
      expect(() => decodeCard(codeFromSearch(q))).not.toThrow();
      const r = decodeCard(codeFromSearch(q));
      expect(r.ok, q.slice(0, 30)).toBe(false);
      expect(Date.now() - t0).toBeLessThan(500);
    }
    expect(decodeCard(undefined).ok).toBe(false);
    expect(decodeCard(null).ok).toBe(false);
    expect(decodeCard(123 as unknown as string).ok).toBe(false);
    expect(codeFromSearch('?t=1')).toBeNull();
  });
  it('거대한 꼬리표는 too-long, 잘린 꼬리표는 broken', () => {
    expect(decodeCard(codeFromSearch('?s=' + 'A'.repeat(REJECT_CODE + 1)))).toEqual({ ok: false, reason: 'too-long' });
    expect(decodeCard(good.slice(0, good.length - 3))).toEqual({ ok: false, reason: 'broken' });
  });
  it('이모지만 가득해도 왕복이 정확하고, 상한 안이면 받는 쪽에서 열린다', () => {
    const emo = Array.from({ length: MAX_MSG }, (_, i) => String.fromCodePoint(0x1f600 + (i % 60))).join('');
    const c = encodeCard(card({ msg: emo }));
    const r = decodeCard(c);
    expect(r.ok && r.card.msg).toBe(emo);
    expect(c.length).toBeLessThanOrEqual(REJECT_CODE);
  });
});

describe('0.1.1 다듬기: 필터·호환성', () => {
  it('글자 사이 숫자를 끼운 욕도 잡고, 숫자 낀 일상 문장은 통과', () => {
    for (const s of ['씨1발', '씨12발', '병1신', '개1새1끼']) expect(flagsOf(s).length, s).toBeGreaterThan(0);
    for (const s of ['2시 1발 쏘기 대회 아님', '오후 3시 반에 봐요', '1등 축하해']) expect(flagsOf(s), s).toEqual([]);
  });
  it('받은 링크에 금지어가 들어 있으면 거절 대상이 된다(이모지·띄어쓰기로 숨겨도)', () => {
    for (const msg of ['씨🎄발 고마워', 'ㅅ ㅂ 진짜', '개 새 끼야']) {
      const r = decodeCard(encodeCard(card({ msg })));
      expect(r.ok).toBe(true);
      if (r.ok) expect(flagsOf(`${r.card.to}\n${r.card.msg}\n${r.card.from}`).length, msg).toBeGreaterThan(0);
    }
  });
  it('개인정보 경고는 문장 맨 앞·중간·여러 개에서도 동작', () => {
    expect(piiKinds('010-1234-5678')).toEqual(['전화번호']);
    expect(piiKinds('번호는010-1234-5678이고 메일은 a@b.co')).toEqual(['전화번호', '이메일 주소']);
    expect(piiKinds('110-123-456789 로 보내줘')).toEqual(['계좌번호']);
    expect(piiKinds('12345678901234567')).toEqual([]); // 17자리는 계좌로 보지 않음
    expect(piiKinds('2026-12-31 오후 7시')).toEqual([]);
  });
  it('앱 소스에 iOS 16.3 이하가 읽지 못하는 정규식 뒤돌아보기((?<=, (?<!)가 없다', () => {
    const dir = join(__dirname, '..');
    const files = [...readdirSync(dir).map((f) => join(dir, f)), ...readdirSync(__dirname).map((f) => join(__dirname, f))].filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));
    for (const f of files) {
      const code = readFileSync(f, 'utf8')
        .split('\n')
        .filter((l) => !l.trim().startsWith('//'))
        .join('\n');
      expect(/\(\?<[=!]/.test(code), f).toBe(false);
    }
  });
  it('보내기 전 다듬기: 호칭에 HTML·제어 문자가 있어도 글자 그대로 왕복(화면은 텍스트로만)', () => {
    const c = tidy(card({ to: '<b>팀장</b>', from: 'a\u0007b' }));
    expect(c.from).toBe('ab');
    const r = decodeCard(encodeCard(card({ to: '<b>팀장</b>' })));
    expect(r.ok && r.card.to).toBe('<b>팀장</b>');
  });
});
