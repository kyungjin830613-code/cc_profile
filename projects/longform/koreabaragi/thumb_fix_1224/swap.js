// state.vid 편의 Studio 세부정보에서 썸네일만 new.jpg 로 바꾸고 저장 (제목·설명은 건드리지 않음)
const fs = require('node:fs')
if (!state.page || state.page.isClosed()) state.page = await context.newPage()
const p = state.page
const vid = state.vid
await p.goto(`https://studio.youtube.com/video/${vid}/edit`, { waitUntil: 'domcontentloaded' })
await new Promise(r => setTimeout(r, 4000))
let cdp = await getCDPSession({ page: p })
const ev = async (expression, tries = 0) => { try { return await ev0(expression) } catch (e) { if (tries < 5 && /Detached|closed/.test(String(e))) { await new Promise(r => setTimeout(r, 2000)); cdp = await getCDPSession({ page: p }); return ev(expression, tries + 1) } throw e } }
const ev0 = async (expression) => { const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value }
for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 1000)); if (await ev('!!document.querySelector("ytcp-button#save") && !!document.querySelector("#title-textarea #textbox")')) break }
await new Promise(r => setTimeout(r, 2500))
const titleBefore = await ev('(document.querySelector("#title-textarea #textbox")||{}).innerText')
const b64 = fs.readFileSync(`${vid}/new.jpg`).toString('base64')
const res = await ev(`(()=>{const s=atob(${JSON.stringify(b64)}); const u=new Uint8Array(s.length); for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i); const file=new File([u], "${vid}_new.jpg", {type:"image/jpeg"}); const inp=document.querySelector("ytcp-thumbnails-compact-editor-uploader input[type=file], ytcp-thumbnail-uploader input[type=file], #file-loader"); if(!inp) return "no thumb input"; const dt=new DataTransfer(); dt.items.add(file); inp.files=dt.files; inp.dispatchEvent(new Event("change",{bubbles:true})); return "set size="+file.size})()`)
console.log(vid, res)
await new Promise(r => setTimeout(r, 6000))
const titleAfter = await ev('(document.querySelector("#title-textarea #textbox")||{}).innerText')
console.log('title same:', titleBefore === titleAfter)
const b = await ev('(()=>{const b=document.querySelector("ytcp-button#save"); if(!b) return null; const r=b.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2,b.getAttribute("aria-disabled")]})()')
console.log('save btn', JSON.stringify(b))
if (state.doSave && b && b[2] !== 'true' && titleBefore === titleAfter) {
  await p.mouse.click(b[0], b[1])
  await new Promise(r => setTimeout(r, 7000))
  console.log('after save disabled:', await ev('document.querySelector("ytcp-button#save")?.getAttribute("aria-disabled")'))
}
const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 50 })
fs.writeFileSync(`${vid}/studio_after.jpg`, Buffer.from(s.data, 'base64'))
