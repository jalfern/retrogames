// mystviewcheck — MYST is navigation by sight, so the views ARE the game:
// frame every node's camera and prove it sits outside all solids, that no
// single surface fills >=80% of the frame (the "whole screen is a flat grey
// rock" bug, #407), and that the caption's landmark is in view. Drives the
// DEV-only __mystTest.views() probe in system Chrome.

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.MYST_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/myst`
const browser = await launch({ headless: true })
const r = new Report('mystviewcheck')
const page = await openGame(browser, { url: URL, hook: '__mystTest', start: false, viewport: { width: 960, height: 540 } })

const v = await page.evaluate(() => window.__mystTest.views())
r.check('every node framed', v && Object.keys(v).length === 28, `${Object.keys(v || {}).length}/28`)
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
// #8478 — the cave's clue law: the dome's four true stars ARE the star code's
// only in-world clue, so all four must land inside the arrival frame (they used
// to ride at 61-65 deg elevation, above every pose the node could produce), and
// the star panel must read as a device in the room, not a slab at the lens.
const cv = (v || {}).cave
r.check('cave: all four true stars land in the arrival frame', !!cv && cv.starsInFrame === 4, `${cv ? cv.starsInFrame : '-'}/4`)
r.check('cave: the panel reads as a device, not a slab', !!cv && cv.maxFrac < 0.35, `${cv ? cv.maxFrac : '-'} — gate is 0.35`)
r.info('worst single-surface share', `${Math.round(worst * 100)}% — gate is 80%`)
r.exit(browser)
