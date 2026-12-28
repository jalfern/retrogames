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
// #10810 — the doorway cone's enterRoom share the dressed face must win back
// at phone scale (measured before the face: 12/165 = 7%; with the face: 57/165
// = 35%, the rest of the cone being the open leaf's and the button's own
// pixels and halos). Set beneath the post-fix measurement, above the floor.
const DOORWAY_CONE_MIN = 0.3
const browser = await launch({ headless: true })
const r = new Report('mysttapcheck')
const page = await openGame(browser, { url: URL, hook: '__mystTest', start: true, touch: true, viewport: { width: 390, height: 844 } })

const tapBoxes = () => page.evaluate(() => window.__mystTest.tapBoxes())
const pickAt = (x, y) => page.evaluate(([x, y]) => window.__mystTest.pickAt(x, y), [x, y])
const state = () => page.evaluate(() => { const s = window.__mystTest.state(); return { node: s.node, turn: s.turn, panelOpen: s.panelOpen, bookStage: s.bookStage, message: s.message } })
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

// ---- book: the opening act (#11978) — a phone opens the Book of Myst -------
// The 1993 way, with real fingers: a touchscreen.tap on the cover, then on
// the page. During the act tapBoxes reports the book's own meshes through the
// book's camera, so the taps aim at what the screen actually shows.
let bs = await state()
r.check('the phone opens into the Book of Myst', bs.bookStage === 'closed', `${bs.bookStage}`)
let bb = await tapBoxes()
const cover = box(bb.boxes, 'mystBook')
if (r.check('book: the cover is drawn and on screen', !!cover, cover ? `${cover.w}×${cover.h} css px` : 'no box')) {
  const c = centre(cover)
  r.check('book: tap at the cover centre hits it', (await pickAt(c.x, c.y)) === 'mystBook')
  await page.touchscreen.tap(c.x, c.y)
  await page.waitForTimeout(400)
}
bs = await state()
r.check('book: the tap opened the cover', bs.bookStage === 'open', `${bs.bookStage}`)
bb = await tapBoxes()
const pg = box(bb.boxes, 'mystPage')
if (r.check('book: the open page is drawn and on screen', !!pg, pg ? `${pg.w}×${pg.h} css px` : 'no box')) {
  const c = centre(pg)
  r.check('book: tap at the page centre hits it', (await pickAt(c.x, c.y)) === 'mystPage')
  await page.touchscreen.tap(c.x, c.y)
  await page.waitForTimeout(900)
}
bs = await state()
r.check('book: touching the page lands at the dock', bs.bookStage === null && bs.node === 'dock', `${bs.bookStage}/${bs.node}`)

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

