// mystplay — advisory browser driver (step 6): boots the island, starts with
// real keys/keys events, turns, steps onto the path, and the solver finishes
// the game through the live state machine — with zero page errors.
// Needs `npm run dev` running (MYST_URL overrides).
import { launch, openGame, Report, opt } from './lib/harness.mjs'

const URL = process.env.MYST_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/myst`
const r = new Report('mystplay')
const browser = await launch({ headless: opt(process.argv, '--headful', true) === false })
const page = await openGame(browser, { url: URL, hook: '__mystTest', start: false, viewport: { width: 960, height: 540 } })

const probe = () => page.evaluate(() => window.__mystTest.probe())

let p0 = await probe()
r.check('boots into attract', p0.ending === null && p0.node === 'dock', `node ${p0.node}`)
const seenNodes = new Set()
for (let i = 0; i < 14; i++) { seenNodes.add((await probe()).node); await page.waitForTimeout(700) }
r.check('attract demo tours the island', seenNodes.size >= 3, [...seenNodes].join(','))
// #1027 — the Spectator shot on the title screen: all four lenses present and
// each one moving on the clock (a dead or duplicate pane would show here).
const lensSig = () => page.evaluate(() => [...document.querySelectorAll('canvas[data-attract-vision]')].map((c) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let s = 0
  for (let i = 0; i < d.length; i += 16) s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0
  return s
}))
const l0 = await lensSig()
await page.waitForTimeout(600)
const l1 = await lensSig()
r.check('the attract shows the four Spectator lenses', l0.length === 4, `${l0.length}`)
r.check('every attract lens is live (moves on the clock)', l0.every((s, i) => s !== l1[i]), `${l0.join('')} -> ${l1.join('')}`)

await page.keyboard.press('Enter')
await page.waitForTimeout(500)
let p = await probe()
// #11978 — the Book of Myst opening act: Enter opens the BOOK, the 1993 way.
// The island waits behind the cover until the reader touches the page.
r.check('Enter opens the Book of Myst', p.bookStage === 'closed' && p.node === 'dock', `${p.bookStage}/${p.node}`)
await page.keyboard.press('Space')
await page.waitForTimeout(350)
p = await probe()
r.check('Space opens the cover', p.bookStage === 'open', `${p.bookStage}`)
await page.keyboard.press('Space')
await page.waitForTimeout(800)
p = await probe()
r.check('touching the page lands at the foot of the dock', p.bookStage === null && p.node === 'dock', `${p.bookStage}/${p.node}`)

const before = await probe()
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(250)
await page.keyboard.press('ArrowLeft')
await page.waitForTimeout(250)
p = await probe()
r.check('turn arrows land and return', p.node === before.node, p.node)

await page.keyboard.press('ArrowUp')
await page.waitForTimeout(400)
p = await probe()
r.check('ArrowUp climbs the dock path', p.node === 'cliffPath', p.node)

await page.keyboard.press('ArrowUp')
await page.waitForTimeout(350)
p = await probe()
r.check('keeps climbing to the landing', p.node === 'landing', p.node)

const solve = await page.evaluate(() => window.__mystTest.solve())
await page.waitForTimeout(400)
p = await probe()
r.check('solver wins the real game in the browser', solve === 'atrus' && p.ending === 'atrus', `${solve}/${p.ending}`)
r.check('eight pages placed on the way', p.placed.red === 4 && p.placed.blue === 4, JSON.stringify(p.placed))

await page.keyboard.press('Space')
await page.waitForTimeout(400)
p = await probe()
// #11978 — the book is the door every time: a restart reopens it.
r.check('Space restarts at the dock — and the book is the door again', p.node === 'dock' && p.ending === null && p.bookStage === 'closed', `${p.node}/${p.bookStage}`)

const shot = process.env.MYST_SHOT || '/tmp/myst.png'
const buf = await page.evaluate(() => {
  const c = document.querySelector('canvas[data-myst-stage]')
  if (!c) return 0
  const t = document.createElement('canvas')
  t.width = 160; t.height = 90
  const x = t.getContext('2d')
  x.drawImage(c, 0, 0, 160, 90)
  return x.canvas.toDataURL('image/png').length
})
r.check('stage renders pixels', buf > 5000, `dataURL ${buf} bytes`)

// #1005 — the seed wire-up, live: ?seed=42 pins the locks, the cave dome
// grows its four true stars to the seeded size ranks, and an unpinned fresh
// redraws both locks and stars. Logic is proven in mystcheck; this proves the
// browser actually rides the seed.
const p2 = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
const c42 = await p2.evaluate(() => window.__mystTest.codes())
r.check('?seed=42 pins the locks of this island', c42.seed === 42 && c42.safe === '658' && c42.star.join('') === '4213' && c42.sphere.join('') === '0231', JSON.stringify(c42))
const s42 = await p2.evaluate(() => window.__mystTest.stars())
r.check('the dome stars carry the seeded star ranks', s42[0] === 1.22 && s42[1] === 0.74 && s42[2] === 0.5 && s42[3] === 0.98, s42.join(','))
await p2.evaluate(() => window.__mystTest.fresh())
const cNew = await p2.evaluate(() => window.__mystTest.codes())
// #1027 — "the island redrew" means the locks moved. Compare every lock, not
// just the stars: two seeds can share a star permutation (1 in 24) and a
// stars-only comparison false-failed on that coincidence.
const islandMoved = cNew.safe !== c42.safe || JSON.stringify(cNew.star) !== JSON.stringify(c42.star) || JSON.stringify(cNew.sphere) !== JSON.stringify(c42.sphere) || JSON.stringify(cNew.wheel) !== JSON.stringify(c42.wheel)
r.check('a fresh unpinned save redraws the island', cNew.seed !== 42 && islandMoved, `${cNew.seed}/safe ${c42.safe}->${cNew.safe}`)

// #1031 — a home-node book leap, live: the cogs book at the belfry takes the
// explorer to Mechanical under the starfield, not a cut.
{
  await p2.evaluate(() => window.__mystTest.goto('towerTop'))
  await p2.evaluate(() => window.__mystTest.click('mechanicalBook'))
  await p2.waitForTimeout(300)
  const ml = await p2.evaluate(() => {
    const c = document.querySelector('canvas[data-linkfx]')
    const p = window.__mystTest.probe()
    return { attr: c ? c.dataset.linkfx : null, node: p.node, link: p.link }
  })
  r.check('the cogs book leaps to Mechanical under its starfield', ml.attr === 'mechanical' && ml.node === 'mechanical' && ml.link === 'mechanical', JSON.stringify(ml))
  await p2.waitForTimeout(3000)
  const mlDone = await p2.evaluate(() => ({ link: window.__mystTest.probe().link, gone: !document.querySelector('canvas[data-linkfx]') }))
  r.check('the Mechanical leap resolves and clears', mlDone.link === null && mlDone.gone, JSON.stringify(mlDone))
}

// #1014 — drive the star-wheel live: park on the star terrace, open the rings,
// stand this save's alignment notch by notch on the real state machine, and take
// the hub book home. The hub must refuse an unaligned wheel with the page live.
{
  const p4 = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const errs4 = []
  p4.on('pageerror', (e) => errs4.push(String(e)))
  const w0 = await p4.evaluate(() => window.__mystTest.nearWheel())
  r.check('the solver parks you on the star terrace', w0.node === 'chanWheel' && !w0.open, JSON.stringify(w0))
  await p4.evaluate(() => window.__mystTest.click('hubBook'))
  await p4.waitForTimeout(150)
  let wv = await p4.evaluate(() => window.__mystTest.wheel())
  r.check('the shut hub refuses an unaligned wheel', !wv.open, JSON.stringify(wv))
  await p4.evaluate(() => window.__mystTest.click('starWheel'))
  await p4.waitForTimeout(150)
  wv = await p4.evaluate(() => window.__mystTest.wheel())
  r.check('the wheel opens its rings to the hand', wv.panel === 'wheel', wv.panel)
  for (const i of [0, 1, 2]) {
    for (let k = 0; k < wv.target[i]; k++) await p4.evaluate((j) => window.__mystTest.action({ t: 'dial', pad: 'wheel', i: j }), i)
  }
  await p4.waitForTimeout(150)
  wv = await p4.evaluate(() => window.__mystTest.wheel())
  r.check('standing the seeded stars grinds the hub open', wv.open && JSON.stringify(wv.dial) === JSON.stringify(wv.target), JSON.stringify(wv))
  await p4.evaluate(() => window.__mystTest.click('hubBook'))
  await p4.waitForTimeout(350)
  // #1031 — mid-flight: the starfield overlay is up, dense, and the explorer
  // is mute until the Age resolves underneath the cover.
  const lf = await p4.evaluate(() => {
    const c = document.querySelector('canvas[data-linkfx]')
    if (!c) return { present: false, lit: 0, attr: null }
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let lit = 0
    for (let i = 0; i < d.length; i += 40) { const b = d[i] + d[i + 1] + d[i + 2]; if (b > 150) lit++ }
    return { present: true, lit, attr: c.dataset.linkfx }
  })
  r.check('the hub book leaps under the Channelwood starfield', lf.present && lf.attr === 'channelwood' && lf.lit > 40, JSON.stringify(lf))
  const ppMid = await p4.evaluate(() => window.__mystTest.probe())
  r.check('mid-flight the sim still carries the flight', ppMid.link === 'channelwood' && ppMid.node === 'cave', JSON.stringify({ link: ppMid.link, node: ppMid.node }))
  await p4.keyboard.press('ArrowRight')
  await p4.waitForTimeout(200)
  const ppMute = await p4.evaluate(() => window.__mystTest.state().turn)
  r.check('the leap mutes the keys mid-flight', ppMute === 0, `turn ${ppMute}`)
  await p4.waitForTimeout(3000)
  const pp4 = await p4.evaluate(() => window.__mystTest.probe())
  const gone = await p4.evaluate(() => !document.querySelector('canvas[data-linkfx]'))
  r.check('the hub book carries the explorer home to the cave', pp4.node === 'cave' && pp4.link === null, pp4.node)
  r.check('the starfield clears when the flight ends', gone, 'overlay removed')
  const drum = await p4.evaluate(() => window.__mystTest.clueStars())
  r.check('the observatory drum wears three seeded silhouettes', drum.length === 3 && new Set(drum).size === 3, drum.join(','))
  r.check('the star-wheel ran with zero page errors', errs4.length === 0, errs4.join(' | '))
}

// #1010 — the rocket, driven live: note at the seam, saddle, ignition, and the
// ride flying off the RAF clock in real time until the surface ending.
{
  const p3 = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const errs = []
  p3.on('pageerror', (e) => errs.push(String(e)))
  const rr0 = await p3.evaluate(() => window.__mystTest.nearRocket())
  r.check('the solver parks you in the cave with the AMATEM note', rr0.node === 'cave' && rr0.obsNote, JSON.stringify(rr0))
  await p3.evaluate(() => window.__mystTest.click('rocketDoor'))
  await p3.waitForTimeout(150)
  await p3.evaluate(() => window.__mystTest.click('rocketDoor'))
  await p3.waitForTimeout(150)
  let pp = await p3.evaluate(() => window.__mystTest.probe())
  r.check('the note opens the metal seam', pp.flags.includes('rocketOpen'), pp.flags.filter((f) => f.startsWith('rocket')).join(','))
  await p3.evaluate(() => window.__mystTest.click('rocketDoor'))
  await p3.waitForTimeout(300)
  pp = await p3.evaluate(() => window.__mystTest.probe())
  r.check('through the seam into the silo', pp.node === 'rocketSilo', pp.node)
  await p3.keyboard.press('Space')
  await p3.waitForTimeout(250)
  let rk = await p3.evaluate(() => window.__mystTest.rocket())
  r.check('Space on the saddle mounts the rocket', rk.ride === 'seated', rk.ride)
  await p3.evaluate(() => window.__mystTest.click('igniteSwitch'))
  await p3.waitForTimeout(1400)
  rk = await p3.evaluate(() => window.__mystTest.rocket())
  r.check('the switch wakes the ride (ignite, then the clock takes over)', ['ignite', 'liftoff'].includes(rk.ride) && rk.h >= 0, JSON.stringify(rk))
  await p3.waitForTimeout(3500)
  rk = await p3.evaluate(() => window.__mystTest.rocket())
  r.check('the rocket is climbing for real (camera rides the saddle)', rk.h > 40 && rk.dark > 0.2, `h=${rk.h.toFixed(1)} dark=${rk.dark.toFixed(2)}`)
  const pix = await p3.evaluate(() => {
    const c = document.querySelector('canvas[data-myst-stage]')
    if (!c) return 0
    const t = document.createElement('canvas'); t.width = 160; t.height = 90
    t.getContext('2d').drawImage(c, 0, 0, 160, 90)
    return t.toDataURL('image/png').length
  })
  r.check('the ascent renders pixels', pix > 5000, `dataURL ${pix} bytes`)
  await p3.waitForTimeout(7000)
  rk = await p3.evaluate(() => window.__mystTest.rocket())
  pp = await p3.evaluate(() => window.__mystTest.probe())
  r.check('the ride splashes down into the surface ending', pp.ending === 'surface' && rk.ride === 'landed', `${pp.ending}/${rk.ride}`)
  r.check('the rocket ride ran with zero page errors', errs.length === 0, errs.join(' | '))
}

// #1024 — the SPECTATOR live: park in the control room, open the sphere, and
// watch the lenses. Sealed ages stay dark glass; a linked age must animate —
// sampled pixels differ between two instants of the same clock.
{
  const p5 = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const errs5 = []
  p5.on('pageerror', (e) => errs5.push(String(e)))
  const sp0 = await p5.evaluate(() => window.__mystTest.nearSpectator())
  r.check('the solver parks you at the SPECTATOR', sp0.node === 'mechRoom' && sp0.views.every((v) => v.age), JSON.stringify(sp0.views.map((v) => `${v.age}:${v.unlocked ? 'L' : '-'}`)))
  await p5.evaluate(() => window.__mystTest.click('spectator'))
  await p5.waitForTimeout(500)
  const v1 = await p5.evaluate(() => window.__mystTest.visions())
  r.check('the sphere shows four live lenses', v1.panel === 'spectator' && v1.views.length === 4 && v1.views.every((v) => v.live), JSON.stringify(v1))
  r.check('only Mechanical is clear on the way to the sphere', v1.views.filter((v) => v.unlocked).length === 1, JSON.stringify(v1.views.map((v) => `${v.age}:${v.unlocked}`)))
  const mA = await p5.evaluate(() => window.__mystTest.visionSig('mechanical'))
  const seA = await p5.evaluate(() => window.__mystTest.visionSig('selenitic'))
  await p5.waitForTimeout(900)
  const mB = await p5.evaluate(() => window.__mystTest.visionSig('mechanical'))
  r.check('the linked lens is alive — its picture moves on the clock', mA.lit > 4 && mB.lit > 4 && mA.sum !== mB.sum, JSON.stringify([mA, mB]))
  r.check('an unlinked lens keeps its seal — dark churn, no vision', seA.lit <= 4, JSON.stringify(seA))
  // #7200 item 1 — the five-pane law (#838 item 7 added the dome pane): four
  // labelled Age lenses (one clear on the way to the sphere, three sealed) +
  // the myst dome pane, which carries no data-unlocked — it answers true by
  // standing there, so its entry reads `myst:undefined`.
  const dom = await p5.evaluate(() => [...document.querySelectorAll('canvas[data-vision]')].map((c) => `${c.dataset.vision}:${c.dataset.unlocked}`))
  r.check('the panel carries one labelled lens per Age', dom.length === 5 && dom.some((d) => d.endsWith(':1')) && dom.filter((d) => d.endsWith(':0')).length === 3 && dom.includes('myst:undefined'), dom.join(','))
  await p5.keyboard.press('Space')
  await p5.waitForTimeout(200)
  const spAll = await p5.evaluate(() => {
    const out = window.__mystTest.nearSpectator('all')
    window.__mystTest.click('spectator')
    return out
  })
  await p5.waitForTimeout(500)
  const sigs = {}
  for (const age of ['selenitic', 'stoneship', 'mechanical', 'channelwood']) sigs[age] = await p5.evaluate((a) => window.__mystTest.visionSig(a), age)
  await p5.waitForTimeout(900)
  let moved = 0
  for (const age of Object.keys(sigs)) {
    const later = await p5.evaluate((a) => window.__mystTest.visionSig(a), age)
    if (later.sum !== sigs[age].sum && later.lit > 4) moved++
  }
  r.check('a walker who knows every Age sees four moving visions', spAll.views.every((v) => v.unlocked) && moved === 4, `${moved}/4 moved`)
  r.check('the Spectator ran with zero page errors', errs5.length === 0, errs5.join(' | '))
}

// #1027 — phone reach: at a phone portrait viewport the Spectator stacks its
// four Age lenses in a single (taller) column rather than two tiny panes side
// by side, and every pane paints at 2× its on-screen size so the gear teeth,
// the ship and the star-wheel hold their detail on a low-quality phone screen.
// #7200 item 1 — the pane count is five: the four Age lenses plus the #838
// dome pane, which sits in the home/portrait row below the stack (its centre
// is not the column's) and paints at 2× like the rest.
{
  const ph = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 390, height: 844 } })
  const errsPh = []
  ph.on('pageerror', (e) => errsPh.push(String(e)))
  await ph.evaluate(() => window.__mystTest.nearSpectator('all'))
  await ph.evaluate(() => window.__mystTest.click('spectator'))
  await ph.waitForTimeout(400)
  const lens = await ph.evaluate(() => [...document.querySelectorAll('canvas[data-vision]')].map((c) => {
    const r = c.getBoundingClientRect()
    return { age: c.dataset.vision, x: r.x + r.width / 2, back: c.width / (r.width || 1) }
  }))
  const ages = lens.filter((l) => l.age !== 'myst')
  const cols = new Set(ages.map((l) => Math.round(l.x))).size
  r.check('on a phone the four lenses stack in one column', lens.length === 5 && ages.length === 4 && cols === 1, `cols ${cols} x=[${lens.map((l) => Math.round(l.x)).join(',')}]`)
  r.check('every lens paints at 2× its on-screen size (crisp on a phone)', lens.length === 5 && lens.every((l) => l.back > 1.8 && l.back < 2.2), lens.map((l) => l.back.toFixed(2)).join(','))
  r.check('the phone Spectator ran with zero page errors', errsPh.length === 0, errsPh.join(' | '))
}

// #7193 — the expedition notebook, live: play real steps, reload the page
// (the SAME context — the store survives a reload), start again, and the
// island remembers where the player stood. A ?seed= pin beats the notebook
// (#1008), so it beats the save too: a pinned page always lands on a fresh
// island, never on another expedition's walk.
{
  const pr = await openGame(browser, { url: URL, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const errsR = []
  pr.on('pageerror', (e) => errsR.push(String(e)))
  // #11978 — the plain URL opens the Book of Myst act; play through it with
  // real keys before the walk the notebook measures. The resume reload below
  // skips the act — the notebook remembers a reader who has already read.
  await pr.waitForTimeout(400)
  await pr.keyboard.press('Space')
  await pr.waitForTimeout(300)
  await pr.keyboard.press('Space')
  await pr.waitForTimeout(700)
  await pr.evaluate(() => { window.__mystTest.action({ t: 'move', id: 'dockBeach' }); window.__mystTest.action({ t: 'move', id: 'toLanding' }) })
  // Wait for the throttled write itself — the sim clock (not wall time) gates
  // it, and a multi-page browser can starve a page's frames. The anchor write
  // from start already landed, so wait for the POST-WALK state, not the key.
  await pr.waitForFunction(() => {
    try { return JSON.parse(localStorage.getItem('myst:expedition-v1') || 'null')?.node === 'landing' } catch { return false }
  }, null, { timeout: 8000 })
  const beforeR = await pr.evaluate(() => ({ node: window.__mystTest.state().node, msg: window.__mystTest.state().message }))
  r.check('the walk really happened before the reload (setup)', beforeR.node === 'landing', beforeR.node)
  await pr.reload({ waitUntil: 'load' })
  await pr.waitForFunction(() => !!window.__mystTest, null, { timeout: 15000 })
  await pr.keyboard.press('Enter')
  await pr.waitForTimeout(500)
  const afterR = await pr.evaluate(() => ({ node: window.__mystTest.state().node, msg: window.__mystTest.state().message }))
  r.check('the expedition survives a reload — same island, same node', afterR.node === 'landing' && afterR.node === beforeR.node, afterR.node)
  r.check('the last words survive — the player resumes mid-thought', afterR.msg === beforeR.msg, afterR.msg.slice(0, 40))
  r.check('the resumed expedition ran with zero page errors', errsR.length === 0, errsR.join(' | '))
  await pr.close()

  const pp = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  await pp.evaluate(() => { window.__mystTest.action({ t: 'move', id: 'dockBeach' }) })
  await pp.waitForFunction(() => {
    try { return JSON.parse(localStorage.getItem('myst:expedition-v1') || 'null')?.node === 'cliffPath' } catch { return false }
  }, null, { timeout: 8000 })
  await pp.reload({ waitUntil: 'load' })
  await pp.waitForFunction(() => !!window.__mystTest, null, { timeout: 15000 })
  await pp.keyboard.press('Enter')
  await pp.waitForTimeout(500)
  const pAfter = await pp.evaluate(() => ({ node: window.__mystTest.state().node, seed: window.__mystTest.codes().seed }))
  r.check('the ?seed= pin beats the save — a pinned reload lands on the fresh pinned island', pAfter.node === 'dock' && pAfter.seed === 42, `${pAfter.node} seed ${pAfter.seed}`)
  await pp.close()
}

// #8681 — the frozen-frame law: the island's threshold must breathe. The
// landing used to be a dead photograph — `amb: 'wind'` played over a frame
// whose canvas was byte-identical across an 8-second window at every sample.
// Three samples of the landing's stage, 1.6 s apart: no two may be identical.
// (Proven able to fail: on the pre-fix frame all three came back byte-equal.)
{
  const pb = await openGame(browser, { url: URL, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  // #11978 — the plain URL opens into the Book of Myst act; the book's scene
  // is a still photograph, so clear the act (Space, Space) before sampling
  // the landing's breath — the frozen-frame law is about the island.
  await pb.waitForTimeout(400)
  await pb.keyboard.press('Space')
  await pb.waitForTimeout(300)
  await pb.keyboard.press('Space')
  await pb.waitForTimeout(900)
  await pb.evaluate(() => window.__mystTest.goto('landing'))
  // #10326 item 1 — the samples poll for change, they don't wait a fixed
  // 1.6 s: on a slow renderer (software GL — this lane's 3090 idles at 2–7 fps
  // with multi-second stalls) the goto's scene build and first landing frame
  // land after the old interval had already fired, and two stale samples read
  // a breathing view as frozen. The law stays: a dead photograph still fails —
  // each poll gives up after 10 s and hands back the same bytes.
  const frame = () => pb.evaluate(() => {
    const c = document.querySelector('canvas[data-myst-stage]')
    if (!c) return ''
    const t = document.createElement('canvas'); t.width = 160; t.height = 90
    const x = t.getContext('2d'); x.drawImage(c, 0, 0, 160, 90)
    return x.canvas.toDataURL('image/png')
  })
  const moved = async (prev) => {
    for (let i = 0; i < 40; i++) {
      const f = await frame()
      if (f && f !== prev) return f
      await pb.waitForTimeout(250)
    }
    return prev
  }
  const f1 = await frame()
  const f2 = await moved(f1)
  const f3 = await moved(f2)
  r.check('the landing breathes — no two samples of its frame are byte-identical', !!f1 && !!f2 && !!f3 && f1 !== f2 && f2 !== f3 && f1 !== f3, `lens ${f1.length}/${f2.length}/${f3.length}`)
  await pb.close()
}

// #10146 — the trap fates reach the fate screen. The red and blue books park
// their fate in `pending` and the loop's own tick lands it (#838) — but the
// landing runs on the LINK branch, which used to drop the tick's events and
// never hand the frame to the ending screen: a player who took a brother's
// book was left in the library with no card, no restart prompt and a silent
// fall, while Space/Enter/tap stayed gated behind the ending screen. Proved
// able to fail: before the fix the card check found no h1 at all and the
// restart leg stayed on the library.
{
  const pt = await openGame(browser, { url: `${URL}?seed=42`, hook: '__mystTest', start: true, viewport: { width: 960, height: 540 } })
  const errsT = []
  pt.on('pageerror', (e) => errsT.push(String(e)))
  const scriptT = await pt.evaluate(() => window.__mystTest.script())
  await pt.evaluate((acts) => { for (const a of acts) window.__mystTest.action(a) }, scriptT.slice(0, -1))
  await pt.evaluate(() => window.__mystTest.click('redBook'))
  let endedT = null
  for (let i = 0; i < 40; i++) { endedT = await pt.evaluate(() => window.__mystTest.probe().ending); if (endedT) break; await pt.waitForTimeout(200) }
  r.check('the red-book trap lands its fate', endedT === 'sirrus', String(endedT))
  const cardT = await pt.evaluate(() => { const h = document.querySelector('h1'); return h ? h.textContent : null })
  r.check('the trap fate reaches the fate screen with its card', cardT === 'SIRRUS IS FREE — AND YOU ARE NOT', String(cardT))
  await pt.keyboard.press('Space')
  await pt.waitForTimeout(600)
  const prT = await pt.evaluate(() => window.__mystTest.probe())
  r.check('Space links back to Myst from the trap card', prT.node === 'dock' && prT.ending === null, `${prT.node}/${prT.ending}`)
  r.check('the trap leg runs with zero pageerrors', errsT.length === 0, errsT.join(' | '))
  await pt.close()
}

r.exit(browser)
