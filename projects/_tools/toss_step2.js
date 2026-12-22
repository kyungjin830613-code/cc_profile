// requires state.cur, state.catPath [top, mid, leaf?], state.feats
const p = state.page; const a = state.cur; const f = p.locator('form').first();
const preset = (await f.innerText()).split('\n')[2] || ''; if (!/>/.test(preset)) { await p.locator('form').first().getByRole('button').first().click(); await p.waitForTimeout(1500);
const d = p.locator('[role=dialog]').last();
for (let i = 0; i < state.catPath.length; i++) { if (await p.locator('[role=dialog]').count() === 0) break; { const it = d.getByRole('list').nth(i).getByText(state.catPath[i], { exact: true }); await it.scrollIntoViewIfNeeded(); await it.click({ timeout: 8000 }); } await p.waitForTimeout(900); }
await p.waitForTimeout(800); }
console.log('DIALOGS OPEN', await p.locator('[role=dialog]').count());
const t0 = await f.innerText(); console.log('CAT', t0.split('\n')[2]);
if (!/logo-600/.test(await f.innerHTML())) await p.locator('input[type=file][accept=".png, .PNG"]').first().setInputFiles('D:/riya/cc_profile/projects/' + a.folder + '/assets/logo-600.png');
await p.waitForTimeout(3000);
await p.getByRole('radio', { name: /스크린샷 이미지 직접 올리기/ }).click(); await p.waitForTimeout(1500);
const b = 'D:/riya/cc_profile/projects/_tools/shots1223/' + a.folder + '/';
await p.locator('input[type=file][accept=".jpg,.jpeg,.png"]').setInputFiles([1, 2, 3, 4, 5].map(i => b + 'shot-0' + i + '.png'));
await p.waitForTimeout(8000);
const kws = a.kw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 10);
const cb = p.getByRole('combobox', { name: /앱 검색 키워드/ });
for (const k of kws) { await cb.click(); await cb.fill(k); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
for (let i = 0; i < state.feats.length; i++) {
  if (await f.getByRole('textbox', { name: /한국어 기능 이름/ }).count() <= i) { await p.getByRole('button', { name: '추가하기', exact: true }).click(); await p.waitForTimeout(1000); }
  const k = f.getByRole('textbox', { name: /한국어 기능 이름/ }).nth(i); await k.click(); await k.fill(state.feats[i][0]);
  const e = f.getByRole('textbox', { name: /영어 기능 이름/ }).nth(i); await e.click(); await e.fill(state.feats[i][1]);
}
await p.keyboard.press('Tab'); await p.waitForTimeout(1000);
await p.getByRole('button', { name: '임시저장', exact: true }).click(); await p.waitForTimeout(3000);
const shots = await p.getByRole('button', { name: '스크린샷 크게 보기' }).count();
const t = await f.innerText();
console.log('SHOTS', shots, 'LOGO', /logo-600/.test(await p.locator('form').first().innerHTML()));
console.log(t.slice(t.indexOf('앱 검색 키워드'), t.indexOf('주요 기능')).replace(/\n/g, ' | '));
console.log(await p.evaluate(() => [...document.querySelectorAll('form input')].filter(e => /features/.test(e.name || '')).map(e => e.name + '=' + e.value)));
console.log(await snapshot({ page: p, search: /임시저장 했|오류|입력해 주세요|자 이내|없어요|사용할 수/ }));
