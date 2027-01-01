// Gameplay proofs for SUPER MARIO BROS (ORIGINAL).
//
// Six rules, six proofs, all read straight off the DEV hook:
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
//   3. A death restarts the level PRISTINE (#12861, the cart's rule): spent
//      blocks come back, Mario is small again, score/coins carry — and a
//      game over restarts a zeroed, pristine 1-1.
//   4. The rooms ride the house beds (#12890): overworld on 1-1, underground
//      on 1-2, the Starman's bed swaps in on the grab and the room's bed
//      returns on expiry, and death stops the music outright — the jingles
//      ride silence, the restart brings the bed back.
//   5. The stomp chain climbs the cabinet table (#12931): consecutive kills
//      without a landing pay 100→8000 and the 10th of a chain pays a 1UP.
//      The airborne fireball kill chains; a grounded throw pays flat 200.
//   6. A turn at speed skids (#12959, the cart's signature feel): reversing
//      above the walk cap latches a brake — facing flips on the press, vx
//      keeps its old sign and decays until it crosses zero, then the new
//      direction accelerates away. A walk-speed turn stays the instant flip.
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

// ---- 3. a death restarts the level pristine (#12861) -----------------------
// The cart's rule: dying restarts the level with every block as it was left
// the factory and Mario small again — while score and coins carry (they
// reset only on game over, through resetGame). Every step is deterministic,
// no blind timing:
//
//   1-2: bump the mushroom slot (134,9) from below and chase the mushroom
//        as it walks right — the col 130/131 goombas bounce off the col-128
//        pipe and trail at 0.6 px/t while Mario moves at 1.54, so the chase
//        never meets them. Grow big, then warp-drop into the end gap at
//        x=2433 (right edge 2447, one pixel clear of the col-153 lift at
//        2448) — a fall death with nothing else in range.
//   1-1: bump the coin QUESTION (16,9) so a block is spent, fall into the
//        col 69-70 pit (x=1110 — no ground, no lifts, goombas seconds away),
//        then bump (16,9) again: the restart restored it, so the coin pays.
//        A third pit death ends the run — game over, one keypress, and a
//        zeroed pristine 1-1.
const fb = () => page.evaluate(() => window.__feedbackInfo())
const jump = async (holdMs = 280) => {
    await page.keyboard.down('Space'); await sleep(holdMs); await page.keyboard.up('Space')
}
const waitUntil = async (fn, ms = 8000) => {
    const t0 = Date.now()
    for (;;) {
        const p = await probe()
        if (fn(p)) return p
        if (Date.now() - t0 > ms) return null
        await sleep(100)
    }
}

// -- 1-2: mushroom -> big, then a clean fall death ---------------------------
await page.evaluate(() => window.__smcTest.warp(1, 2140))
await sleep(300)
await jump()
await sleep(600)                        // land; the mushroom has emerged, walking right
await page.keyboard.down('ArrowRight')  // chase: it walks 0.8, Mario 1.54
const grown = await waitUntil(p => p.marioH === 28, 5000)
await page.keyboard.up('ArrowRight')
r.check('[death] the mushroom grows Mario big', !!grown, grown ? '' : 'never reached h=28 in 5s')
const before = await fb()
// the fall death: end gap at x=2433, one pixel clear of the col-153 lift
await page.evaluate(() => window.__smcTest.warp(1, 2433, 60))
const respawned = await waitUntil(
    p => p.state === 'play' && p.lives === before.lives - 1 && p.marioH === 16, 9000)
r.check('[death] a death restarts Mario small — the cart takes the power back',
    !!respawned, respawned ? `h=${respawned.marioH}` : 'never respawned small within 9s')
const after = await fb()
r.check('[death] score and coins carry across the death',
    after.score === before.score && after.coins === before.coins,
    `score ${before.score}->${after.score} coins ${before.coins}->${after.coins}`)

// -- 1-1: a spent QUESTION comes back on the restart -------------------------
await page.evaluate(() => window.__smcTest.warp(0, 248))   // head under (16,9)
await sleep(300)
await jump()
await sleep(400)
const spent = await fb()
r.check('[death] the bumped QUESTION pays its coin',
    spent.coins === after.coins + 1 && spent.score === after.score + 200,
    `coins ${after.coins}->${spent.coins} score ${after.score}->${spent.score}`)
