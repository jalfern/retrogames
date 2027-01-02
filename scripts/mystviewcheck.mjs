// mystviewcheck — MYST is navigation by sight, so the views ARE the game:
// frame every node's camera and prove it sits outside all solids, that no
// single surface fills >=80% of the frame (the "whole screen is a flat grey
// rock" bug, #407), and that the caption's landmark is in view. Drives the
// DEV-only __mystTest.views() probe in system Chrome.

import { launch, openGame, Report } from './lib/harness.mjs'
import { NODES } from '../src/games/Myst/nodes.js'

const URL = process.env.MYST_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/myst`
const browser = await launch({ headless: true })
const r = new Report('mystviewcheck')
const page = await openGame(browser, { url: URL, hook: '__mystTest', start: false, viewport: { width: 960, height: 540 } })

const v = await page.evaluate(() => window.__mystTest.views())
r.check('every node framed', v && Object.keys(v).length === 29, `${Object.keys(v || {}).length}/29`)
let worst = 0
for (const [id, s] of Object.entries(v || {})) {
  r.check(`${id}: camera outside all solids`, !s.buried, s.buriedMesh || '')
  r.check(`${id}: no surface fills the frame`, s.maxFrac < 0.8, `dominant ${s.dominant || '-'} at ${Math.round(s.maxFrac * 100)}%`)
  r.check(`${id}: caption landmark in view`, s.landmarkSeen, `expect [${s.expect}]`)
  worst = Math.max(worst, s.maxFrac)
}
// #8203 — the interior light law: the island's interiors are navigated by
// sight, and a black room hides the puzzles it asks you to solve. The views()
// probe reports each room's dimmest hot-spot irradiance (Σ I/d² over the
// room's PointLights); every room must carry two sources and read at a glance.
const ROOMS = ['library', 'cave', 'cabin', 'towerBase', 'towerTop']
for (const id of ROOMS) {
  const s = (v || {})[id]
  const lit = s && s.lit
  r.check(`${id}: every hot spot reads (interior light law)`, !!lit && lit.min >= 0.25 && lit.n >= 2, `min ${lit ? lit.min : '-'} over ${lit ? lit.n : 0} lights`)
}
// #9181 — the shell law: interiors are navigated by sight, and the hub was the
// island's blackest frame — the library's shell rendered at median 7/255
// against the cave's 37. #8203 lit the hot spots, but its wash decayed to
// nothing at the radius-7 wall, so the room read as a void around its own
// puzzles. The lum() probe renders each room's arrival frame through the
// player camera and reads the frame's luminance off the canvas; every
// interior's shell must stay out of the toe — candlelit, not black.
const lum = await page.evaluate((ids) => window.__mystTest.lum(ids), ROOMS)
for (const id of ROOMS) {
  const l = (lum || {})[id]
  r.check(`${id}: the shell reads (interior shell law)`, !!l && l.p50 >= 12, `p50 ${l ? l.p50 : '-'} — gate 12`)
}
// #11573 scout round 34 — the tiling law: interiors are navigated by sight,
// and the drums wore one full UV of freq-2 stone noise stretched over ~17 m
// of drum wall — it smeared into cloud-like blobs and the room read as open
// sky at a glance (the #8774 law, which the cabin's planks already learned).
// Every architecture stone surface wears a clone tiled at masonry scale; a
// repeat of 1 is the bug's signature, and the census names the count.
const tiles = await page.evaluate(() => window.__mystTest.stoneTiles())
r.check('stone: architecture wears tiled grain', !!tiles && tiles.n >= 9 && tiles.min >= 2, `${tiles ? tiles.n : '-'} tiled surfaces, min repeat ${tiles ? tiles.min : '-'}`)
// #10987 scout round 30 — the island's warm-light law: the look page gives
// every frame one warm light, and the island's outdoor views each wear one
// (the pier lantern, the stair foot's, the ship's). The cut at cliffPath
// arrived as a black corridor under a caption that promises a path — the
// census below is the gate that keeps a promised view lightless from
// shipping again. The beach is the law's one exception by design: its frame
// carries the sea's bounce and its promise is the boat, not a path.
const lan = await page.evaluate(() => window.__mystTest.isleLanterns())
for (const id of ['dock', 'cliffPath', 'landing', 'stairTop']) {
  r.check(`${id}: the island's warm light stands`, (lan || {})[id] >= 1, `${(lan || {})[id] ?? '-'} lanterns`)
}
// #11021 — the beach's caption law: the caption promises "a rotted boat"
// and the cliff path's edge label "the wrecked boat on the beach", and the
// beach's expect law holds the boat landmark in frame — so the world must
// answer with a hull's named parts: keel line, stem, sternpost, frames
// standing through the rot, fittings for the decay to grip. The census
// below is the gate that keeps a promised wreck from shipping as a lump
// again (the #10777 prose-vs-world law, on the shore).
const wr = await page.evaluate(() => window.__mystTest.wreckParts())
const WRECK_NEED = { keel: 1, stem: 4, sternpost: 1, transom: 1, rib: 4, gunwale: 3, thole: 4, mast: 2, spar: 1, knee: 1 }
for (const [k, n] of Object.entries(WRECK_NEED)) {
  r.check(`beach: the wreck carries its ${k} (#11021)`, (wr || {})[k] >= n, `${(wr || {})[k] ?? 0} of ${n}`)
}
// #11025 — the frozen-wreck law: the shore breathes (sea swell, the bay's
// wheeling gulls) and a still wreck reads as frozen scenery beside it. The
// hull stays still and dry by the wash law's beach exception, so the breath
// rides the dressing: rot-griped fittings, loose boards and the stem's perch
// gull on the wind's phase law (#8681). Count the tagged parts that creak.
const br = await page.evaluate(() => window.__mystTest.wreckBreath())
r.check('beach: the wreck\u2019s dressing answers the wind (#11025)', br >= 8, `${br} creaking parts`)
// #8478 — the cave's clue law: the dome's four true stars ARE the star code's
// only in-world clue, so all four must land inside the arrival frame (they used
// to ride at 61-65 deg elevation, above every pose the node could produce), and
// the star panel must read as a device in the room, not a slab at the lens.
const cv = (v || {}).cave
r.check('cave: all four true stars land in the arrival frame', !!cv && cv.starsInFrame === 4, `${cv ? cv.starsInFrame : '-'}/4`)
r.check('cave: the panel reads as a device, not a slab', !!cv && cv.maxFrac < 0.35, `${cv ? cv.maxFrac : '-'} — gate is 0.35`)
// #8649 — the cabin's readability law. Its first pose (0.3, 1.7, 1.6 / yaw -60)
// sat 0.9 units off the +z wall: the frame was one stretched plank surface, the
// shelf read edge-on at the border, and the room's only interaction — the safe —
// was behind the lens. Every existing gate passed that view (the grid skips env
// surfaces, so a wall smear scores 0% dominant; the landmark ray still found the
// shelf's edge). Two gates see what it cannot: the safe's projected box must land
// in the arrival frame with a 0.15 margin, and the lens must not be pressed
// against the shell (envFrac cannot separate a smeared frame from a roomy one —
// both are ~0.97 shell cells — but the SHELL'S DISTANCE does: 0.9 vs 3.0).
const cb = (v || {}).cabin
const cbSafe = cb && cb.spotNdc && cb.spotNdc.safe
r.check('cabin: the safe reads in the arrival frame', !!cbSafe && !cbSafe.behind &&
  cbSafe.x0 > -0.85 && cbSafe.x1 < 0.85 && cbSafe.y0 > -0.85 && cbSafe.y1 < 0.85,
  cbSafe && !cbSafe.behind ? `x ${cbSafe.x0.toFixed(2)}..${cbSafe.x1.toFixed(2)} y ${cbSafe.y0.toFixed(2)}..${cbSafe.y1.toFixed(2)}` : 'safe behind the lens')
