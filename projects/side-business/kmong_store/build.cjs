// 크몽 '소상공인 홈페이지 제작' 대표 이미지 + 상세 이미지 만들기
// 실행: node build.cjs            (이 폴더에 PNG 생성)
//       CHECK=1 node build.cjs    (+ 글꼴에 없는 글자 목록을 _glyphs.txt로 남김 → 확인 후 지움)
// 필요: playwright(chromium). 글꼴·스크린샷은 ../../homepage-portfolio 안의 파일만 씀(외부 요청 없음).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const OUT = __dirname;
const PF = path.join(__dirname, '..', '..', 'homepage-portfolio');
const u = (p) => `file://${path.join(PF, p)}`;
const shot = (site, size) => u(`${site}/screens/${size}.jpg`);

// ---------- 공통 스타일 ----------
const C = { ink: '#222', sub: '#555', mute: '#8a8580', line: '#e7e2dc', soft: '#f7f4ef', wood: '#8B5E3C', woodL: '#C79A72', dark: '#1f1c1a' };
const fonts = `
@font-face{font-family:P;font-weight:400;src:url(${u('interior/fonts/Pretendard-Regular.subset.woff2')})}
@font-face{font-family:P;font-weight:600;src:url(${u('interior/fonts/Pretendard-SemiBold.subset.woff2')})}
@font-face{font-family:P;font-weight:800;src:url(${u('pilates/fonts/Pretendard-ExtraBold.subset.woff2')})}`;
const base = `${fonts}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:P;color:${C.ink};word-break:keep-all;-webkit-font-smoothing:antialiased}
img{display:block}
/* 기기 목업: CSS로 그린 단순한 테두리 */
.laptop .scr{border:9px solid #1d1d1f;border-bottom-width:12px;border-radius:12px 12px 0 0;background:#000;overflow:hidden;aspect-ratio:16/10}
.laptop .scr img{width:100%;height:100%;object-fit:cover;object-position:top}
.laptop .base{height:12px;background:linear-gradient(#dcd8d2,#b9b4ad);border-radius:0 0 10px 10px;margin:0 -7%;position:relative}
.laptop .base:after{content:"";position:absolute;left:50%;top:0;width:16%;height:5px;transform:translateX(-50%);background:#a8a29b;border-radius:0 0 6px 6px}
.phone{border:6px solid #1d1d1f;border-radius:22px;overflow:hidden;background:#000;aspect-ratio:390/844;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.phone img{width:100%;height:100%;object-fit:cover;object-position:top}
`;

// 상세 이미지 공통(폭 860px)
const detailCss = `${base}
body{width:860px;background:#fff}
.s{padding:96px 64px}
.s.soft{background:${C.soft}}
.s.dark{background:${C.dark};color:#fff}
.eyebrow{font-size:22px;font-weight:600;color:${C.wood};letter-spacing:.5px}
.dark .eyebrow{color:${C.woodL}}
h2{font-size:50px;font-weight:800;line-height:1.3;letter-spacing:-1.2px;margin:18px 0 22px}
.lead{font-size:24px;line-height:1.7;color:${C.sub}}
.dark .lead{color:#cfc9c2}
.pt{color:${C.wood}} .dark .pt{color:${C.woodL}}
.rule{width:48px;height:4px;background:${C.wood};margin-top:6px}
.card{background:#fff;border:1px solid ${C.line};border-radius:20px;padding:34px 36px}
.num,.card .num{font-size:22px;font-weight:800;color:${C.wood};letter-spacing:1px}
.card h3{font-size:30px;font-weight:800;line-height:1.4;margin:10px 0 10px;letter-spacing:-.5px}
.card p{font-size:23px;line-height:1.65;color:${C.sub}}
.stack{display:grid;gap:20px;margin-top:44px}
.note{font-size:22px;color:${C.mute};line-height:1.6}
`;

