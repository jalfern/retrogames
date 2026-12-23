// Gameplay proofs for SUPER MARIO BROS (ORIGINAL)'s 1-2 end gap (#10428).
//
// Two rules, two proofs, both read straight off the DEV hook:
//
//   1. The red Koopa patrols the island between the lifts and TURNS at its
//      ledges — it never walks into the pit, never falls (y constant), and
//      both directions are observed. Greens keep their cart behaviour
//      (walk off ledges); this proof only pins the red one.
//   2. The two lifts run the cart's counter-phase cadence (left starts top
//      descending, right starts bottom ascending, equal 120px spans) and a
//      rider is CARRIED: Mario planted on the left lift stays glued to its
//      lip through the full descent AND the wrap jump at the bottom — if the
//      carry were missing he would be left in mid-air over the pit and die.
//
// Usage:
//   npm run smccheck
//   node scripts/smccheck.mjs [--url <url>]
//
// Prereqs: `npm install`, a running `npm run dev` (DEV_PORT honoured).

import { opt, requireDevServer, launch, openGame, Report } from './lib/harness.mjs'

const args = process.argv.slice(2)
const url = opt(args, '--url', process.env.SMC_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/mario-classic`)

await requireDevServer(url)
const browser = await launch()
const r = new Report('smccheck')

const page = await openGame(browser, { url, hook: '__smcTest', start: true, wait: 300 })
const probe = () => page.evaluate(() => window.__smcTest.probe())
const sleep = (ms) => page.waitForTimeout(ms)

// ---- 1. the red Koopa guards the island ----------------------------------
// Mario is parked on the ground left of the pit (col 151); the camera puts
// the island (cols 156-159, x 2496-2560) inside the enemy update window,
// far enough that nothing can stomp the guardian mid-proof.
await page.evaluate(() => window.__smcTest.warp(1, 2416))
await sleep(250)
const koopa = []
for (let i = 0; i < 45; i++) {
    koopa.push(await page.evaluate(() => window.__smcTest.probe().redKoopa))
    await sleep(100)
}
{
    const ks = koopa.filter(Boolean)
    r.check('[island] the red Koopa exists on the island', ks.length === koopa.length && ks.length > 0,
        `${koopa.length - ks.length} missing samples`)
    const ys = ks.map(k => k.y)
    const xs = ks.map(k => k.x)
    const vxs = ks.map(k => k.vx)
    r.check('[island] it never falls — y constant on the island lip',
        Math.max(...ys) - Math.min(...ys) <= 1, `y spread ${Math.max(...ys) - Math.min(...ys)}`)
    r.check('[island] it turns at the ledges — both directions seen',
        Math.min(...vxs) < 0 && Math.max(...vxs) > 0, `vx range ${Math.min(...vxs)}..${Math.max(...vxs)}`)
    r.check('[island] it stays on the island — x never leaves cols 156-159',
        Math.min(...xs) >= 2490 && Math.max(...xs) <= 2550, `x range ${Math.min(...xs)}..${Math.max(...xs)}`)
    r.check('[island] it is a live walking Koopa, not a shell',
        ks.every(k => k.alive && !k.shell), `alive=${ks[0]?.alive} shell=${ks[0]?.shell}`)
}

// ---- 2. the lifts: cadence + carry ----------------------------------------
// Warp loads the level (lifts reset deterministically: left y=80 dir +1,
// right y=200 dir -1), then re-warps with an explicit y so Mario is planted
// on the left lift's lip the moment it starts moving. The left lift needs
// 160 ticks (~2.7 s) to reach the bottom and wrap; 3.6 s of samples cover
// the descent, the wrap jump and the ride back up.
await page.evaluate(() => {
    const h = window.__smcTest
    h.warp(1, 2456)
    h.warp(1, 2456, h.probe().lifts[0] - h.probe().marioH)
})
const seed = await probe()
r.check('[lifts] counter-phase start — left at top, right at bottom',
    seed.lifts[0] === 80 && seed.lifts[1] === 200, `lifts ${seed.lifts}`)
r.check('[lifts] Mario is planted on the left lift over the pit',
    Math.abs(seed.marioFeet - seed.lifts[0]) <= 2 && seed.marioX >= 2448 && seed.marioX <= 2480,
    `feet=${seed.marioFeet} lift=${seed.lifts[0]} x=${seed.marioX}`)
const lives0 = seed.lives
const ride = []
for (let i = 0; i < 36; i++) {
    ride.push(await probe())
    await sleep(100)
}
{
    const glued = ride.filter(s => Math.abs(s.marioFeet - s.lifts[0]) <= 2).length
    r.check('[lifts] the rider is carried — feet glued to the lip every sample',
        glued === ride.length, `${ride.length - glued}/${ride.length} samples off the lip`)
    r.check('[lifts] alive over the gap the whole ride',
        ride.every(s => s.state === 'play' && s.lives === lives0),
        `states ${[...new Set(ride.map(s => s.state))]} lives ${[...new Set(ride.map(s => s.lives))]}`)
    const ys = ride.map(s => s.lifts[0])
    r.check('[lifts] the left lift descends', Math.max(...ys) > 90, `max y ${Math.max(...ys)}`)
    let wrapped = false
    for (let i = 1; i < ys.length; i++) if (ys[i - 1] - ys[i] > 50) wrapped = true
    r.check('[lifts] the wrap jump happens — and the rider crosses it glued',
        wrapped, `lift y trace ${ys.filter((_, i) => i % 4 === 0).join(',')}`)
    r.check('[lifts] the right lift ascends', ride[ride.length - 1].lifts[1] < 200,
        `right lift ${seed.lifts[1]} -> ${ride[ride.length - 1].lifts[1]}`)
}

await page.screenshot({ path: 'scripts/.shots/smccheck.png' }).catch(() => {})
r.exit(browser)
