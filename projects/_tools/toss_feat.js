const p = state.page; const f = p.locator('form').first();
for (let i = 0; i < state.feats.length; i++) {
  const ko = f.getByRole('textbox', { name: /한국어 기능 이름/ });
  if (await ko.count() <= i) { await p.getByRole('button', { name: '추가하기', exact: true }).click(); await p.waitForTimeout(1000); }
  const k = f.getByRole('textbox', { name: /한국어 기능 이름/ }).nth(i); await k.click(); await k.fill(state.feats[i][0]);
  const e = f.getByRole('textbox', { name: /영어 기능 이름/ }).nth(i); await e.click(); await e.fill(state.feats[i][1]);
}
await p.keyboard.press('Tab'); await p.waitForTimeout(1000);
const t = await f.innerText(); console.log(t.slice(t.indexOf('주요 기능'), t.indexOf('앱을 등록하기 전에')));
console.log(await p.evaluate(() => [...document.querySelectorAll('form input')].filter(e => /기능|feature/i.test(e.name || '') || e.closest('label')).map(e => (e.name || e.id) + '=' + e.value).filter(s => !s.endsWith('=')).slice(-10)));