r.check('cabin: the lens is not pressed against the shell', !!cb && cb.nearEnv >= 1.4, `nearEnv ${cb ? cb.nearEnv : '-'} — gate is 1.4`)
// #9016 — the summit's moon law. The caption hangs the view on "the moon huge
// overhead", but the old seat (30, 17, 26) projected inside the arrival frame
// while the right rock shoulder hid it at every heading the node can produce —
// a projected box cannot tell a seated moon from an occluded one, so the gate
// reads the fan-verified `hit` next to the center. The disk is huge on purpose:
// its top limb may clip the frame edge (that IS "huge"), but the center must
// land well inside it.
const st = (v || {}).selTop
const stMoon = st && st.spotNdc && st.spotNdc.lookMoon
r.check('selTop: the moon is not behind the rock', !!stMoon && stMoon.hit, stMoon ? (stMoon.hit ? 'the fan returns on the disk' : 'occluded — no fan ray returns on the disk') : 'no lookMoon spot in the view')
r.check('selTop: the moon lands in the arrival frame', !!stMoon && !stMoon.behind &&
  stMoon.cx > -0.85 && stMoon.cx < 0.85 && stMoon.cy > -0.85 && stMoon.cy < 0.95,
  stMoon && !stMoon.behind ? `center ${stMoon.cx.toFixed(2)}, ${stMoon.cy.toFixed(2)}` : 'moon behind the lens')
