// mysttapcheck — #10159 item 2: "taps answer" is not "taps land". At 390×844
// the 960×540 stage letterboxes to a 390×219 band (s ≈ 0.406): the dock marker
// steles measure 22×63 and 14×49 css px and the cave seam's water plate reads
// as a 4 px-tall band — slivers inside a band, each thinner than the 44 css px
// platform minimum for a thumb target. And a thumb misses them two ways: a
// total raycast miss (thin dressed geometry), or a stolen tap (dockBeach's
// invisible pick plane stands BEHIND the steles, so a near-miss ray "hits" the
// plane and walks the player somewhere they never aimed). Drive the DEV-only
// __mystTest probes (tapBoxes + pickAt) in system Chrome with touch on: every
// drawn spot answers a tap at its own centre, a near-miss inside one thumb
// radius lands on the spot under the finger, far taps stay taps that miss, and
// a real touchscreen.tap on the stele proves the touch path end to end (the
// forePanel's real tap is measured instead of asserted: the #384 floating-stick
// zone owns the left half once the pad is visible — a finding for the issue).

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.MYST_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/myst`
const THUMB = 44 // css px — the platform minimum thumb target
const browser = await launch({ headless: true })
const r = new Report('mysttapcheck')
const page = await openGame(browser, { url: URL, hook: '__mystTest', start: true, touch: true, viewport: { width: 390, height: 844 } })

const tapBoxes = () => page.evaluate(() => window.__mystTest.tapBoxes())
const pickAt = (x, y) => page.evaluate(([x, y]) => window.__mystTest.pickAt(x, y), [x, y])
const state = () => page.evaluate(() => { const s = window.__mystTest.state(); return { node: s.node, turn: s.turn, panelOpen: s.panelOpen, message: s.message } })
const box = (boxes, id) => boxes.find((b) => b.id === id && !b.proxy && b.onScreen)
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })

// A point OUTSIDE the box but within one thumb radius of its centre — the
// near-miss a thumb makes on a sliver. Vertical first (a tall thin stele or a
// wide band); horizontal when the box is too tall for the thumb to straddle.
const nearMiss = (b) => {
  const c = centre(b)
  if (b.h / 2 + 6 <= THUMB - 8) return { x: c.x, y: c.y + b.h / 2 + 6 }
  return { x: c.x + b.w / 2 + 6, y: c.y }
}

// ---- dock: the marker steles (#10159's named spots) ------------------------
let tb = await tapBoxes()
const stageTop = tb.rect.top + (tb.rect.height - 540 * tb.scale) / 2
r.info('stage', `canvas ${tb.rect.width}×${tb.rect.height}, scale ${tb.scale.toFixed(3)} — thumb ${THUMB} css px`)
for (const id of ['marker0', 'marker1']) {
  const b = box(tb.boxes, id)
  if (!r.check(`${id}: drawn and on screen`, !!b, b ? `${b.w}×${b.h} css px` : 'no box')) continue
  r.info(`${id} size`, `${b.w}×${b.h} css px at 390×844 — thumb is ${THUMB}px${b.w < THUMB ? ' (thinner than a thumb)' : ''}`)
  const c = centre(b)
  r.check(`${id}: tap at drawn centre hits it`, (await pickAt(c.x, c.y)) === id)
  const nm = nearMiss(b)
  r.check(`${id}: near-miss inside thumb still lands on it`, (await pickAt(nm.x, nm.y)) === id,
    `offset (${Math.round(nm.x - c.x)},${Math.round(nm.y - c.y)}) css px — before the rescue this ray hit dockBeach's plane behind the stele`)
}
// The dressed forechamber panel keeps its own tap: dressed geometry answers
// where it stands, the rescue never overreaches onto a visible object.
const fp = box(tb.boxes, 'forePanel')
if (r.check('forePanel: drawn and on screen', !!fp)) {
  const c = centre(fp)
  r.check('forePanel: tap at drawn centre hits it (dressed wins)', (await pickAt(c.x, c.y)) === 'forePanel', `${fp.w}×${fp.h} css px`)
}
// The whole visible beach strip sits inside the rescue radius of the dressed
// spots, so a sand tap now examines the nearest marker — the issue's ask, not
// a regression: the plane still answers wherever no dressed spot is near.
const beach = tb.boxes.find((b) => b.id === 'dockBeach' && b.onScreen)
if (beach) {
  const dressed = tb.boxes.filter((b) => !b.proxy && b.onScreen).map(centre)
  let bestD = -1
  for (let i = 1; i <= 20; i++) {
    const p = { x: beach.x + (beach.w * i) / 21, y: beach.y + beach.h / 2 }
    bestD = Math.max(bestD, Math.min(...dressed.map((c) => Math.hypot(p.x - c.x, p.y - c.y))))
  }
  r.info('dockBeach', `plane ${beach.w}×${beach.h} css px; farthest point is ${Math.round(bestD)} css px from the nearest dressed spot (thumb ${THUMB})`)
}
// Far taps stay misses: sky above the horizon is nothing a finger meant to hit.
r.check('sky tap misses everything', (await pickAt(tb.rect.left + tb.rect.width / 2, stageTop + 5)) === null)

