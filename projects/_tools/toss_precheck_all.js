const fs = require('node:fs');
const p = state.page;
state.verdicts = state.verdicts || {};
const box = p.getByRole('textbox', { name: /어떤 앱을 만들고 싶나요/ });
for (const a of state.D) {
  if (signal.aborted) break;
  if (state.verdicts[a.folder]) continue;
  const wait = p.waitForResponse(r => r.url().includes('entry-eligibility-check'), { timeout: 60000 });
  await box.click(); await box.fill(''); await p.waitForTimeout(300);
  await box.fill(a.desc); await p.waitForTimeout(500); await p.keyboard.press('Tab');
  try {
    const r = await wait; const j = await r.json();
    state.verdicts[a.folder] = j.success || j;
  } catch (e) { state.verdicts[a.folder] = { error: String(e).slice(0, 200) }; }
  console.log(a.folder, state.verdicts[a.folder].decision, (state.verdicts[a.folder].finalReason || state.verdicts[a.folder].error || '').slice(0, 60));
  fs.writeFileSync('_tools/toss_verdicts_1223.json', JSON.stringify(state.verdicts, null, 1));
  await p.waitForTimeout(2500);
}