// #9028 — the cage grate law. The caption promises "the deck grates over the
// drop", but the grate is a 1.5-radius disk directly underfoot: at the flat euler
// arrival it projected entirely below the frame, and as a CircleGeometry the grid
// classified it as env (sky/water disks), hiding it from the grid altogether. A
// bbox/NDC box test can never pass — the grate straddles the camera plane — so
// the honest in-frame reading is the share of frame cells it answers for: with
// pitch -0.55 rad the grate dominates the arrival frame (~13% of cells measured).
const mc = (v || {}).mechCar
const mcLm = mc && mc.landmarkFrac && mc.landmarkFrac.mechCageGrate
r.check('mechCar: the deck grate reads in the arrival frame', !!mcLm && mcLm >= 0.08, mcLm ? `grate answers for ${Math.round(mcLm * 100)}% of frame cells — gate is 8%` : 'no mechCageGrate cell share in the view')
r.check('mechCar: the grate is the dominant surface', !!mc && mc.dominant === 'mechCageGrate', `dominant ${mc && mc.dominant || '-'}`)
// …and the pitch that brings the grate in must not lose the cage controls:
// the raise/descend levers sit ~7.6 units ahead at the top of the frame.
const mcRaise = mc && mc.spotNdc && mc.spotNdc.cageRaise
r.check('mechCar: the cage controls stay framed', !!mcRaise && !mcRaise.behind &&
  mcRaise.cx > -0.9 && mcRaise.cx < 0.9 && mcRaise.cy < 0.95,
  mcRaise && !mcRaise.behind ? `raise center ${mcRaise.cx.toFixed(2)}, ${mcRaise.cy.toFixed(2)}` : 'raise lever behind the lens or out of frame')
// #9823 — the silo's exhaust depth law. The ring floor's hole is "where the
// exhaust goes", but with nothing under it the arrival ray left through the hole
// into the void and the frame wore the sky dome's plum under-horizon band as a
// flat purple pool — off every palette the look page declares. The hole must now
// meet the shaft sink: depth reads as depth.
await page.evaluate(() => window.__mystTest.goto('rocketSilo'))
const hole = await page.evaluate(() => window.__mystTest.ray(0, -0.7))
r.check('rocketSilo: the exhaust hole has a floor', hole.hits.some((h) => /shaftSink/.test(h.ud)),
  hole.hits.length ? `first hit ${hole.hits[0].geo} at ${hole.hits[0].d}` : 'the ray leaves through the hole into the void')