// ---- mechTop: the doorway the phone can see (#10810) ------------------------
// Scout round 29 measured the tower-top doorway as a pick desert at 390×844:
// over the 65×93 css px enterRoom cone a 6 px grid answered mechDoorBtn on 107
// cells and mechSendDown on 42, enterRoom on 12 — the gantry controls' 44 css px
// thumb halos (which do not shrink with the scene) swallow the whole doorway,
// and the bare enterRoom plane could only answer its top and bottom strips. The
// doorway now wears its own dressed face — the dark passage plane seated in the
// frame where the door hangs when open — so the opening answers the door at its
// own pixels, the rescue halo lands on the door for a thumb near-miss, and a
// real tap walks through it. The shut door keeps its law: tap it, press the
// release.
await page.evaluate(() => window.__mystTest.goto('mechTop'))
await page.waitForTimeout(400)
tb = await tapBoxes()
const shutDoor = box(tb.boxes, 'mechDoorBtn')
if (r.check('mechTop: the shut door is drawn and on screen', !!shutDoor, shutDoor ? `${shutDoor.w}×${shutDoor.h} css px` : 'no box')) {
  const c = centre(shutDoor)
  r.check('mechTop: tap at the shut door centre still presses the release', (await pickAt(c.x, c.y)) === 'mechDoorBtn')
}
// stage the solve: the cage down, then the button swings the door open
await page.evaluate(() => window.__mystTest.click('mechSendDown'))
await page.waitForTimeout(500)
await page.evaluate(() => window.__mystTest.click('mechDoorBtn'))
await page.waitForTimeout(1600)
tb = await tapBoxes()
const face = box(tb.boxes, 'enterRoom')
const cone = tb.boxes.find((b) => b.id === 'enterRoom' && b.proxy && b.onScreen)
if (r.check('mechTop: the open doorway wears a dressed face', !!face, face ? `${face.w}×${face.h} css px` : 'enterRoom is still a bare plane — the cone has no dressed answer')) {
  r.info('face size', `${face.w}×${face.h} css px at 390×844 — thumb is ${THUMB}px; the face's rescue halo makes the answer thumb-wide`)
  const c = centre(face)
  r.check('mechTop: tap at the doorway face answers the door', (await pickAt(c.x, c.y)) === 'enterRoom')
  const nm = nearMiss(face)
  r.check('mechTop: near-miss inside thumb still lands on the door', (await pickAt(nm.x, nm.y)) === 'enterRoom',
    `offset (${Math.round(nm.x - c.x)},${Math.round(nm.y - c.y)}) css px — before the face this ray was rescued to the button or the lever`)
  // the controls keep their own pixels: the lever still answers at its own box,
  // the doorway's face does not overreach onto it
  const lv = box(tb.boxes, 'mechSendDown')
  if (lv) {
    const lc = centre(lv)
    r.check('mechTop: the lever still answers at its own pixels', (await pickAt(lc.x, lc.y)) === 'mechSendDown')
  }
}
// the cone grid: the doorway must dominate its own projection now — measured
// before the face, enterRoom took 12 of 165 cells (7%); the face and its halo
// take the doorway's share of the cone back.
if (cone) {
  const tally = {}
  let cells = 0
  for (let gx = cone.x + 3; gx < cone.x + cone.w; gx += 6) {
    for (let gy = cone.y + 3; gy < cone.y + cone.h; gy += 6) {
      const id = (await pickAt(gx, gy)) || 'MISS'
      tally[id] = (tally[id] || 0) + 1
      cells++
    }
  }
  const er = tally.enterRoom || 0
  r.check('mechTop: the doorway takes its share of the cone back at phone scale', er / cells >= DOORWAY_CONE_MIN,
    `enterRoom ${er}/${cells} cells (${Math.round((er / cells) * 100)}%) — before the face this read 12/165 (7%); the rest of the cone is the open leaf's and the button's own pixels and halos`)
  r.info('cone tally', JSON.stringify(tally))
  // the real finger: a tap on the doorway walks through it — the node the whole
  // sub-quest hangs on, answered by the face under the thumb (skipped when the
  // face is missing: the red run must report, not crash)
  if (face) {
    const fc = centre(face)
    await page.touchscreen.tap(fc.x, fc.y)
    await page.waitForTimeout(600)
    const thru = await state()
    r.check('mechTop: a real tap on the doorway walks through it', thru.node === 'mechRoom', `node=${thru.node}`)
  }
}
// desktop keeps its generosity: the same cone at 1280×720 answered enterRoom
// on 870 of 1189 cells before the face; the face adds dressed pixels of its
// own and the cone plane still answers the air around the doorway, so the
// share must not fall.
const desk = await openGame(browser, { url: URL, hook: '__mystTest', start: true, touch: false, viewport: { width: 1280, height: 720 } })
await desk.evaluate(() => window.__mystTest.goto('mechTop'))
await desk.waitForTimeout(400)
await desk.evaluate(() => window.__mystTest.click('mechSendDown'))
await desk.waitForTimeout(500)
await desk.evaluate(() => window.__mystTest.click('mechDoorBtn'))
await desk.waitForTimeout(1600)
const dtb = await desk.evaluate(() => window.__mystTest.tapBoxes())
const dface = dtb.boxes.find((b) => b.id === 'enterRoom' && !b.proxy && b.onScreen)
const dcone = dtb.boxes.find((b) => b.id === 'enterRoom' && b.proxy && b.onScreen)
const deskPick = (x, y) => desk.evaluate(([x, y]) => window.__mystTest.pickAt(x, y), [x, y])
if (r.check('mechTop desktop: the doorway face is drawn', !!dface, dface ? `${dface.w}×${dface.h} css px` : 'no dressed face')) {
  r.check('mechTop desktop: tap at the doorway face answers the door', (await deskPick(dface.x + dface.w / 2, dface.y + dface.h / 2)) === 'enterRoom')
}
if (dcone) {
  const tally = {}
  let cells = 0
  for (let gx = dcone.x + 6; gx < dcone.x + dcone.w; gx += 6) {
    for (let gy = dcone.y + 6; gy < dcone.y + dcone.h; gy += 6) {
      const id = (await deskPick(gx, gy)) || 'MISS'
      tally[id] = (tally[id] || 0) + 1
      cells++
    }
  }
  const er = tally.enterRoom || 0
  r.check('mechTop desktop: the cone stays generous', er / cells >= 0.6,
    `enterRoom ${er}/${cells} cells (${Math.round((er / cells) * 100)}%) — before the face this read 870/1189 (73%)`)
  r.info('desktop cone tally', JSON.stringify(tally))
}

// ---- keyboard-only: a panel is operable, not just closable (#11798) --------
// Scout round 36 measured the keyboard leg at the safe: with a panel open the
// window handler took Space/Enter as "close" and dropped every other key, so
// Tab could focus a dial but nothing could press it — a keyboard-only player
// could open the safe and never turn it, and the game could not be finished
// without a mouse. Arrows now walk the card's buttons, Space/Enter presses the
// focused one, and Escape (or Space/Enter with nothing focused) still closes.
await desk.evaluate(() => window.__mystTest.goto('cabin'))
await desk.waitForTimeout(400)
await desk.evaluate(() => window.__mystTest.click('safe'))
await desk.waitForTimeout(400)
const kstate = () => desk.evaluate(() => {
  const s = window.__mystTest.state()
  const card = document.querySelector('.myst-panel')
  const controls = card ? Array.from(card.querySelectorAll('button')) : []
  return { panel: s.panelOpen, dial: [...(s.safeDial || [])], at: controls.indexOf(document.activeElement) }
})
let k = await kstate()
r.check('keyboard: the safe panel opens for a keyboard-only player', k.panel === 'safe', `panelOpen=${k.panel}`)
await desk.keyboard.press('ArrowRight')
await desk.waitForTimeout(150)
k = await kstate()
r.check('keyboard: ArrowRight walks the dials', k.at === 0, `activeElement is control #${k.at} of ${k.dial.length}`)
await desk.keyboard.press(' ')
await desk.waitForTimeout(200)
k = await kstate()
r.check('keyboard: SPACE presses the focused dial and the card stays open', k.panel === 'safe' && k.dial[0] === '1', `dial=${k.dial.join('')} panelOpen=${k.panel}`)
await desk.keyboard.press('ArrowRight')
await desk.waitForTimeout(150)
await desk.keyboard.press('Enter')
await desk.waitForTimeout(200)
k = await kstate()
r.check('keyboard: Enter presses the next dial', k.panel === 'safe' && k.dial[1] === '1', `dial=${k.dial.join('')}`)
await desk.keyboard.press('Escape')
await desk.waitForTimeout(200)
k = await kstate()
r.check('keyboard: Escape closes even with a control focused', k.panel === null, `panelOpen=${k.panel}`)

await desk.close()

r.exit(browser)