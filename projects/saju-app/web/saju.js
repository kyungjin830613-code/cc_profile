// 만세력 계산 (리야, 12-28). projects/saju-report/manse/manse.py 를 그대로 옮김.
// 휴대폰 안에서만 계산한다. 입력한 생년월일은 어디에도 보내지 않는다.
// 필요: data.js (JIE_Y0, JIE, LUNAR)
(function (root) {
  const STEMS = '갑을병정무기경신임계', BRANCHES = '자축인묘진사오미신유술해';
  const STEMS_HJ = '甲乙丙丁戊己庚辛壬癸', BRANCHES_HJ = '子丑寅卯辰巳午未申酉戌亥';
  const ANIMALS = '쥐 소 호랑이 토끼 용 뱀 말 양 원숭이 닭 개 돼지'.split(' ');
  const ELEMENTS = ['목', '화', '토', '금', '수'];
  const STEM_EL = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  const BRANCH_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];
  const DST = [
    [[1948, 6, 1, 0], [1948, 9, 13, 0]], [[1949, 4, 3, 0], [1949, 9, 11, 0]],
    [[1950, 4, 1, 0], [1950, 9, 10, 0]], [[1951, 5, 6, 0], [1951, 9, 9, 0]],
    [[1955, 5, 5, 0], [1955, 9, 9, 0]], [[1956, 5, 20, 0], [1956, 9, 30, 0]],
    [[1957, 5, 5, 0], [1957, 9, 22, 0]], [[1958, 5, 4, 0], [1958, 9, 21, 0]],
    [[1959, 5, 3, 0], [1959, 9, 20, 0]], [[1960, 5, 1, 0], [1960, 9, 18, 0]],
    [[1987, 5, 10, 2], [1987, 10, 11, 3]], [[1988, 5, 8, 2], [1988, 10, 9, 3]],
  ];
  const mins = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h, mi) / 60000;

  function koreaOffset(y, m, d, h, mi) {
    const t = mins(y, m, d, h, mi);
    let base = 540;
    if ((t >= mins(1908, 4, 1) && t < mins(1912, 1, 1)) || (t >= mins(1954, 3, 21) && t < mins(1961, 8, 10))) base = 510;
    for (const [s, e] of DST) if (t >= mins(...s) && t < mins(...e)) return [base + 60, true];
    return [base, false];
  }
  function jdn(y, m, d) {
    const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  const dayIndex = (y, m, d) => (jdn(y, m, d) + 49) % 60;
  function jdnToDate(j) { const t = new Date((j - 2440588) * 86400000); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }

  function lunarToSolar(y, m, d, leap) {
    for (let i = 0; i < LUNAR.length - 1; i++) {
      const [ly, lm, lp, start] = LUNAR[i];
      if (ly === y && lm === m && !!lp === !!leap) {
        const len = LUNAR[i + 1][3] - start;
        if (d < 1 || d > len) throw new Error('그 달은 ' + len + '일까지 있어요.');
        return jdnToDate(start + d - 1);
      }
    }
    throw new Error(leap ? '그해에는 그 윤달이 없어요.' : '음력 날짜를 다시 확인해 주세요.');
  }
  function solarToLunar(y, m, d) {
    const j = jdn(y, m, d);
    for (let i = LUNAR.length - 2; i >= 0; i--) if (LUNAR[i][3] <= j) return [LUNAR[i][0], LUNAR[i][1], j - LUNAR[i][3] + 1, !!LUNAR[i][2]];
    return null;
  }
  function relation(me, other) {
    const i = ELEMENTS.indexOf(me), j = ELEMENTS.indexOf(other);
    if (i === j) return 'same';
    if ((i + 1) % 5 === j) return 'igen';
    if ((i + 2) % 5 === j) return 'ictl';
    if ((j + 2) % 5 === i) return 'ctlme';
    return 'genme';
  }
  const TG = { same: ['비견', '겁재'], igen: ['식신', '상관'], ictl: ['편재', '정재'], ctlme: ['편관', '정관'], genme: ['편인', '정인'] };
  const tenGod = (ds, s) => TG[relation(STEM_EL[ds], STEM_EL[s])][ds % 2 === s % 2 ? 0 : 1];

  // y,m,d: 생일, hh/mi: 시각(모르면 hh=null), lunar/leap: 음력 입력
  function calc(y, m, d, hh = null, mi = 0, opt = {}) {
    const notes = [];
    if (y < 1930 || y > 2030) throw new Error('1930년~2030년생까지 볼 수 있어요.');
    if (opt.lunar) {
      [y, m, d] = lunarToSolar(y, m, d, opt.leap);
      notes.push('양력으로 바꾸면 ' + y + '년 ' + m + '월 ' + d + '일');
    } else {
      const t = new Date(Date.UTC(y, m - 1, d));
      if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) throw new Error('없는 날짜예요. 다시 확인해 주세요.');
    }
    const known = hh !== null && hh !== undefined;
    const lh = known ? hh : 12, lm = known ? mi : 0;
    const [off, dst] = koreaOffset(y, m, d, lh, lm);
    if (dst && known) notes.push('서머타임 기간이라 1시간을 빼서 계산했어요');
    const utc = mins(y, m, d, lh, lm) - off;

    let iy = y;
    if (utc < JIE[y - JIE_Y0][1]) iy -= 1;
    const ys = ((iy - 4) % 10 + 10) % 10, yb = ((iy - 4) % 12 + 12) % 12;

    let last = -1;
    for (const yy of [y - 1, y]) JIE[yy - JIE_Y0].forEach((t, k) => { if (t <= utc) last = k; });
    const miIdx = (last + 11) % 12; // 소한(0) → 축월(11), 입춘(1) → 인월(0)
    const month = [(ys * 2 + 2 + miIdx) % 10, (miIdx + 2) % 12];

    let di, hour = null;
    if (known) {
      const sl = utc + 540 - 32; // 서울 경도 보정
      const t = new Date(sl * 60000);
      const h = t.getUTCHours() + t.getUTCMinutes() / 60;
      di = dayIndex(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
      const hb = Math.floor((h + 1) / 2) % 12;
      let sd = di % 10;
      if (h >= 23) { sd = (sd + 1) % 10; notes.push('밤 11시 이후(야자시) 출생: 일주는 그날, 시주 천간은 다음 날 기준'); }
      hour = [(sd * 2 + hb) % 10, hb];
    } else di = dayIndex(y, m, d);
    const day = [di % 10, di % 12];

    const pillars = { hour, day, month, year: [ys, yb] };
    const el = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    for (const p of Object.values(pillars)) if (p) { el[STEM_EL[p[0]]]++; el[BRANCH_EL[p[1]]]++; }
    return {
      solar: [y, m, d], lunar: solarToLunar(y, m, d), known, pillars, elements: el, notes,
      animal: ANIMALS[yb], dayStem: day[0], yearGod2027: tenGod(day[0], 3),
    };
  }
  const name = (p, hj) => p ? (hj ? STEMS_HJ[p[0]] + BRANCHES_HJ[p[1]] : STEMS[p[0]] + BRANCHES[p[1]]) : null;
  const api = { calc, name, STEMS, BRANCHES, STEMS_HJ, BRANCHES_HJ, STEM_EL, BRANCH_EL, ELEMENTS, tenGod, BRANCH_MAIN_STEM };
  if (typeof module !== 'undefined') module.exports = api; else root.Saju = api;
})(this);