// #9859 — the mouse-reach law. Point-and-click is the 1993 contract, and the
// island's bare travel/look spots (the dock's beach path, the open sea, the
// landing stairs) wore no pickable geometry: the keyboard/pad cone reached
// them, the mouse could not. scene.js now gives every bare spot an invisible
// pick plane, and pickSweep walks all 112 poses — a coarse NDC grid plus an
// anchor ray per cone spot — to prove it. The gates are the fix's own class:
// a spot with no builder-dressed mesh and no `need` gate must answer the
// mouse, on screen in its pose and in some pose. Dressed spots wore geometry
// and answered before the fix; conditional spots are gated by design; both sit
// outside this contract (dressed-priority in pick() keeps planes from stealing
// a dressed spot's ray).
const sweep = await page.evaluate(() => window.__mystTest.pickSweep())
{
  const dressed = new Set()
  for (const p of sweep || []) for (const s of p.spots || []) if (s.dressed) dressed.add(`${p.id}:${s.id}`)
  const bare = []
  for (const [id, n] of Object.entries(NODES)) for (const s of n.spots)
    if (!s.gone && !s.need && !dressed.has(`${id}:${s.id}`)) bare.push(`${id}:${s.id}`)
  const bareSet = new Set(bare)
  const ever = new Set()
  const missed = []
  let onScreen = 0
  for (const p of sweep || []) {
    for (const s of p.spots || []) {
      const key = `${p.id}:${s.id}`
      if (!bareSet.has(key)) continue
      if (s.reached) ever.add(key)
      if (s.onScreen) { onScreen++; if (!s.reached) missed.push(key) }
    }
  }
  r.check('mouse: every on-screen bare spot is clickable', missed.length === 0,
    missed.length ? `${missed.length}/${onScreen} unreachable — e.g. ${missed.slice(0, 5).join(', ')}` : `${onScreen} on-screen bare-spot poses all answer the mouse`)
  const dark = bare.filter((k) => !ever.has(k))
  r.check('mouse: every bare travel/look spot is reachable', dark.length === 0,
    dark.length ? `${dark.length}/${bare.length} never clickable — e.g. ${dark.slice(0, 5).join(', ')}` : `${bare.length}/${bare.length} bare spots answer the mouse in some pose`)
}
// #round-24 scout — chanChannels wore its boardRaft spot on a THREE.Group:
// the ray never hits a Group (intersectObjects is non-recursive), and
// thumbRescue threw reading the Group's boundingSphere, so EVERY pointer
// event on the node died and the float was unclickable on every device —
// the solver's route ran, the mouse's could not. The bare-spot gate above
// never saw it: boardRaft is dressed and `need`-gated, outside that
// contract. The class gets two gates of its own: no spot tag may wear a
// geometry-less mesh anywhere in the world (the geoSpots audit), and the
// raft's own planks must answer the sweep's strict rays in some pose.
const geoless = await page.evaluate(() => window.__mystTest.geoSpots())
r.check('mouse: no spot is tagged on a geometry-less mesh', geoless.length === 0,
  geoless.length ? `${geoless.length} tag(s) — e.g. ${geoless.slice(0, 3).map((g) => `${g.node}:${g.id} (${g.type})`).join(', ')}` : 'every tagged spot wears geometry the ray and the rescue can read')
{
  let raft = null
  for (const p of sweep || []) for (const s of p.spots || []) if (p.id === 'chanChannels' && s.id === 'boardRaft' && s.reached) { raft = { turn: p.turn, s }; break }
  r.check('mouse: the chanChannels float answers the ray', !!raft,
    raft ? `boardRaft reached at turn ${raft.turn} via the ${raft.s.anchorHit ? 'anchor' : 'corner'} ray` : 'no pose of chanChannels ever hit the float — a Group tag is ray-invisible')
}
// #10292 — one law, one gate: the bearing law leaves its node-specific homes.
// The hub law (#10211) owned library's poses; round 21 (#10231) owned
// stairTop + cliffPath; both policed the same violation per node — the cone
// listing a pose the dressed art does not draw. The audit sweep (#10239) then
// measured the same violation on every node in two classes: 10 dressed spots
// sat >10° off their mesh bearing (four near-exact sign flips from #7943's
// mirrored round, six off-cardinal guesses), and the ±55° cone outran the
// frame's ~52.3° half-FOV. The fix: every yaw now IS its re-measured bearing
// (the audit's two "large mesh, fine by design" partials — cave rocketDoor
// and selTop lookMoon — were re-aimed deliberately to their centres rather
// than exempted), and the cone IS the frustum (CONE_DEG = 52.3 in nodes.js),
// so the class cannot come back from either side. This gate owns the law for
// ALL 28 nodes in one leg — it subsumes both old gates because every instance
// they policed was a bearing violation, and it also reads art regressions: a
// mesh that moves off its spot now shows up as drift, wherever it sits.
//   the bearing law (#10214): every dressed spot's authored yaw equals its
//     mesh's world azimuth atan2(dx, dz) from the node camera. The gate
//     re-derives the bearing from pickSweep's world+cam exports — the probe
//     stays data. Tolerance 10° is the audit's own class boundary: the
//     steles' rounded world exports read ±0.6° apart between runs (worst
//     legit drift 8.2°), and the drift class starts above 10.
// Mutation proof (#10292): re-mirror marker4's yaw (36 → −36) → red.
{
  const norm = (a) => ((a + 540) % 360) - 180
  const TOL = 10
  const drift = []
  let worst = 0
  let measured = 0
  for (const [id, n] of Object.entries(NODES)) {
    const poses = (sweep || []).filter((p) => p.id === id)
    const cam0 = (poses.find((p) => p.turn === 0) || poses[0] || {}).cam
    if (!cam0) continue
    for (const s of n.spots) {
      // the world rides whichever pose lists the spot; the camera position is
      // pose-independent, so any pose's world reads against t0's cam
      let w = null
      for (const p of poses) {
        const sp = (p.spots || []).find((x) => x.id === s.id)
        if (sp && sp.world) { w = sp.world; break }
      }
      if (!w) continue // bare spot — its pick plane wears the yaw by construction
      measured++
      const az = (Math.atan2(w[0] - cam0[0], w[2] - cam0[2]) * 180) / Math.PI
      const d = Math.abs(norm(s.yaw - az))
      worst = Math.max(worst, d)
      if (d > TOL) drift.push(`${id}/${s.id}: yaw ${s.yaw} vs bearing ${az.toFixed(1)} (${d.toFixed(1)}°)`)
    }
  }
  r.check('views: the bearing law holds on every node (yaw = mesh azimuth)', drift.length === 0,
    drift.length ? `${drift.length}/${measured} spots drift — e.g. ${drift.slice(0, 3).join('; ')}` : `${measured}/${measured} dressed spots within ${TOL}° (worst ${worst.toFixed(1)}°)`)
}
// #10243 — the motion census, as a gate. The round-20 scout (#10211) froze a
// hash census: 24 of 28 views breathe; cabin, selGate, selTop and
// stoneObservatory stood still — views wearing no living mechanism, against
// the look page's promise ("one living mechanism breathing in it"). The candle
// now breathes over the safe, the terrace wears the wind, the summit's slot
// gear turns, and the ridge wheels the anchoring's gull ring. This leg owns
// the law for ALL 28: every view's arrival frame must differ between the
// scout's two instants — a frozen view is a view that stopped breathing.
{
  const motion = await page.evaluate((ids) => window.__mystTest.motion(ids), Object.keys(NODES))
  const frozen = Object.entries(motion || {}).filter(([, m]) => !m.moved).map(([id]) => id)
  r.check('views: every view breathes (motion census)', frozen.length === 0,
    frozen.length ? `frozen at t+1.3s vs t+3.6s — e.g. ${frozen.slice(0, 5).join(', ')}` : 'all 29 views move between the census instants')
}
// #10390 round 23 — the phone HUD read law, on its own 390×844 page. The
// late-game carry + age-chip row is a run of adjacent <span>s with no
// whitespace between them, so there is no soft-wrap opportunity: the right
// flex item's min-content is the WHOLE run and it overflowed the viewport by
// ~313 px — clipped mid-word at the right edge — while the squeezed RED/BLUE
// dots fell to a three-line vertical stack. A phone player could not read
// their own hand or their linked Ages. Park the solver at its worst-case
// carry (nearRocket: gears, matchbook, chart, every link) and read the row's
// boxes: nothing may pass the viewport's right edge, and the page dots stay
// on one line.
{
  const ppage = await openGame(browser, { url: URL, hook: '__mystTest', start: false, viewport: { width: 390, height: 844 } })
  await ppage.keyboard.press('Enter')
  await ppage.waitForTimeout(500)
  await ppage.evaluate(() => window.__mystTest.nearRocket())
  await ppage.waitForTimeout(400)
  const hud = await ppage.evaluate(() => {
    const q = (sel) => {
      const e = document.querySelector(sel)
      if (!e) return null
      const b = e.getBoundingClientRect()
      return { x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height) }
    }
    // #10570 — the dots law measures the TEXT line, not the container box.
    // The container is a flex item, and align-items:stretch grows it to the
    // HUD row's height — ever since round 23 (#10390) made the carry/age
    // chips a wrapping flex row (four lines = 66px), the box reads 66px
    // while the dots' text is still one line. A Range over the contents
    // returns the union of the line boxes: one line reads the line box
    // (what the law always meant), and the squeezed stack round 23 was
    // about reads double or more — the teeth stay on the original failure.
    const dots = document.querySelector('[data-huddots]')
    let dotsLine = null
    if (dots) {
      const range = document.createRange()
      range.selectNodeContents(dots)
      dotsLine = { h: Math.round(range.getBoundingClientRect().height) }
    }
    return { dots: dotsLine, carry: q('[data-hudcarry]') }
  })
  r.check('phone: the page dots stay on one line', !!hud.dots && hud.dots.h <= 20, hud.dots ? `${hud.dots.h}px of text line` : 'row missing')
  r.check('phone: the carry row stays inside the viewport', !!hud.carry && hud.carry.x + hud.carry.w <= 390,
    hud.carry ? `right edge at ${hud.carry.x + hud.carry.w} of 390` : 'row missing')
  await ppage.close()
}
// #11193 round-32 scout — the cabin shelf's link stones answer the save the
// way the shore's steles answer the seed: a stone whose Age stands found wears
// its etched sigil lit (updateLinkStones, the #7937 stele law read as emissive
// on stone), and the shelf's own voice counts the same set. Fresh save: the
// stones rest and nothing glows. The safe gate (cabin's own keys, no solver
// and no ending): its stone lights and the voice names the same Age.
{
  await page.evaluate(() => window.__mystTest.fresh())
  await page.waitForTimeout(500)
  const fresh = await page.evaluate(() => window.__mystTest.linkStones())
  r.check('cabin: the shelf stones rest on a fresh save', fresh.found === 0 && fresh.lit.length === 0,
    `found ${fresh.found}, lit ${fresh.lit.join(',') || 'none'}`)
  const foundNow = await page.evaluate(() => {
    const t = window.__mystTest
    t.goto('cabin')
    t.click('safe')
    const code = t.codes().safe.split('')
    code.forEach((v, i) => t.action({ t: 'dial', pad: 'safe', i, v: Number(v) }))
    t.click('cabinShelf')
    return t.linkStones().found
  })
  await page.waitForTimeout(350) // the frame's stamp-gated sync lights the stone
  const lit = await page.evaluate(() => window.__mystTest.linkStones())
  const one = { found: foundNow, lit: lit.lit, message: lit.message }
  r.check('cabin: the safe gate lights the stoneship stone', one.found === 1 && one.lit.join() === 'stoneship',
    `found ${one.found}, lit ${one.lit.join(',') || 'none'}`)
  r.check('cabin: the shelf voice names the same Age', /1 of four glow faintly — STONESHIP\./.test(one.message || ''),
    (one.message || '').slice(0, 90))
}
// #13549 scout r45 — the star panel's clue law: the dome IS the clue, so with
// the panel open the card must never sit on the four true stars, and the scrim
// must stay legible enough to read them through. The card used to park centred
// on the dome on both form factors: the clue the panel's own text points at
// ("the dome over the panel holds this save's four true stars") hid behind the
// card the player needs it from. starClue() projects the dome's stars to page
// px and reports the card rect + the scrim's live alpha. This leg starts the
// game for real (the panel only renders in play) and runs LAST so nothing
// after it observes a started world.
await page.keyboard.press('Enter'); await page.waitForTimeout(300)
await page.keyboard.press('Space'); await page.waitForTimeout(300)
await page.keyboard.press('Space'); await page.waitForTimeout(700)
await page.evaluate(() => window.__mystTest.goto('cave'))
await page.waitForTimeout(400)
await page.evaluate(() => window.__mystTest.click('starPanel'))
await page.waitForTimeout(400)
const sc = await page.evaluate(() => window.__mystTest.starClue())
const onCard = (sc.stars || []).filter((s) => sc.card && s.x >= sc.card.x && s.x <= sc.card.x + sc.card.w && s.y >= sc.card.y && s.y <= sc.card.y + sc.card.h)
r.check('star panel: the card never covers the dome’s true stars (#13549)', !!sc.card && (sc.stars || []).length === 4 && onCard.length === 0, `card y ${sc.card ? `${sc.card.y}..${sc.card.y + sc.card.h}` : '-'} vs stars ${(sc.stars || []).map((s) => s.y).join(',')}`)
r.check('star panel: the scrim stays legible through the open panel (#13549)', !!sc.card && sc.dim != null && sc.dim <= 0.5, `dim ${sc.dim}`)
r.info('worst single-surface share', `${Math.round(worst * 100)}% — gate is 80%`)
r.exit(browser)
