// requires state.cur (from toss_descs.json), state.en, state.cs
const p = state.page; const a = state.cur;
await p.goto('https://apps-in-toss.toss.im/workspace/109105/mini-app', { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: '등록하기', exact: true }).waitFor({ timeout: 20000 });
await p.getByRole('button', { name: '등록하기', exact: true }).click();
const box = p.getByRole('textbox', { name: /어떤 앱을 만들고 싶나요/ });
await box.waitFor();
const key = a.desc.slice(0, 8);
const wait = p.waitForResponse(r => r.url().includes('entry-eligibility-check') && (r.request().postData() || '').includes(key), { timeout: 60000 });
await box.click(); await box.fill(a.desc); await p.keyboard.press('Tab');
const v = (await (await wait).json()).success;
console.log('VERDICT', v.decision, v.finalReason);
if (v.decision !== 'APPROVED') { console.log('STOP: not approved'); return; }
await p.getByRole('textbox', { name: /앱 이름/ }).click(); await p.getByRole('textbox', { name: /앱 이름/ }).fill(a.name);
await p.getByRole('textbox', { name: /appName/ }).click(); await p.getByRole('textbox', { name: /appName/ }).fill(a.appName);
await p.getByRole('button', { name: '비게임', exact: true }).click(); await p.waitForTimeout(2000);
const dt = await p.locator('[role=dialog]').innerText();
const vals = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] input')].map(e => e.value));
console.log('DIALOG VALUES', vals, dt.match(/(이미|사용 중|없어요|있어요)[^\n]*/g));
if (vals[vals.length-2] !== a.name || vals[vals.length-1] !== a.appName) { console.log('STOP: values mismatch'); return; }
const cw = p.waitForResponse(r => /workspaces\/109105\/mini-app$/.test(r.url()) && r.request().method() === 'POST', { timeout: 40000 });
await p.waitForTimeout(3000);
await p.getByRole('button', { name: '만들기', exact: true }).click();
const cj = await (await cw).json();
if (cj.resultType !== 'SUCCESS') { console.log('STOP CREATE FAIL', JSON.stringify(cj.error)); await p.getByRole('button', { name: '닫기', exact: true }).click(); return; }
await p.waitForURL(/app-build/, { timeout: 20000 });
await p.waitForTimeout(2000);
await p.getByRole('button', { name: '등록하기', exact: true }).click();
await p.waitForURL(/meta\/edit/, { timeout: 20000 });
await p.waitForTimeout(3000);
const base = 'D:/riya/cc_profile/projects/' + a.folder;
await p.locator('input[type=file][accept=".ait"]').setInputFiles(base + '/release/' + a.ait[a.ait.length - 1]);
await p.waitForTimeout(3000);
const put = async (name, v) => { const t = p.getByRole('textbox', { name }); await t.click(); await t.fill(v); };
await put(/^출시 노트/, '첫 버전 출시');
await put(/^한국어 앱 이름/, a.name);
await put(/^영어 앱 이름/, state.en);
await put(/^부제/, a.sub);
await put(/^상세 설명/, a.store);
await put(/^이메일 주소/, state.cs);
await p.keyboard.press('Tab'); await p.waitForTimeout(6000);
await p.getByRole('button', { name: '임시저장', exact: true }).click(); await p.waitForTimeout(2500);
console.log(await p.evaluate(() => [...document.querySelectorAll('form input, form textarea')].map(e => (e.name || e.id) + '=' + (e.value || '').slice(0, 25))));
const t = await p.locator('form').first().innerText();
console.log(t.slice(0, 700));
await p.getByRole('button', { name: '다음', exact: true }).click(); await p.waitForTimeout(3000);
console.log('URL', p.url());