// ---- cave: the seam's water plate (#10159's other named spot) --------------
// goto resets turn to 0. Round 25 (#10562) seated the cave pose INSIDE the
// shell looking at the content cluster, so the seam is framed at the arrival
// pose itself — the old "one left turn" predates the re-seat and read the
// room from outside it (0 plates, then a crash on the missing seam).
await page.evaluate(() => window.__mystTest.goto('cave'))
tb = await tapBoxes()
const plates = tb.boxes.filter((b) => b.id === 'rocketDoor' && !b.proxy && b.onScreen)
// The thinnest plate is the seam proper: the 16×16 water plane seen near
// edge-on, a band a few css px tall. That is the sliver the issue named.
const seam = plates.slice().sort((a, b) => a.w * a.h - b.w * b.h)[0]
if (r.check('rocketDoor: seam drawn and on screen at the arrival pose', !!seam, `${plates.length} plate(s)`)) {
  r.info('seam size', plates.map((p) => `${p.w}×${p.h}`).join(' and ') + ` css px at 390×844 — the water plate is a ${seam.h}px band; a ${THUMB}px thumb cannot aim it by eye`)
  const sc = centre(seam)
  r.check('rocketDoor: tap at drawn centre hits it', (await pickAt(sc.x, sc.y)) === 'rocketDoor')
  const snm = nearMiss(seam)
  r.check('rocketDoor: near-miss inside thumb still lands on it', (await pickAt(snm.x, snm.y)) === 'rocketDoor',
    `offset (${Math.round(snm.x - sc.x)},${Math.round(snm.y - sc.y)}) css px — before the rescue this ray missed every mesh`)
  // The top of the stage is more than a thumb from every dressed anchor here:
  // a far tap must stay a miss, not walk the player into the seam.
  r.check('cave: far tap misses everything', (await pickAt(tb.rect.left + 12, stageTop + 5)) === null)
} else {
  r.exit(browser)
}

// ---- chanWheel: the gear the wheel's bite promises (#10702) ----------------
// Scout round 28 measured the bite's reward untappable: the gear stood behind
// the shelter box and every pixel of it belonged to the page's dressed meshes
// (0 exposed at all eight turns; 387 only after the page was taken), so the
// game's own gear-before-page solve order was impossible with a real mouse.
// The lid now swings open on the bite and the gear rides to the mouth's inner
// side, face to the player — dressed and nearest at its own pixels (#10159).
await page.evaluate(() => window.__mystTest.goto('chanWheel'))
await page.waitForTimeout(400)
// the bite: three hauls of the wheel (hook-set — this gate measures the tap,
// not the puzzle)
for (let k = 0; k < 3; k++) { await page.evaluate(() => window.__mystTest.click('wheelTurn')); await page.waitForTimeout(350) }
tb = await tapBoxes()
const gb = box(tb.boxes, 'gearChan')
if (r.check('gearChan: drawn and on screen after the bite', !!gb, gb ? `${gb.w}×${gb.h} css px at the arrival pose` : 'no box — the bite’s gear never framed')) {
  r.info('gearChan size', `${gb.w}×${gb.h} css px at 390×844 — thumb is ${THUMB}px`)
  const c = centre(gb)
  r.check('gearChan: tap at drawn centre hits it (the page no longer steals the ray)', (await pickAt(c.x, c.y)) === 'gearChan')
  await page.touchscreen.tap(c.x, c.y)
  await page.waitForTimeout(450)
  const taken = await page.evaluate(() => { const s = window.__mystTest.state(); return { gear: !!s.flags.gearChannelwood, msg: (s.message || '').slice(0, 70) } })
  r.check('gearChan: a real tap lifts the gear', taken.gear, taken.msg)
  // once the gear is gone the face behind it answers as the page again — the
  // solve route's gear-before-page order, both halves reachable by thumb
  await page.waitForTimeout(1800)
  r.check('gearChan: the page stands behind it once the gear is gone', (await pickAt(c.x, c.y)) === 'pageChannelwoodRed')
} else {
  r.exit(browser)
}

