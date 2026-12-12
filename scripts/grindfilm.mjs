// grindfilm — THE FILM READS THE FIELD, PROVEN ON THE PAGE (#3941 slice 205).
//
// Slice 204's honest gap: the ripple films were SOLITARY — each ring's curve
// read only its OWN crest, so two rings crossing threw two independent bumps
// and the water never braided. Slice 205 composes the swell field: every live
// ring's vertices displace by the WHOLE field at their world position (own
// crest + every other ring's crest), so overlapping rings share one surface.
// grindcheck pins the law in Node (the crossing runtime proof + the lone-ring
// ≡ slice 204 degenerate case); this leg proves the FIELD on the page: a SLOW
// drive through the halfpipe's basin throws rings close enough together (the
// 0.35 s cooldown at ~2.4 m/s spaces them ~0.85 m — inside the crossing
// bands' 1.0 m reach) that each ring's vertices read the OTHER's crest.
//
// The drive is grindswell's own geography, one gear down: teleport onto the
// pipe's floor and roll at 2.4 m/s — the gate's own floor is 2, so the board
// still throws, the splashes just land closer together. Then:
//  1) THE BRAID — an in-page poll catches the first read with rings >= 2 and
//     cross > 0.005 m (the film's cross term: the max over live rings of the
//     OTHER rings' crests at their vertices — 5 mm is a tenth of the law's
//     0.05 m peak and far above float noise; slice 204's solitary rings would
//     read exactly 0). If friction drags the board under the gate before the
//     second splash, one re-teleport at +0.5 s back onto the basin's floor at
//     the same slow speed finishes the throw (the cooldown is long released).
//  2) THE REST — grindswell's own exit: a FAST pass (speed 10) back through
//     the basin throws one last ring and carries the board OUT of the water
//     (the ellipse ends at z = +2); once the board is out, the gate is dry
//     and the last ring dies (RIPPLE_LIFE_S = 0.7 s): rings 0, cross 0 — no
//     phantom film left on a still pond. (A slow "park under the gate" was
//     the first design and it FAILED on the page: the board re-accelerated
//     past the gate's floor of 2 inside the basin and kept throwing — the
//     exit is the geography's own answer, not a tuned speed.)
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindfilm.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindfilm')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const probe = () => page.evaluate(() => window.__grindTest.filmProbe())

// ── the run starts, the board rolls SLOW through the pipe's basin
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// The same basin as grindswell, one gear down: 2.4 m/s over the gate's own
// floor of 2 — the splash still throws (grounded, fast ENOUGH, standing water
// under it), and the 0.35 s cooldown spaces the rings ~0.85 m: inside the
// crossing bands' reach (two half-bands of RIPPLE_BAND = 0.5 m each).
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 }))

// ── 1) THE BRAID — catch two living rings whose films read each other.
// One evaluate owns the wait (grindswell's lesson): the rings live 0.7 s and
// CDP round-trips would lose them. The poll takes the FIRST read with a live
// crossing and resolves with it; the +0.5 s nudge is the leg's safety, not
// the law's — the natural second splash lands there on its own when the
// board keeps its speed.
const braid = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let rethrown = false
    const iv = setInterval(() => {
        const p = window.__grindTest.filmProbe()
        if (p.rings >= 2 && p.cross > 0.005) { clearInterval(iv); res({ ...p, ms: Math.round(performance.now() - t0) }) }
        else if (!rethrown && performance.now() - t0 > 500) {
            rethrown = true
            window.__grindTest.teleport({ x: -35, z: -12.5, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 })
        }
        else if (performance.now() - t0 > 6000) { clearInterval(iv); res({ ...p, ms: Math.round(performance.now() - t0), timeout: true }) }
    }, 25)
}))
r.info('the braid, caught in-page', braid.timeout ? `TIMEOUT — no crossing within 6 s (rings=${braid.rings} cross=${braid.cross})`
    : `caught at +${braid.ms} ms (rings=${braid.rings} cross=${braid.cross} m)`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/film-braid.png` })
r.check('the slow crossing throws TWO living rings — the board\'s own splashes (grounded, over the gate\'s floor of 2, standing water), the 0.35 s cooldown spacing them ~0.85 m apart; no injected event',
    !braid.timeout && braid.rings >= 2, braid.timeout ? 'timeout' : `rings ${braid.rings}`)
r.check('THE FILM READS THE FIELD — each ring\'s vertices displace by the WHOLE swell at their world position: the cross term (the max over live rings of the OTHER rings\' crests at their vertices) is live — > 0.005 m, a tenth of the law\'s 0.05 m peak; slice 204\'s solitary rings would read exactly 0 here',
    !braid.timeout && braid.cross > 0.005, `cross ${braid.cross} m`)

// ── 2) THE REST — grindswell's own exit: a FAST pass (speed 10) through the
// basin throws one last ring (the cooldown is long released) and carries the
// board OUT of the water — the ellipse ends at z = +2, and grindswell's rest
// act proved the same pass empties the basin in ~1.6 s. Once the board is
// out, the gate is dry and the last ring dies (RIPPLE_LIFE_S = 0.7 s): rings
// 0, cross 0 — no phantom film left on a still pond. The first design here
// was a slow "park under the gate" (speed 1.5) and the page REFUSED it: the
// board was throwing again within 250 ms and never stopped (the basin's own
// grade answers — the exit is the geography's, not a tuned speed).
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
await page.waitForTimeout(3000)
const rest = await probe()
r.info('the probe after the board exited the basin', `rings=${rest.rings} cross=${rest.cross}`)
r.check('the still pond carries no phantom film — once the board is out of the water and the last ring has died, the field is empty and the cross term reads 0',
    rest.rings === 0 && rest.cross === 0, `rings=${rest.rings} cross=${rest.cross}`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/film-rest.png` })

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)