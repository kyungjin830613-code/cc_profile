// usage: state.desc = '...'; then run this file
const p = state.page;
state.resp = state.resp || [];
if (!state.listening) {
  p.on('response', async (r) => { const u = r.url(); if (/appsintossconsole/.test(u) && !/overview|auth-status|members\/me/.test(u)) { try { state.resp.push({ u, s: r.status(), b: (await r.text()).slice(0, 1500) }); } catch {} } });
  state.listening = true;
}
const before = state.resp.length;
const box = p.getByRole('textbox', { name: /어떤 앱을 만들고 싶나요/ });
await box.click();
await box.fill('');
await box.fill(state.desc);
await p.waitForTimeout(500);
await p.keyboard.press('Tab');
let txt = '';
for (let i = 0; i < 30; i++) {
  await p.waitForTimeout(1500);
  txt = await p.locator('[role="dialog"]').innerText().catch(() => '');
  if (state.resp.length > before && !/확인하고 있어요|분석 중|확인 중/.test(txt)) break;
}
console.log('DIALOG:\n' + txt);
console.log('RESP:', JSON.stringify(state.resp.slice(before), null, 1));