// ---- the real fingers: one touchscreen.tap per interaction ----------------
await page.evaluate(() => window.__mystTest.goto('dock'))
await page.waitForTimeout(350)
tb = await tapBoxes()
const m1 = box(tb.boxes, 'marker1')
if (r.check('marker1: drawn after returning to the dock', !!m1)) {
  const c = centre(m1)
  await page.touchscreen.tap(c.x, c.y)
  await page.waitForTimeout(400)
  const st = await state()
  r.check('real tap on the stele reads the marker', /^A marker /.test(st.message) && st.panelOpen === null,
    `message "${st.message.slice(0, 48)}…", panelOpen=${st.panelOpen}`)
}
// forePanel's real tap: the stele tap above was the first touch of the session,
// and the window's touchstart listener re-shows the pad (VirtualControls step 5:
// hide on keyboard, show on touch). The floatMode stick zone — `fixed left-0
// top-0 bottom-0 w-1/2 z-40` — then covers the LEFT half of the screen, and
// forePanel's centre (x≈105 of 390) lives there: the stick anchors on it before
// the canvas ever sees the touch. That is the #384 floating-stick law shared by
// every stick-layout game, measured here so the finding on #10159 is evidence,
// not a pick failure — the synthetic pickAt above proves forePanel is a valid
// target, and the synthetic click proves the panel path end to end.
const fpBox = box(tb.boxes, 'forePanel')
if (r.check('forePanel: drawn after returning to the dock', !!fpBox)) {
  const c = centre(fpBox)
  const cover = await page.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x, y)
    return e ? (e.dataset && e.dataset.vc ? `stick zone (${e.dataset.vc})` : e.tagName) : 'nothing'
  }, [c.x, c.y])
  r.info('forePanel real tap', `centre (${Math.round(c.x)},${Math.round(c.y)}) is covered by the ${cover} — left-half taps belong to the floating stick while the pad is visible (#384 law); pick + panel verified synthetically instead`)
  await page.evaluate(() => window.__mystTest.click('forePanel'))
  await page.waitForTimeout(300)
  const st = await state()
  r.check('forePanel click opens the markers panel', st.panelOpen === 'markers', `panelOpen=${st.panelOpen}`)
  await page.evaluate(() => window.__mystTest.action({ t: 'closePanel' }))
  await page.waitForTimeout(200)
  r.check('panel closes and the island answers again', (await state()).panelOpen === null)
}

// ---- mechWalk: the gear gallery the prose promises (#10777) ----------------
// Scout round 29 measured the sub-quest untappable in the strongest sense:
// gearWall / gearLid / nicheBook were bare spots on invisible backfill planes
// while the game's own voice described "a bronze wall of five gear-slots", "a
// steel lid, riveted and cross-braced, set into the tower's stone at shoulder
// height" and "a seam runs square through the stone — a niche, sealed". The
// wall now stands at its own bearing from the seated pose, dressed and nearest
// at its pixels (#10159's law). The gallery reads at one left turn from the
// arrival pose (view bearing -65: the wall spans -89..-55, the lid -59..-45);
// goto resets turn to 0, the same pose law as the cave's re-seat.
await page.evaluate(() => window.__mystTest.goto('mechWalk'))
await page.waitForTimeout(400)
await page.keyboard.press('ArrowLeft')
await page.waitForTimeout(400)
tb = await tapBoxes()
// the biggest drawn box per id — the hidden twins (the book behind the seam,
// the tower's gear behind the lid) project as sub-pixel points and must never
// win the box over their visible host
const bigBox = (id) => tb.boxes.filter((b) => b.id === id && !b.proxy && b.onScreen)
  .sort((a, b) => b.w * b.h - a.w * a.h)[0]
for (const [id, what] of [['gearWall', 'the bronze wall'], ['gearLid', 'the steel lid'], ['nicheBook', 'the sealed seam']]) {
  const b = bigBox(id)
  if (!r.check(`${id}: ${what} drawn and on screen at the gallery pose`, !!b, b ? `${b.w}×${b.h} css px` : 'no box')) continue
  r.info(`${id} size`, `${b.w}×${b.h} css px at 390×844 — thumb is ${THUMB}px${b.w < THUMB ? ' (thinner than a thumb)' : ''}`)
  const c = centre(b)
  r.check(`${id}: tap at drawn centre hits it`, (await pickAt(c.x, c.y)) === id)
}
// the real finger: a tap on the lid answers with the need — the switches have
// not run yet, and the needMsg is the lid's own prose ("A steel lid, riveted…")
const lb = bigBox('gearLid')
if (lb) {
  const c = centre(lb)
  await page.touchscreen.tap(c.x, c.y)
  await page.waitForTimeout(450)
  const st = await state()
  r.check('gearLid: a real tap answers the sealed lid with its need', /steel lid/.test(st.message || ''), `message "${(st.message || '').slice(0, 60)}…"`)
}
// the wall's tap opens the gears panel — the seating path's front door (the
// seating itself is the solver's route, not this gate's: taps, not puzzles)
await page.evaluate(() => window.__mystTest.click('gearWall'))
await page.waitForTimeout(300)
const gst = await state()
r.check('gearWall: the wall opens the gears panel', gst.panelOpen === 'gears', `panelOpen=${gst.panelOpen}`)
await page.evaluate(() => window.__mystTest.action({ t: 'closePanel' }))
await page.waitForTimeout(200)
r.check('panel closes and the gallery answers again', (await state()).panelOpen === null)

r.exit(browser)