// the second death: the col 69-70 pit
await page.evaluate(() => window.__smcTest.warp(0, 1110, 60))
const respawned2 = await waitUntil(p => p.state === 'play' && p.lives === spent.lives - 1, 9000)
const carried = await fb()
r.check('[death] the restart keeps score/coins and spends a life',
    !!respawned2 && carried.score === spent.score && carried.coins === spent.coins,
    `score ${spent.score}->${carried.score} coins ${spent.coins}->${carried.coins} lives ${spent.lives}->${carried.lives}`)
// the restored block pays again — the grid came back
await page.evaluate(() => window.__smcTest.warp(0, 248))
await sleep(300)
await jump()
await sleep(400)
const rebumped = await fb()
r.check('[death] a death restarts the level pristine — the QUESTION pays again',
    rebumped.coins === carried.coins + 1, `coins ${carried.coins}->${rebumped.coins}`)

// -- game over: the restart is a pristine 1-1 with zeroed counters -----------
await page.evaluate(() => window.__smcTest.warp(0, 1110, 60))   // third death
const over = await waitUntil(p => p.state === 'gameover', 9000)
r.check('[death] the third death ends the run', !!over, `state=${over && over.state}`)
await page.keyboard.press('Space')       // any key restarts from game over
await sleep(400)
const freshRun = await probe()
r.check('[death] game over restarts a fresh run — play, lives 3, back on 1-1',
    freshRun.state === 'play' && freshRun.lives === 3 && freshRun.levelId === '1-1',
    `state=${freshRun.state} lives=${freshRun.lives} level=${freshRun.levelId}`)
await page.evaluate(() => window.__smcTest.warp(0, 248))
await sleep(300)
await jump()
await sleep(400)
const zeroed = await fb()
r.check('[death] the fresh 1-1 is pristine — the QUESTION pays and the count starts at 1',
    zeroed.coins === 1 && zeroed.score === 200, `coins=${zeroed.coins} score=${zeroed.score}`)

// ---- 4. the rooms ride the house beds (#12890) -----------------------------
// Every read comes off __smcTest.musicState() (the house _musicState()):
// playing + track, nothing else. dropStar plants the star entity right in
// front of Mario — the real overlap fires the real takeStar — so the swap
// is proven without a blind chase past the level's goombas. The expiry poll
// is safe by construction: for the whole window Mario holds the star, and
// 1-1's early goombas reach him in ~2 s and die on contact, so nothing is
// left to interrupt the 600-tick countdown.
const music = () => page.evaluate(() => window.__smcTest.musicState())

await page.evaluate(() => window.__smcTest.warp(0, 248))   // fresh 1-1
await sleep(200)
let m = await music()
r.check('[music] 1-1 loads the overworld bed', m.playing && m.track === 'overworld',
    `playing=${m.playing} track=${m.track}`)

await page.evaluate(() => window.__smcTest.warp(1, 2416))  // 1-2: the minor bed
await sleep(200)
m = await music()
r.check('[music] 1-2 loads the underground bed', m.playing && m.track === 'underground',
    `playing=${m.playing} track=${m.track}`)

await page.evaluate(() => window.__smcTest.warp(0, 248))   // back to 1-1 for the star
await page.evaluate(() => window.__smcTest.dropStar())
await sleep(300)
m = await music()
r.check('[music] the star window swaps in the star bed', m.playing && m.track === 'star',
    `playing=${m.playing} track=${m.track}`)

// expiry: 600 ticks (~10 s of world time). Poll — the poll absorbs slow
// frames; the timeout is the window plus margin.
{
    const t0 = Date.now()
    do { await sleep(500); m = await music() }
    while (m.track !== 'overworld' && Date.now() - t0 < 16000)
    r.check('[music] expiry hands the room\'s bed back', m.playing && m.track === 'overworld',
        `after ${((Date.now() - t0) / 1000).toFixed(1)} s playing=${m.playing} track=${m.track}`)
}

// death: the bed dies with Mario (the jingle rides silence), and the
// pristine restart brings it back. The dying state lasts 120 ticks, so the
// poll lands inside the stop window every time.
await page.evaluate(() => window.__smcTest.warp(0, 1110, 60))   // the col 69-70 pit
const dying = await waitUntil(p => p.state === 'dying', 5000)
m = await music()
r.check('[music] death stops the bed — the jingle rides silence',
    !!dying && !m.playing, `dying=${!!dying} playing=${m.playing}`)
