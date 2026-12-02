// grindyawdrive — #3941 slice 65, the paint turn PROVEN IN THE PAGE.
// grindcheck WORDS65 laws pin deckWordsAt's math; what Node cannot see is the
// cabinet's quaternion path — tilt·yaw onto the baked plate — actually posing
// each word at its ride heading. This drive reads the posed plates through
// __grindTest.deckPaint and checks three things the laws can't:
//   1) the yaw IN THE PAGE equals the table (both leases: seed 7 TIP,
//      seed 0 DRAIN) — the multiply lands where the table aimed it;
//   2) fresh leases repaint crisp (op ≈ 1 at arm time, every word visible);
//   3) the teach-until-ridden wipe still fires THROUGH the turn: riding the
//      face banks S, and a board dropped on the pipe floor banks T — the
//      rotated FLOOR word still sits on the spot the physics pays, and it
//      reads the U-turn heading (slice 66: the deep commit is ridden EAST)
//      fades exactly then. Zero page errors throughout; one PNG of the
//      east-turned FLOOR from the pipe for the human eye.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { deckWordsAt, parkHeight } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const TOL = 0.15 // rad: tilt shrinks the horizontal bearing a touch on the face; the floor is flat

const r = new Report('grindyawdrive')
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
let pageErrors = 0
page.on('pageerror', () => { pageErrors++ })

const paint = () => page.evaluate(() => window.__grindTest.deckPaint())
const state = () => page.evaluate(() => window.__grindTest.state())

// seed 7 → lease 1 (THE TIP): TIP LAND FLOOR RAIL DOOR, yaws from the table
const W7 = deckWordsAt(7)
await page.keyboard.press('Space')
// snap-check: startGame eases opacity toward 1 at ~0.12/frame and THE TIP's
// S banks at t29 (~0.5 s), so read the repaint inside the first 250 ms —
// that's the arm-time the slice promises (crisp with the card).
await page.waitForTimeout(250)
let p7 = await paint()
r.check('seed 7 arms crisp: all five words visible at full opacity',
    p7.length === 5 && p7.every((d) => d.vis && d.op > 0.95),
    p7.map((d) => `${d.word}@${d.op}`).join(' '))
r.check('seed 7 (THE TIP) yaw in the page == the table: TIP/LAND read north (small), FLOOR RAIL and DOOR all turned EAST (slice 66: the floor plate rides east on the pipe U-turn)',
    p7.every((d, j) => Math.abs(d.yaw - W7[j].yaw) < TOL)
    && Math.sin(p7[2].yaw) > 0.85 && Math.sin(p7[3].yaw) > 0.85 && Math.sin(p7[4].yaw) > 0.85
    && Math.abs(p7[0].yaw) < 0.25 && Math.abs(p7[1].yaw) < 0.25,
    p7.map((d) => `${d.word}:${d.yaw}`).join(' '))

// ride the face for real (keys), then drop a board on the pipe-floor station:
// S wipes on the commit, T (the west-turned FLOOR) wipes where physics pays.
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(2500)
await page.keyboard.up('ArrowUp')
await page.waitForFunction(() => window.__grindTest.deckPaint()[0].op < 0.5, { timeout: 15000 })
    .then(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the turn)', true))
    .catch(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the turn)', false))
const yF = parkHeight(-35, -3.8)
await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false }),
    { x: -35, z: -3.8, y: yF })
await page.waitForFunction(() => {
    const f = window.__grindTest.deckPaint().find((d) => d.word === 'FLOOR')
    return !!f && f.op < 0.5
}, { timeout: 6000 })
    .then(() => r.check('the east-turned (U-turn) FLOOR sits ON the pipe-floor spot the bank loop pays, and wipes when ridden', true))
    .catch(() => r.check('the east-turned (U-turn) FLOOR sits ON the pipe-floor spot the bank loop pays, and wipes when ridden', false))
const st7 = await state()
r.check('the run is live and scoring after the turns', st7.phase === 'play' && Object.keys(st7.letters).length >= 2,
    `letters=${Object.keys(st7.letters).length}`)
await page.waitForTimeout(1500) // let the chase cam settle behind the pipe rider
await page.screenshot({ path: '/tmp/forge/grindyaw-floor.png' })

// seed 0 → THE DRAIN: DRAIN LIP LAND FLOOR DOOR — the home table turns too
await page.goto(`${BASE}?seed=0`, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(600)
const W0 = deckWordsAt(0)
const p0 = await paint()
r.check('seed 0 (THE DRAIN) poses from its own table: DRAIN/LIP/LAND north, FLOOR east (the U-turn), DOOR east',
    p0.every((d, j) => d.word === W0[j].word && Math.abs(d.yaw - W0[j].yaw) < TOL)
    && Math.sin(p0[3].yaw) > 0.85 && Math.sin(p0[4].yaw) > 0.85,
    p0.map((d) => `${d.word}:${d.yaw}`).join(' '))

r.check('zero page errors across both seeds', pageErrors === 0, `${pageErrors}`)
r.exit(browser)