// ---------- 대표 이미지(썸네일) 652x488 ----------
const thumb = (dark) => {
  const bg = dark ? C.dark : '#fff', fg = dark ? '#fff' : C.ink, sub = dark ? '#cfc9c2' : C.sub, pt = dark ? C.woodL : C.wood;
  const panel = dark ? '#2b2724' : C.soft;
  return `<style>${base}
body{width:652px;height:488px;background:${bg};color:${fg};overflow:hidden;position:relative}
.panel{position:absolute;right:0;top:0;width:280px;height:488px;background:${panel}}
.txt{position:absolute;left:40px;top:58px;width:300px}
.tag{display:inline-block;font-size:15px;font-weight:600;color:${pt};border:1.5px solid ${pt};border-radius:999px;padding:6px 13px}
h1{font-size:44px;font-weight:800;line-height:1.22;letter-spacing:-1.6px;margin:20px 0 22px}
h1 em{font-style:normal;color:${pt}}
.sub{font-size:17px;font-weight:600;line-height:1.75;color:${sub}}
.sub b{color:${fg};font-weight:600}
.bar{width:36px;height:3px;background:${pt};margin-bottom:16px}
.foot{position:absolute;left:40px;bottom:34px;font-size:13px;color:${dark ? '#8f8882' : C.mute}}
.laptop{position:absolute;left:336px;top:150px;width:286px}
.phone{position:absolute;width:96px}
.p1{left:300px;top:258px;width:94px}
.p2{left:562px;top:96px;width:74px;border-width:5px;border-radius:18px}
</style>
<div class="panel"></div>
<div class="txt"><span class="tag">소상공인 반응형 홈페이지 제작</span>
<h1>사진만 주시면,<br><em>2일부터 완성</em></h1>
<div class="bar"></div>
<p class="sub">전화·카톡·예약 연결<br>모바일 반응형</p></div>
<div class="laptop"><div class="scr"><img src="${shot('interior', '1280x800')}"></div><div class="base"></div></div>
<div class="phone p2"><img src="${shot('pilates', '390x844')}"></div>
<div class="phone p1"><img src="${shot('bakery', '390x844')}"></div>
<p class="foot">화면은 포트폴리오 샘플 사이트입니다</p>`;
};

// ---------- 상세 이미지 7장 ----------
const check = (t) => `<span style="color:${C.wood};font-weight:800">✓</span> ${t}`;
const sites = [
  { id: 'interior', name: '결 인테리어', biz: '아파트 인테리어', concept: '여백 넉넉한 단정한 디자인, 상담~입주 5단계' },
  { id: 'pilates', name: '숨 필라테스', biz: '필라테스 스튜디오', concept: '큰 제목·꽉 찬 사진, 시간표에서 바로 체험 예약' },
  { id: 'bakery', name: '오븐앤그레인', biz: '동네 베이커리', concept: "잡지 같은 분위기, '오늘 빵 나오는 시간표'" },
  { id: 'majeong', name: '마정곳간', biz: '전통 가게 · 방앗간', concept: '한지 결 디자인, 세로 제목, 단체·답례떡 문의 버튼', label: '시안 · 오픈 준비 중인 가게' },
];