const reborn = await waitUntil(p => p.state === 'play' && p.levelId === '1-1', 6000)
m = await music()
r.check('[music] the restart brings the bed back — pristine 1-1, overworld',
    !!reborn && m.playing && m.track === 'overworld',
    `state=${reborn && reborn.state} playing=${m.playing} track=${m.track}`)

// ---- 5. the stomp chain climbs the cabinet table (#12931) ------------------
// Consecutive kills without a landing climb STOMP_POINTS (100, 200, 400,
// 500, 800, 1000, 2000, 4000, 8000) and the 10th of a chain pays a 1UP.
// The airborne fireball kill is the chain's proof route: Mario is parked at
// x=768 (col 48 — solid ground, just right of the col-46 pipe so no wall
// stands between him and the col-51 goomba at x=816, which walks left at
// 0.6 px/t). The fireball (vx +4, thrown right — Mario spawns facing right)
// closes the 36 px gap in ~8 ticks. Throw, hop 20 ms later: the fireball
// needs ~66 ms to reach the goomba, so an early hop is always airborne at
// the kill — and the chain counter is only readable in the air, landing
// resets it. A ten-kill chain is mechanically unreachable in one
// jump (two fireballs max in flight, 16-tick cooldown), so the 10th-kill
// leg seeds the counter with setChain(9) — but MID-AIR: the grid snap
// zeroes stompChain on every grounded frame, so a seed planted before the
// hop is wiped by the landing. That leg throws, hops 20 ms later, seeds in
// the air, and the fireball's kill lands 40 ms+ after the seed. A grounded
// throw pays flat 200 and never chains — the third leg pins that too.
// Every leg asserts score/lives as DELTAS: section 4 leaves the run mid-1-1.
{
    // leg 1 — the airborne kill chains: first entry of the table, 100
    await page.evaluate(() => {
        const h = window.__smcTest
        h.warp(0, 768)
        h.setFire()                                   // small Mario's KeyX does nothing
    })
    await sleep(300)                                   // Mario lands, goombas spawn
    const c0 = await probe()
    await page.keyboard.press('KeyX')                 // fireball, vx +4
    await sleep(20)
    await page.keyboard.down('Space')                 // hop early: the fireball needs
    await sleep(160)                                  // ~66 ms to reach the goomba, so
    await page.keyboard.up('Space')                   // an early hop is always airborne
    const hit = await waitUntil(p => p.chain >= 1, 4000)
    r.check('[chain] the airborne fireball kill chains — first entry, 100',
        !!hit && hit.score - c0.score === 100,
        hit ? `delta=${hit.score - c0.score} chain=${hit.chain}` : 'chain never read >=1 in the air within 4s')

    // leg 2 — the 10th kill of a chain: top of the table (8000) + a 1UP.
    // The seed must land MID-AIR: the grid snap zeroes stompChain on every
    // grounded frame, so setChain(9) before the hop is wiped by the landing.
    // Throw first, hop 20 ms later, seed in the air — the fireball's kill
    // lands 40 ms+ after the seed, one kill from the 1UP.
    await page.evaluate(() => {
        const h = window.__smcTest
        h.warp(0, 768)
        h.setFire()
    })
    await sleep(300)
    const c1 = await probe()
    await page.keyboard.press('KeyX')
    await sleep(20)
    await page.keyboard.down('Space')                 // hop early: airborne before the seed
    await page.evaluate(() => window.__smcTest.setChain(9))   // seeded in the air
    await sleep(160)
    await page.keyboard.up('Space')
    const hit2 = await waitUntil(p => p.chain >= 10, 4000)
    r.check('[chain] the 10th kill pays 8000 and a 1UP',
        !!hit2 && hit2.score - c1.score === 8000 && hit2.lives === c1.lives + 1,
        hit2 ? `delta=${hit2.score - c1.score} lives=${c1.lives}->${hit2.lives}` : 'chain never reached 10 in the air')

    // leg 3 — the grounded throw pays flat 200, never chains
    await page.evaluate(() => {
        const h = window.__smcTest
        h.warp(0, 768)
        h.setFire()
    })
    await sleep(300)
    const c2 = await probe()
    await page.keyboard.press('KeyX')                 // no hop — grounded throw
    const paid = await waitUntil(p => p.score >= c2.score + 200, 6000)
    const c3 = await probe()
    r.check('[chain] a grounded fireball kill pays flat 200 — the chain is the air game',
        !!paid && c3.score - c2.score === 200 && c3.chain === 0,
        paid ? `delta=${c3.score - c2.score} chain=${c3.chain}` : 'never paid within 6s')
}

