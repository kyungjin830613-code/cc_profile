// 크몽 대표·상세 이미지 만들기 (리야, 2026-12-23)
// 실행: node store/make_store.cjs   (먼저 samples/ PDF가 있어야 함. 쪽 그림은 pdftoppm으로 뽑음)
// 대표: 652x488(크몽 4:3 규격) + 2배 1304x976 / 상세: 가로 860px 3장
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = __dirname;
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'saju-store-'));
const F = 'file://' + path.join(ROOT, 'fonts');

function pages(pdf, list, prefix) {
  for (const n of list) execFileSync('pdftoppm', ['-q', '-r', '110', '-png', '-f', String(n), '-l', String(n), '-singlefile', path.join(ROOT, 'samples', pdf), path.join(TMP, `${prefix}${n}`)]);
}
pages('sample1_mother_60s_full.pdf', [1, 3, 5, 7, 14, 16], 'm');
pages('sample5_parents_gung.pdf', [1, 5], 'g');
pages('sample4_mother_lite.pdf', [1], 'l');
const img = (n) => 'file://' + path.join(TMP, n + '.png');

const base = `@font-face{font-family:P;font-weight:400;src:url(${F}/Pretendard-Regular.otf)}
@font-face{font-family:P;font-weight:600;src:url(${F}/Pretendard-SemiBold.otf)}
@font-face{font-family:P;font-weight:700;src:url(${F}/Pretendard-Bold.otf)}
*{box-sizing:border-box;margin:0}body{font-family:P;word-break:keep-all;color:#3a2a24}
.pgimg{border-radius:10px;box-shadow:0 14px 30px #8a3b2e40;border:1px solid #e9d6c8;background:#fff}
.tag{display:inline-block;background:#8a3b2e;color:#fff;font-weight:700;border-radius:40px}
.y{color:#c0442f}`;

const MAIN = (s) => `<div style="width:652px;height:488px;transform:scale(${s});transform-origin:0 0;background:linear-gradient(135deg,#fff3e6 0%,#fbd9c6 100%);position:relative;overflow:hidden">
<div style="position:absolute;left:50px;top:52px;width:330px">
<span class="tag" style="font-size:19px;padding:7px 18px">부모님 선물</span>
<div style="font-size:47px;font-weight:700;line-height:1.18;margin-top:16px">큰 글씨<br><span class="y">2027</span><br>신년운세</div>
<div style="font-size:21px;font-weight:600;margin-top:16px;color:#6b4a3e">돋보기 없이 읽는<br>사주 리포트 PDF</div>
<div style="margin-top:20px;display:flex;gap:8px;font-size:15px;font-weight:700;color:#8a3b2e">
<span style="background:#fff;border:2px solid #e9b8a6;border-radius:8px;padding:5px 10px">본문 17pt</span>
<span style="background:#fff;border:2px solid #e9b8a6;border-radius:8px;padding:5px 10px">쉬운 우리말</span>
<span style="background:#fff;border:2px solid #e9b8a6;border-radius:8px;padding:5px 10px">16쪽</span></div></div>
<img class="pgimg" src="${img('m1')}" style="position:absolute;right:58px;top:50px;width:210px;transform:rotate(4deg)">
<img class="pgimg" src="${img('m7')}" style="position:absolute;right:205px;top:238px;width:140px;transform:rotate(-6deg)">
</div>`;

const D1 = `<div style="width:860px;background:linear-gradient(180deg,#fff6ec,#fde3d3);padding:70px 60px 60px">
<span class="tag" style="font-size:22px;padding:9px 22px">2027 정미년 · 부모님 선물</span>
<h1 style="font-size:58px;line-height:1.22;margin:26px 0 18px">작은 글씨 운세 앱,<br>부모님은 <span class="y">못 읽으셨죠?</span></h1>
<p style="font-size:24px;line-height:1.7;color:#5a4038">본문 글자를 <b>17포인트</b>로 키우고, 어려운 한자 풀이 대신<br><b>쉬운 우리말</b>로 쓴 2027 신년운세·사주 리포트예요.</p>
<div style="display:flex;gap:26px;align-items:flex-end;margin-top:40px">
<img class="pgimg" src="${img('m1')}" style="width:360px">
<div style="flex:1">
<div style="background:#fff;border-radius:18px;padding:22px 24px;border:2px solid #eed3c2">
<div style="font-size:18px;color:#8a7d74">일반 운세 앱 글씨</div>
<div style="font-size:13px;color:#555;margin:6px 0 16px">올해는 재물운이 상승하며 귀인의 도움으로…</div>
<div style="font-size:18px;color:#8a7d74">우리 리포트 글씨</div>
<div style="font-size:26px;font-weight:700;color:#3a2a24;line-height:1.5;margin-top:6px">도움과 좋은 소식이<br>들어오는 달이에요.</div></div>
<div style="margin-top:20px;font-size:22px;line-height:1.9;font-weight:600">✔ 휴대폰으로 바로 보기<br>✔ A4로 뽑아 드리기<br>✔ 하루 안에 PDF 전달</div>
</div></div>
<p style="font-size:16px;color:#8a7d74;margin-top:34px">※ 화면은 가상 인물 샘플입니다. 재미·참고용 콘텐츠이며 건강·투자 판단을 하지 않습니다.</p></div>`;

