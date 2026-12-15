// grindrimdrive — THE LONG LINE's browser leg (#3941): the rim rides the real
// render. grindcheck owns the math — the sim IS the ridden park (painted ==
// ridden: the renderer and the sim share ONE park.js, so the rim that is
// painted is the rim that is ridden, by construction). This leg proves the
// wiring a player sees: the park MOUNTS with the rim in the mesh (buildPark
// walks RAILS at mount — a broken rim geometry throws there), a real-key run
// starts off the drop-in and the rider MOVES under real key events, and zero
// page errors hold across the whole ride.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: npm run grindrimdrive   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindrimdrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const state = () => page.evaluate(() => window.__grindTest.state())

// L1 — the park mounts with the rim: zero page errors through attract (the
// mesh builds at mount; buildPark walks RAILS — index 9 included — and a rail
// the art layer cannot draw throws here, not at ride time).
await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', null, { timeout: 15000 })
r.check('the park mounts with the rim in the mesh — attract boots, zero page errors',
    errors.length === 0, `${errors.length} page errors at mount`)

// L2 — a real run starts off the drop-in and the rider moves under real keys:
// Space starts, ArrowUp pushes down the speed-maker, ArrowRight carves east
// across the plaza. The wire (x/z/tick) is the sim's own — read = commit.
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 10000 })
const before = await state()
await page.keyboard.down('ArrowUp')
for (let i = 0; i < 24; i++) await page.waitForTimeout(50)
await page.keyboard.down('ArrowRight')
for (let i = 0; i < 24; i++) await page.waitForTimeout(50)
await page.keyboard.up('ArrowRight')
await page.keyboard.up('ArrowUp')
const after = await state()
const moved = before && after ? Math.hypot(after.x - before.x, after.z - before.z) : 0
r.check('a real-key run starts and the rider moves (drop-in → plaza, real key events)',
    !!after && after.screen === 'play' && moved > 1 && after.tick > (before?.tick ?? 0),
    `moved ${moved.toFixed(1)} m, tick ${before?.tick} → ${after?.tick}, screen ${after?.screen}`)

// One PNG for the record.
await page.screenshot({ path: '/tmp/forge/grindrimdrive-run.png' })
console.log('shot  the run → /tmp/forge/grindrimdrive-run.png')

r.check('zero page errors across the whole ride', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