// ---- 6. a turn at speed skids (#12959) ------------------------------------
// The cart's signature feel: reversing above the walk cap (SKID_MIN 2.0, over
// WALK_MAX 1.9 — a walk turn never reaches it) latches a brake. Facing flips
// on the press; vx keeps its old sign and decays at SKID_DECEL 0.8 (faster
// than friction's 0.86 coast) until it crosses zero, then the new direction
// accelerates away. A walk-speed turn stays the instant flip it always was.
// The star (dropStar — the music section's own safe-by-construction route)
// covers the level's early goombas for the window; the brake physics is
// untouched by it. Every read is the skid telemetry off probe() — vx, facing,
// the latch — never pixels.
{
    // leg 1 — run up to speed, then turn: the brake latches and holds the slide
    await page.evaluate(() => {
        const h = window.__smcTest
        h.warp(0, 248)
        h.dropStar()
    })
    await sleep(300)                                   // the star is taken on contact
    await page.keyboard.down('ShiftLeft')              // B: run
    await page.keyboard.down('ArrowRight')
    await sleep(500)                                   // 0.14/t reaches the 3.3 cap in ~24 ticks
    const fast = await probe()
    r.check('[skid] Mario reaches run speed before the turn',
        fast.marioVx > 2.0, `vx=${fast.marioVx.toFixed(2)}`)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.down('ArrowLeft')              // the turn at speed
    const slide = []
    const t0 = Date.now()
    while (Date.now() - t0 < 1500) {                   // the brake window is ~320 ms;
        const p = await probe()                        // sample until it releases
        if (p.marioSkid) slide.push(p)
        else if (slide.length) break
        await sleep(30)
    }
    r.check('[skid] the turn latches the brake — the slide is observed',
        slide.length >= 2, `${slide.length} skid samples in 1.5 s`)
    r.check('[skid] facing flips on the press and holds through the slide',
        slide.length > 0 && slide.every(s => s.marioFacing === -1),
        `facings ${slide.map(s => s.marioFacing).join(', ') || '—'}`)
    r.check('[skid] the slide keeps the old direction — vx positive while braking',
        slide.length > 0 && slide.every(s => s.marioVx > 0),
        `vxs ${slide.map(s => s.marioVx.toFixed(2)).join(', ') || '—'}`)
    r.check('[skid] the brake decays vx across the slide — faster than a coast',
        slide.length >= 2 && slide[slide.length - 1].marioVx < slide[0].marioVx,
        `vx ${slide[0]?.marioVx.toFixed(2)} -> ${slide[slide.length - 1]?.marioVx.toFixed(2)}`)

    // leg 2 — the brake releases through zero; the new direction accelerates away
    const released = await waitUntil(p => !p.marioSkid && p.marioVx < -0.1, 4000)
    r.check('[skid] the brake releases through zero — the new direction accelerates away',
        !!released && released.marioFacing === -1,
        released ? `vx=${released.marioVx.toFixed(2)} facing=${released.marioFacing}` : 'never released within 4 s')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.up('ShiftLeft')

    // leg 3 — control: a walk-speed turn never latches; the flip stays instant
    await page.evaluate(() => window.__smcTest.warp(0, 248))
    await sleep(300)
    await page.keyboard.down('ArrowLeft')              // walk only — no run key
    await sleep(300)                                   // vx ≈ -1.6, under the 2.0 cap
    const walking = await probe()
    r.check('[skid] the walk turn starts under the cap',
        walking.marioVx < -0.5 && Math.abs(walking.marioVx) < 2.0 && !walking.marioSkid,
        `vx=${walking.marioVx.toFixed(2)} skid=${walking.marioSkid}`)
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.down('ArrowRight')             // the turn at walk speed
    let everSkidded = false
    let last = null
    const t1 = Date.now()
    while (Date.now() - t1 < 400) {
        last = await probe()
        if (last.marioSkid) everSkidded = true
        await sleep(30)
    }
    r.check('[skid] a walk turn never latches the brake — the instant flip stays',
        !everSkidded && last && last.marioFacing === 1,
        `skid seen=${everSkidded} facing=${last && last.marioFacing} vx=${last ? last.marioVx.toFixed(2) : '—'}`)
    await page.keyboard.up('ArrowRight')
}

await page.screenshot({ path: 'scripts/.shots/smccheck.png' }).catch(() => {})
r.exit(browser)