const D = {
'01_hook': `<div class="s">
<p class="eyebrow">소상공인 가게 홈페이지 제작</p>
<h2 style="font-size:58px;margin-top:26px">“사장님, 혹시<br><span class="pt">홈페이지 주소</span> 있으세요?”</h2>
<p class="lead">손님이나 거래처가 물어볼 때,<br>블로그 주소를 불러 드리며 말끝이 흐려지셨나요?</p>
<div style="position:relative;height:430px;margin:56px 0 10px">
  <div class="laptop" style="position:absolute;left:150px;top:0;width:560px"><div class="scr"><img src="${shot('interior', '1280x800')}"></div><div class="base"></div></div>
  <div class="phone" style="position:absolute;left:84px;top:150px;width:136px"><img src="${shot('interior', '390x844')}"></div>
</div>
<div style="background:${C.soft};border-radius:24px;padding:44px 44px;margin-top:40px">
<p style="font-size:36px;font-weight:800;line-height:1.45;letter-spacing:-.8px">사진만 보내 주세요.<br><span class="pt">문의가 오는 가게 홈페이지</span>로 만들어 드립니다.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:26px">
${['모바일 반응형', '전화·카톡·지도 버튼', '원페이지 2일부터'].map(t => `<span style="font-size:22px;font-weight:600;background:#fff;border:1px solid ${C.line};border-radius:999px;padding:10px 20px">${t}</span>`).join('')}
</div></div>
<p class="note" style="margin-top:20px">* 위 화면은 포트폴리오용 샘플 사이트입니다(실제 업체 아님).</p>
</div>`,

'02_for': `<div class="s soft">
<p class="eyebrow">이런 사장님께 딱 맞아요</p>
<h2>홈페이지, 이제는<br>있어야 할 것 같은데…</h2>
<div class="stack">
<div class="card"><p class="num">01</p><h3>블로그·인스타는 있는데<br>“홈페이지 주소 있으세요?”에 막히는 사장님</h3><p>가게를 제대로 소개할 내 주소 하나가 필요할 때</p></div>
<div class="card"><p class="num">02</p><h3>휴대폰에서 깨지는<br>오래된 홈페이지를 가진 사장님</h3><p>언제 만들었는지 모를 만큼 오래돼 손님께 보여 드리기 민망할 때</p></div>
<div class="card"><p class="num">03</p><h3>비싼 제작사는 부담되고,<br>직접 만들기는 엄두가 안 나는 사장님</h3><p>사진과 가게 정보만 주시면 나머지는 맡기시면 됩니다</p></div>
</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:44px">
${['interior-kitchen', 'pilates-reformer', 'bakery-sourdough'].map(p => `<img src="${u(`_photos/${p}.webp`)}" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:16px">`).join('')}
</div>
<p class="note" style="margin-top:14px">* 사진은 샘플 사이트에 쓴 예시 이미지입니다.</p>
</div>`,

'03_diff': `<div class="s">
<p class="eyebrow">무엇이 다른가요</p>
<h2>‘예쁜’ 것보다<br><span class="pt">‘문의가 오는’</span> 홈페이지</h2>
<div class="stack">
<div class="card"><p class="num">01 · 대기업 뼈대</p><h3>잘 만든 사이트의 ‘뼈대’로 설계합니다</h3><p>글로벌 브랜드 사이트의 메뉴 위치·여백·글자 크기·사진 배치 원리만 가져오고, 로고·사진·문구는 전부 사장님 가게 것으로 새로 만듭니다. 남의 디자인을 베끼지 않습니다.</p></div>
<div class="card"><p class="num">02 · 문의가 오는 구조</p><h3>첫 화면 3초 안에 다 보이게</h3><p>무슨 가게인지·어디인지·어떻게 연락하는지 한눈에. 휴대폰 화면 아래에는 [전화] [카톡] 버튼을 고정합니다.</p></div>
<div class="card"><p class="num">03 · AI 티 검수</p><h3>AI 티 나지 않게 걸러 냅니다</h3><p>어색한 글꼴, 과장 문구, 지어낸 후기, 흔한 보라색 그라데이션 — 납품 전 체크리스트로 모두 걸러 냅니다. 사장님이 확인해 주신 내용만 올립니다.</p></div>
<div class="card"><p class="num">04 · 5가지 화면 크기 확인</p><h3>5가지 화면 크기로 직접 확인하고 납품</h3><p>작은 휴대폰 · 큰 휴대폰 · 태블릿 · 노트북 · 큰 모니터</p>
<div style="display:flex;align-items:flex-end;gap:16px;margin-top:24px;height:120px">
${[[34, 60], [42, 86], [76, 100], [130, 84], [170, 104]].map(([w, h]) => `<div style="width:${w}px;height:${h}px;border:4px solid ${C.ink};border-radius:8px;background:${C.soft}"></div>`).join('')}
</div></div>
</div></div>`,

'04_portfolio': `<div class="s soft">
<p class="eyebrow">포트폴리오</p>
<h2>업종이 달라도,<br>모바일까지 이렇게</h2>
<p class="lead">네 업종 모두 PC와 휴대폰 화면을 함께 확인하며 만들었습니다.</p>
${sites.map((s, i) => `
<div style="margin-top:${i ? 70 : 54}px">
  <div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap">
    <span class="num">0${i + 1}</span>
    <span style="font-size:32px;font-weight:800;letter-spacing:-.5px">${s.biz}</span>
    <span style="font-size:22px;color:${C.mute}">${s.name}</span>
  </div>
  <p style="font-size:23px;line-height:1.6;color:${C.sub};margin-top:8px">${s.concept}</p>
  <div style="position:relative;height:440px;margin-top:26px;background:#fff;border:1px solid ${C.line};border-radius:24px">
    <div class="laptop" style="position:absolute;left:44px;top:44px;width:510px"><div class="scr"><img src="${shot(s.id, '1280x800')}"></div><div class="base"></div></div>
    <div class="phone" style="position:absolute;right:36px;top:76px;width:150px"><img src="${shot(s.id, '390x844')}"></div>
  </div>
  <p style="display:inline-block;margin-top:14px;font-size:22px;font-weight:600;color:${C.wood}">${s.label || '샘플 사이트 · 실제 업체 아님'}</p>
</div>`).join('')}
<p class="note" style="margin-top:40px">* 01~03은 포트폴리오용 샘플(실제 업체 아님), 04는 오픈 준비 중인 가게의 시안입니다. 이름·주소·전화·가격은 예시이고, 사진은 예시 이미지입니다.</p>
</div>`,

'05_process': `<div class="s">
<p class="eyebrow">진행 과정</p>
<h2>상담부터 오픈까지<br><span class="pt">6단계</span></h2>
<div style="margin-top:44px;border-top:2px solid ${C.ink}">
${[
  ['상담', '구매 전 문의로 업종·원하는 느낌·필요한 기능을 확인해요'],
  ['질문지 작성', '가게 정보와 사진(10~30장)을 보내 주세요'],
  ['첫 화면 시안', '1일 안에 첫 화면을 먼저 보여 드려요'],
  ['전체 제작', '시안 OK 후 나머지 페이지를 만들어요'],
  ['검수·수정', '체크리스트 검수 후 전달, 수정 요청을 반영해요'],
  ['오픈', '주소 연결·검색 등록(DELUXE 이상), 사용 안내 1장을 드려요'],
].map(([t, d], i) => `<div style="display:grid;grid-template-columns:92px 1fr;gap:10px;padding:28px 0;border-bottom:1px solid ${C.line}">
<span style="font-size:40px;font-weight:800;color:${C.wood};line-height:1.1">${i + 1}</span>
<div><p style="font-size:30px;font-weight:800;letter-spacing:-.5px">${t}</p><p style="font-size:23px;line-height:1.6;color:${C.sub};margin-top:6px">${d}</p></div></div>`).join('')}
</div>
<div style="background:${C.soft};border-radius:24px;padding:44px;margin-top:60px">
<p style="font-size:32px;font-weight:800;letter-spacing:-.5px">준비해 주실 것</p>
<div style="display:grid;gap:16px;margin-top:24px;font-size:23px;line-height:1.6">
<p>${check('가게 이름·주소·전화·영업시간')}</p>
<p>${check('실제 매장·작업·메뉴 사진 10~30장')}<br><span style="color:${C.sub};padding-left:30px;display:inline-block">휴대폰 사진도 괜찮아요. 밝게만 찍어 주세요</span></p>
<p>${check('대표 서비스·메뉴와 가격 3~5개')}</p>
<p>${check('좋아하는 색·싫어하는 색, 마음에 드는 사이트(있으면)')}</p>
<p>${check('도메인을 쓰실 경우 도메인 구매')}<br><span style="color:${C.sub};padding-left:30px;display:inline-block">비용 연 2만 원 내외, 구매 방법 안내해 드려요</span></p>
</div></div></div>`,

'06_price': (() => {
  const Y = `<span style="color:${C.wood};font-weight:800;font-size:28px">✓</span>`, N = `<span style="color:#c4beb7">—</span>`;
  const rows = [
    ['구성', '한 장 스크롤<br><small>소개·서비스·사례·오시는 길·문의</small>', '4~5페이지', '7페이지 이내<br><small>+ 맞춤 디자인(참고 디자인 2개 섞기)</small>'],
    ['모바일 반응형', Y, Y, Y],
    ['전화·카톡·지도 버튼<br><small>모바일 하단 고정 바</small>', Y, Y, Y],
    ['문의 폼<br><small>개인정보 동의 포함</small>', N, Y, Y],
    ['네이버·구글 검색 등록<br><small>사이트맵</small>', N, Y, Y],
    ['도메인 연결 안내·설정', N, Y, Y],
    ['지역 키워드 문구<br><small>스마트플레이스 정보 정리</small>', N, N, Y],
    ['무료 관리', N, N, '1개월'],
    ['수정 횟수', '2회', '3회', '5회'],
    ['작업 기간', '2일', '4일', '7일'],
  ];
  return `<div class="s soft">
<p class="eyebrow">패키지</p>
<h2>가게에 맞게 고르세요</h2>
<style>
table{width:100%;border-collapse:separate;border-spacing:0;margin-top:40px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid ${C.line};table-layout:fixed}
th,td{padding:20px 10px;text-align:center;vertical-align:middle;border-bottom:1px solid ${C.line};font-size:22px;line-height:1.45}
td:first-child,th:first-child{text-align:left;padding-left:22px;font-weight:600;width:184px}
tr:last-child td{border-bottom:0}
td:nth-child(n+2){font-weight:600}
small{font-size:19px;color:${C.mute};font-weight:400;line-height:1.4;display:inline-block;margin-top:4px}
th{background:${C.ink};color:#fff;padding:26px 8px 24px}
th .pk{display:block;font-size:17px;font-weight:600;color:#bdb6ae;letter-spacing:1px}
th .nm{display:block;font-size:24px;font-weight:800;margin-top:4px}
th .pr{display:block;font-size:27px;font-weight:800;color:${C.woodL};margin-top:10px;letter-spacing:-.5px}
th.hi{background:${C.wood}} th.hi .pr{color:#fff} th.hi .pk{color:#f0dfcf}
</style>
<table>
<tr><th style="font-size:22px">패키지</th>
<th><span class="pk">STANDARD</span><span class="nm">원페이지</span><span class="pr">149,000원</span></th>
<th class="hi"><span class="pk">DELUXE</span><span class="nm">스탠다드</span><span class="pr">299,000원</span></th>
<th><span class="pk">PREMIUM</span><span class="nm">프리미엄</span><span class="pr">599,000원</span></th></tr>
${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
</table>
<p class="note" style="margin-top:18px">* 도메인 비용은 고객 부담입니다(연 2만 원 내외).</p>
<div class="card" style="margin-top:40px">
<p style="font-size:28px;font-weight:800">추가 옵션</p>
<div style="display:grid;gap:14px;margin-top:18px;font-size:23px;line-height:1.55">
<div style="display:flex;justify-content:space-between;gap:20px"><span>페이지 추가</span><b>1장 5만 원</b></div>
<div style="display:flex;justify-content:space-between;gap:20px"><span>월 관리 <span style="color:${C.mute}">(월 2회 수정·점검 보고)</span></span><b>월 25,000원</b></div>
<div style="display:flex;justify-content:space-between;gap:20px"><span>급행 <span style="color:${C.mute}">(기간 절반)</span></span><b>+50%</b></div>
</div></div></div>`;
})(),

'07_faq': `<div class="s">
<p class="eyebrow">자주 묻는 질문</p>
<h2>궁금하신 점,<br>먼저 답해 드려요</h2>
<div style="margin-top:36px">
${[
  ['매달 서버비가 드나요?', '기본은 무료 호스팅이라 매달 내는 서버비가 없어요. 도메인(주소)을 쓰시면 1년에 2만 원 내외만 드세요.'],
  ['나중에 사진이나 가격을 바꾸고 싶으면요?', '납품 후 7일 안에는 간단한 수정을 무료로 해 드려요. 그 뒤로는 월&nbsp;관리(월&nbsp;25,000원) 또는 건당 수정으로 도와드려요.'],
  ['네이버에서 검색되나요?', 'DELUXE 이상은 네이버 서치어드바이저·구글 서치 콘솔 등록까지 해 드려요. 검색 순위는 보장하지 않아요(누구도 보장할 수 없어요).'],
  ['사진이 별로 없어요.', '휴대폰 사진 10장이면 시작할 수 있어요. 잘 나오게 찍는 요령을 알려 드려요.'],
  ['쇼핑몰·예약·회원가입도 되나요?', '이 상품은 소개형 홈페이지예요. 예약은 네이버 예약·카카오톡 채널 같은 기존 서비스로 연결해 드려요. 쇼핑몰·회원가입은 별도 견적이에요.'],
  ['완성된 홈페이지는 누구 것인가요?', '납품한 홈페이지(디자인·문구·사진 배치)는 사장님 것이에요. 사장님이 주신 사진의 권리는 사장님께 있어요.'],
].map(([q, a]) => `<div style="padding:32px 0;border-bottom:1px solid ${C.line}">
<p style="font-size:28px;font-weight:800;line-height:1.45;letter-spacing:-.4px"><span class="pt">Q.</span> ${q}</p>
<p style="font-size:23px;line-height:1.7;color:${C.sub};margin-top:12px;padding-left:36px">${a}</p></div>`).join('')}
</div>
<div style="background:${C.soft};border-radius:24px;padding:40px 44px;margin-top:56px">
<p style="font-size:28px;font-weight:800">이런 업종은 받지 않아요</p>
<div style="display:grid;gap:12px;margin-top:18px;font-size:23px;line-height:1.6;color:${C.sub}">
<p>· 병의원·약국 등 의료, 법률·세무 — 광고 규제가 까다로운 업종</p>
<p>· 성인·도박·불법 업종</p>
</div></div></div>`,
};

// ---------- 찍기 ----------
(async () => {
  const b = await chromium.launch();
  const glyphText = [];
  const render = async (html, file, w, h, scale) => {
    const p = await b.newPage({ viewport: { width: w, height: h || 1000 }, deviceScaleFactor: scale });
    const f = path.join(OUT, `_tmp_${file}.html`);
    fs.writeFileSync(f, `<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body>${html}</body></html>`);
    await p.goto(`file://${f}`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    if (process.env.CHECK) glyphText.push(await p.evaluate(() => document.body.innerText));
    await p.screenshot({ path: path.join(OUT, file), fullPage: h === 0 || undefined, clip: h ? { x: 0, y: 0, width: w, height: h } : undefined });
    fs.unlinkSync(f); await p.close();
  };
  for (const [name, dark] of [['light', false], ['dark', true]]) {
    await render(thumb(dark), `thumb_${name}.png`, 652, 488, 1);
    await render(thumb(dark), `thumb_${name}@2x.png`, 652, 488, 2);
  }
  for (const [n, h] of Object.entries(D)) await render(`<style>${detailCss}</style>${h}`, `detail_${n}.png`, 860, 0, 1);
  // 고른 시안(밝은 배경)을 대표 이미지로 복사
  for (const x of ['', '@2x']) fs.copyFileSync(path.join(OUT, `thumb_light${x}.png`), path.join(OUT, `thumb_main${x}.png`));
  if (process.env.CHECK) fs.writeFileSync(path.join(OUT, '_glyphs.txt'), glyphText.join('\n'));
  await b.close();
})();
