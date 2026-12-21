// Verification for the Claude entry. EMULATION ONLY: desktop Chrome pretending to be a phone.
// It proves the page logic (each controller can clear the course through its real input path,
// interrupts clear inputs, the canvas fills the viewport). It proves nothing about a real iPhone.
//   node arcade-os/claude/verify.mjs http://127.0.0.1:8795/index.html [out-dir]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(process.cwd() + '/')
const { chromium } = require('playwright-core')
const url = process.argv[2], out = process.argv[3] || 'evidence'
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = [], errors = []
let fails = 0
const ok = (c, m) => { results.push(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++ }

async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: UA })
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url); await page.waitForTimeout(400)
  return { ctx, page }
}
// Drive one full run through a controller's own events. The gate list is the course's public layout (run.js line 7).
const DRIVER = `async (id) => {
  const A = window.__aos, s = A.run.state, pad = document.getElementById('pad')
  const gates = [0,-.5,.5,0,1,0,-1,-.5,.5,1,.5,0,-.5,-1,0,.5,0,1,.5,0].map(x => x * .78)
  const W = innerWidth, H = innerHeight, road = Math.min(W * .44, H * .615)
  const pe = (t, x, y, pid) => pad.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: pid, pointerType: 'touch', bubbles: true, cancelable: true }))
  A.setCtl(id); await new Promise(r => setTimeout(r, 50))
  pe('pointerdown', W / 2, H * .5, 9); pe('pointerup', W / 2, H * .5, 9)          // the tap that starts play
  if (A.phase !== 'playing') return { id, err: 'did not start: ' + A.phase }
  const L = A.layout(), bx = L.boost.x + L.boost.s / 2, by = L.boost.y + L.boost.s / 2
  pe('pointerdown', bx, by, 2)                                                       // hold BOOST for the whole run
  let down = false, ox = W * .3, lane = 0, lastTap = 0
  const t0 = performance.now()
  while (!s.done && performance.now() - t0 < 60000) {
    const gx = gates[Math.min(s.passed, 19)], err = gx - s.position
    if (id === 'point') { const x = W / 2 + road * .47 * gx; if (!down) { pe('pointerdown', x, H * .6, 1); down = true } else pe('pointermove', x, H * .6, 1) }
    if (id === 'slide') { const R = Math.max(40, Math.min(64, W * .12)), v = Math.max(-1, Math.min(1, err * 5)); if (!down) { pe('pointerdown', ox, H * .7, 1); down = true } pe('pointermove', ox + v * R, H * .7, 1) }
    if (id === 'lanes') { const want = Math.round(gx / .39); if (want !== lane && performance.now() - lastTap > 160) { const d = Math.sign(want - lane); pe('pointerdown', d < 0 ? W * .25 : W * .75, H * .45, 3); pe('pointerup', d < 0 ? W * .25 : W * .75, H * .45, 3); lane += d; lastTap = performance.now() } }
    if (id === 'tilt') { const v = Math.max(-1, Math.min(1, err * 5)); window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma: v * 24 })) }
    if (id === 'keys') { const k = err > .04 ? 'ArrowRight' : err < -.04 ? 'ArrowLeft' : ''; for (const c of ['ArrowLeft', 'ArrowRight']) window.dispatchEvent(new KeyboardEvent(c === k ? 'keydown' : 'keyup', { code: c })) }
    await new Promise(r => requestAnimationFrame(r))
  }
  pe('pointerup', bx, by, 2); if (down) pe('pointerup', 0, 0, 1)
  return { id, score: s.score, total: s.total, seconds: +s.seconds.toFixed(1), done: s.done, phase: A.phase }
}`

