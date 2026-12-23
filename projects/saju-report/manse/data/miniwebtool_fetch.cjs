// node run.cjs "2024-02-04 16:00" ...  -> prints 4 pillars from MiniWebtool
const { chromium } = require('playwright');
const URL='https://miniwebtool.com/ko/%EC%82%AC%EC%A3%BC%ED%8C%94%EC%9E%90-%EB%A7%8C%EC%84%B8%EB%A0%A5/';
(async () => {
  const b = await chromium.launch(); 
  for (const arg of process.argv.slice(2)) {
    const p = await b.newPage();
    try {
    const [d, t] = arg.split(' '); const [Y,M,D]=d.split('-').map(Number); const [h,mi]=t.split(':').map(Number);
    await p.goto(URL, {waitUntil:'domcontentloaded', timeout:60000});
    await p.fill('#id_birth_year', String(Y));
    await p.selectOption('#id_birth_month', String(M));
    await p.selectOption('#id_birth_day', String(D));
    await p.selectOption('#id_birth_hour', String(h));
    await p.fill('#id_birth_minute', String(mi));
    await p.selectOption('#id_tz_zone', 'Asia/Seoul');
    if (await p.isChecked('#id_use_tst')) await p.uncheck('#id_use_tst');
    await Promise.all([p.waitForLoadState('domcontentloaded').catch(()=>{}), p.click('#bz-form input[type=submit]')]);
    await p.waitForTimeout(6000);
    const txt = await p.evaluate(()=>document.body.innerText);
    const m = txt.match(/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/g) || [];
    const i = txt.indexOf('년주') ;
    console.log("RES", arg, m.slice(4,8).join(" "), p.url());
    } catch(e) { console.log(arg, 'ERR', e.message.slice(0,200)); }
    await p.close();
  }
  await b.close();
})();