const toc = ['표지', '읽는 법 · 계산 기준', '나의 사주 한눈에', '타고난 성향', '2027년 총운', '2027년, 이렇게 보내세요', '월별 운세 1~12월 (6쪽)', '생활 습관 조언', '재물 · 살림', '가족 · 관계', '행운 색 · 숫자 · 마무리'];
const D2 = `<div style="width:860px;background:#fffdf9;padding:70px 60px 60px">
<span class="tag" style="font-size:22px;padding:9px 22px">무엇이 들어 있나요</span>
<h2 style="font-size:46px;margin:22px 0 26px;line-height:1.25">전체판 16쪽 구성</h2>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 22px">
${toc.map((t, i) => `<div style="display:flex;gap:14px;align-items:center;font-size:23px;font-weight:600;padding:10px 0;border-bottom:1px dashed #e5d3c6"><span style="width:40px;height:40px;border-radius:10px;background:#8a3b2e;color:#fff;display:grid;place-items:center;font-size:19px">${i + 1}</span>${t}</div>`).join('')}
</div>
<h3 style="font-size:30px;margin:46px 0 20px">샘플 쪽 미리 보기</h3>
<div style="display:flex;gap:18px;justify-content:space-between">
${['m3', 'm7', 'm16'].map((n, i) => `<div style="text-align:center"><img class="pgimg" src="${img(n)}" style="width:236px"><div style="font-size:19px;margin-top:10px;font-weight:600">${['사주 한눈에', '월별 운세', '행운 색 · 숫자'][i]}</div></div>`).join('')}
</div>
<p style="font-size:17px;color:#8a7d74;margin-top:28px">※ 가상 인물 샘플. 해는 입춘, 달은 절기 시각 기준으로 계산하고 공개 만세력 자료 3곳과 대조해 검증했어요.</p></div>`;

const rows = [
  ['대상', '1명', '1명', '2명'], ['쪽수 (A4, 본문 17pt)', '10쪽', '16쪽', '12쪽'],
  ['사주 한눈에 표', '✔', '✔', '✔ 두 분'], ['2027년 총운', '✔', '✔ 2쪽', '✔ 각자'],
  ['월별 운세 12개월', '✔', '✔', '두 분 나란히'], ['타고난 성향', '-', '✔', '-'],
  ['생활 습관 · 재물 · 가족', '-', '✔', '서로 채워 주는 기운'], ['궁합(재미용 점수)', '-', '-', '✔'],
  ['행운 색 · 숫자', '✔', '✔', '✔ 두 분'], ['작업 기간', '1일', '1일', '2일']];
const D3 = `<div style="width:860px;background:linear-gradient(180deg,#fff6ec,#fffdf9);padding:70px 50px 60px">
<span class="tag" style="font-size:22px;padding:9px 22px">패키지 비교</span>
<h2 style="font-size:46px;margin:22px 0 30px;line-height:1.25">우리 부모님께 맞는 구성</h2>
<table style="width:100%;border-collapse:separate;border-spacing:0;font-size:21px;background:#fff;border-radius:18px;overflow:hidden;border:2px solid #eed3c2">
<tr>${['', 'STANDARD<br><b style="font-size:20px">신년운세 요약</b>', 'DELUXE<br><b style="font-size:20px">사주+신년운세</b>', 'PREMIUM<br><b style="font-size:20px">부부·가족 궁합</b>'].map((h, i) => `<th style="padding:18px 10px;background:${i === 2 ? '#8a3b2e' : '#3a2a24'};color:#fff;font-weight:600;font-size:17px;line-height:1.5">${h}</th>`).join('')}</tr>
<tr><td style="padding:16px;font-weight:700">가격</td>${['5,000원', '9,900원', '14,900원'].map((p, i) => `<td style="text-align:center;font-size:30px;font-weight:700;color:${i === 1 ? '#c0442f' : '#3a2a24'};background:${i === 1 ? '#fff3e6' : '#fff'}">${p}</td>`).join('')}</tr>
${rows.map((r) => `<tr>${r.map((c, i) => `<td style="padding:14px ${i ? 8 : 16}px;border-top:1px solid #f0e2d8;${i ? 'text-align:center;' : 'font-weight:600;'}${i === 2 ? 'background:#fff3e6;' : ''}">${c}</td>`).join('')}</tr>`).join('')}
</table>
<div style="display:flex;gap:18px;margin-top:34px;align-items:center">
<img class="pgimg" src="${img('l1')}" style="width:170px"><img class="pgimg" src="${img('m1')}" style="width:170px"><img class="pgimg" src="${img('g1')}" style="width:170px">
<p style="font-size:20px;line-height:1.7;flex:1">설 명절 선물로는<br><b class="y">DELUXE 전체판</b>을,<br>두 분께 함께 드리려면<br><b class="y">PREMIUM 궁합판</b>을 권해요.</p></div>
<p style="font-size:16px;color:#8a7d74;margin-top:28px">※ 재미·참고용 콘텐츠입니다. 주문 정보는 리포트 제작에만 쓰고 전달 후 7일 안에 파기해요.</p></div>`;

(async () => {
  const b = await chromium.launch();
  const shot = async (html, file, w, h, scale = 1) => {
    const p = await b.newPage({ viewport: { width: w, height: h || 600 }, deviceScaleFactor: 1 });
    const hf = path.join(TMP, file + '.html');
    fs.writeFileSync(hf, `<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head><body>${html}</body></html>`);
    await p.goto('file://' + hf, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const el = await p.$('body > div');
    const bb = await el.boundingBox();
    if (!h) await p.setViewportSize({ width: w, height: Math.ceil(bb.height) });
    await p.screenshot({ path: path.join(OUT, file), clip: { x: 0, y: 0, width: w, height: h || Math.ceil(bb.height) } });
    await p.close();
  };
  await shot(MAIN(1), 'kmong_main_652x488.png', 652, 488);
  await shot(MAIN(2), 'kmong_main_1304x976.png', 1304, 976);
  await shot(D1, 'detail_01_cover.png', 860);
  await shot(D2, 'detail_02_toc_sample.png', 860);
  await shot(D3, 'detail_03_packages.png', 860);
  await b.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('done');
})();