// 1. portrait phone: first paint, fill, instant start
{
  const { ctx, page } = await open(390, 844)
  const m = await page.evaluate(() => { const c = document.getElementById('game'); return { cw: c.clientWidth, ch: c.clientHeight, iw: innerWidth, ih: innerHeight, phase: __aos.phase, ctl: __aos.ctl, sheet: document.getElementById('sheet').classList.contains('open'), px: c.width } })
  ok(m.cw === m.iw && m.ch === m.ih, `portrait: canvas ${m.cw}x${m.ch} fills the viewport ${m.iw}x${m.ih}`)
  ok(m.phase === 'attract' && !m.sheet && m.px > 0, 'first paint: course drawn, nothing covers it, waiting for a tap')
  ok(m.ctl === 'slide', `default controller is slide (flow): got ${m.ctl}`)
  await page.screenshot({ path: `${out}/1-portrait-first-paint.png` })
  await page.touchscreen.tap(195, 420); await page.waitForTimeout(900)
  ok(await page.evaluate(() => __aos.phase) === 'playing', 'one tap starts play (no screen in between)')
  await page.screenshot({ path: `${out}/2-portrait-playing-slide.png` })
  // interrupt: blur must pause and drop every held input
  await page.evaluate(() => { const p = document.getElementById('pad'), L = __aos.layout(); p.dispatchEvent(new PointerEvent('pointerdown', { clientX: L.boost.x + 20, clientY: L.boost.y + 20, pointerId: 5, pointerType: 'touch', bubbles: true })) })
  const held = await page.evaluate(() => document.getElementById('bBoost').classList.contains('on'))
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const after = await page.evaluate(() => ({ phase: __aos.phase, on: document.getElementById('bBoost').classList.contains('on'), x: __aos.inp.x }))
  ok(held && after.phase === 'paused' && !after.on && after.x === 0, `interrupt: boost was held, then paused with inputs cleared (${JSON.stringify(after)})`)
  const d0 = await page.evaluate(() => __aos.run.state.distance); await page.waitForTimeout(400)
  ok(await page.evaluate(() => __aos.run.state.distance) === d0, 'paused: the run does not advance')
  await page.screenshot({ path: `${out}/3-portrait-interrupted.png` })
  await page.evaluate(() => document.getElementById('pause').click()); await page.waitForTimeout(200)
  await page.screenshot({ path: `${out}/4-portrait-options.png`, fullPage: false })
  await ctx.close()
}
// 2. every controller clears the course through its own events
for (const id of ['slide', 'point', 'lanes', 'tilt', 'keys']) {
  const { ctx, page } = await open(390, 844)
  const real = id === 'keys' ? 'slide' : id
  const r = await page.evaluate(`(${DRIVER})(${JSON.stringify(id)})`.replace('A.setCtl(id)', `A.setCtl(${JSON.stringify(real)})`))
  ok(r.done && r.score >= 18, `${id}: finished ${r.score}/${r.total} gates in ${r.seconds}s (${r.err || r.phase})`)
  if (id === 'slide') await page.screenshot({ path: `${out}/5-portrait-finished.png` })
  await ctx.close()
}
// 3. landscape phone and a rotation mid-run
{
  const { ctx, page } = await open(844, 390)
  const m = await page.evaluate(() => { const c = document.getElementById('game'); return { cw: c.clientWidth, ch: c.clientHeight, iw: innerWidth, ih: innerHeight } })
  ok(m.cw === m.iw && m.ch === m.ih, `landscape: canvas ${m.cw}x${m.ch} fills the viewport ${m.iw}x${m.ih}`)
  await page.touchscreen.tap(400, 150); await page.waitForTimeout(700)
  await page.screenshot({ path: `${out}/6-landscape-playing.png` })
  await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => window.dispatchEvent(new Event('orientationchange'))); await page.waitForTimeout(500)
  const r = await page.evaluate(() => { const c = document.getElementById('game'), L = __aos.layout(); return { cw: c.clientWidth, ch: c.clientHeight, phase: __aos.phase, inside: L.boost.x >= 0 && L.boost.x + L.boost.s <= innerWidth && L.boost.y + L.boost.s <= innerHeight && L.brake.y >= 0 } })
  ok(r.cw === 390 && r.ch === 844 && r.phase === 'paused' && r.inside, `rotation mid-run: paused, canvas re-fit to ${r.cw}x${r.ch}, buttons on screen`)
  await page.screenshot({ path: `${out}/7-after-rotation.png` })
  await ctx.close()
}
// 4. desktop tab: keyboard only, no touch chrome in the way
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url); await page.waitForTimeout(300); await page.keyboard.press('Space'); await page.waitForTimeout(600)
  ok(await page.evaluate(() => __aos.phase) === 'playing', 'desktop: Space starts play')
  await page.screenshot({ path: `${out}/8-desktop-playing.png` })
  await ctx.close()
}
ok(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`)
await browser.close()
const text = [`Claude entry — verification, ${new Date().toISOString()}`, 'EMULATION: desktop Chrome (headless) with a phone viewport, touch and an iPhone user-agent string. Not a device result.', '', ...results, '', `${results.length - fails} passed, ${fails} failed`].join('\n')
writeFileSync(`${out}/verify.txt`, text + '\n'); console.log(text); process.exit(fails ? 1 : 0)
