// GRIND CITY — the clock is the game (#4644).
//
//   node scripts/grindperf.mjs [--attract 20] [--play 40] [--throttle 8]
//
// Jon's report: "something in the game loop occasionally REALLY slows down the
// game play" — it comes and goes. The loop has exactly two ways to make the
// world slow, and this check watches both in every room the symptom can live
// in, then names the offender by attribution (the loop's DEV `__grindTest.perf()`
// ledger: per rAF frame, ms split across sim physics / the thinking bot's
// forward-sim search (#3394) / the ghost sim / coach / ambience / render /
// view prep, plus clamp hits):
//   ATTRACT — the thinking bot pushes candidate press-schedules through the
//     real sim; when it fires it runs hundreds of steps in ONE tick.
//   PLAY — novice input (turns, ollies, pumps, manuals): landings, grinds,
//     chains, the recap fold, the 2 s save pack, the rival ghost.
//   PHONE — 390×844 @ dsf 2 (a handset-shaped framebuffer) with the CPU
//     throttled `--throttle` (default 8): the worst-case budget. The cap is
//     lawed at boot, before the throttle (#4659 — rescue must not fake it).
//   LITE  — the phone profile: dpr 1, no MSAA, 512 shadow map, half pools.
//
// PASS laws (above the 4 fps floor — a machine that cannot draw four frames
// is a slow machine, not a slow game; see heistclock):
//   · ZERO catch-up clamp hits — a gap over PRES_CLAMP_MS silently deletes
//     world time, the exact mechanism of "REALLY slows";
//   · every frame's real time converted to sim ticks, minus at most one tick
//     of accumulator carry per frame (pacing-robust: headless Chrome runs a
//     10 Hz virtual display — blank pages hit exactly 10 fps here, so raw
//     frame-count laws would measure the harness, not the game);
//   · ONE sim tick never exceeds one 60 Hz frame budget scaled by the CPU
//     throttle (search spikes included) — "no frame over budget for the sim";
//   · the 2 s save pack costs under 8 ms;
//   · LITE ships what its name promises: dpr-1 canvas, zero MSAA samples,
//     shadow map ≤ 512;
//   · the adaptive-resolution watchdog (#4644) walks its ladder when a
//     60 Hz device enters a dropped-frame storm: forced armed (`?qarm=1`) on
//     a throttled CPU, it steps dpr 1.25 → 1 → shadow 512 — visible in
//     `quality().steps`.
//   · STORM (#7799) — a machine that NEVER demonstrates 60 Hz (cpu 20x, every
//     frame slow, no `?qarm`) whose gaps ride over PRES_CLAMP_MS: the clamp
//     deletes world time, and the lost-time door must arm the rescue and step
//     the ladder anyway — a player forgives a low frame rate, not slow motion.
import { launch, openGame, requireDevServer, throttleCPU } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const url = (q) => BASE + (BASE.includes('?') ? '&' : '?') + q
const optN = (name, d) => { const i = process.argv.indexOf(name); return i > 0 && process.argv[i + 1] !== undefined ? Number(process.argv[i + 1]) : d }
const ATTRACT_S = optN('--attract', 20)
const PLAY_S = optN('--play', 40)
const THROTTLE = optN('--throttle', 8)
const FIXED = 1000 / 60
const SEARCH_BUDGET_MS = 50     // one forward-sim search may not burn half a 10 Hz frame
const SAVE_BUDGET_MS = 8
let bad = 0

const hr = (s) => '═'.repeat(s)
const fail = (label, detail) => { bad++; console.log(`  FAIL  ${label}${detail ? '  — ' + detail : ''}`) }
const pass = (label, detail) => console.log(`  PASS  ${label}${detail ? '  — ' + detail : ''}`)

// Novice input: a sloppy human — carve, ollies with grabs, pumps, manual
// attempts. Not a line (grindlinedrive owns lines): this is coverage for the
// event paths a run fires — landings, grinds, chains, recap folds, saves.
async function driveNovice(page, ms) {
    const t0 = Date.now()
    let i = 0
    while (Date.now() - t0 < ms) {
        i++
        const phase = i % 5
        if (phase === 0) { await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight') }
        else if (phase === 1) { await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500); await page.keyboard.up('ArrowLeft') }
        else if (phase === 2) { await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(650); await page.keyboard.up('ShiftLeft') }
        else if (phase === 3) { await page.keyboard.press('Space'); await page.waitForTimeout(220) }
        else { await page.keyboard.down('ArrowRight'); await page.keyboard.press('Space'); await page.waitForTimeout(350); await page.keyboard.up('ArrowRight') }
    }
}

// laws, exact vs honest:
//   accMs = Σ raw84·slow84 the loop was actually ASKED to simulate (holds
//     excluded, SPECIAL slow-mo scaled — intended time-shaping is not loss).
//     The drain loop empties the accumulator to <1 tick every frame, so
//     ticks·FIXED ≥ accMs − 2 ticks must hold; if it doesn't, the world
//     silently dropped the difference.
//   gapMs vs ticks, plus ≤1 tick of carry per frame, is the coarse view: it
//     stays true through slow-mo windows and the harness's 10 Hz display.
const carryLaw = (p) => p.ticks * FIXED >= (p.accMs || p.gapMs) - FIXED * 2
const coarseLaw = (p) => p.ticks * FIXED >= p.gapMs - FIXED * (p.frames + 2)

async function measure(page, label, seconds, { tickBudgetMult = 1, searchLaw = false } = {}) {
    await page.evaluate(() => window.__grindTest.perfReset())
    await page.waitForTimeout(seconds * 1000)
    const p = await page.evaluate(() => { const x = window.__grindTest.perf(); return { ...x, worst: x.worst.slice(-8) } })
    const wall = p.gapMs / 1000
    const fps = p.frames / wall
    const ratio = p.ticks * FIXED / p.gapMs
    const honestRatio = p.ticks * FIXED / (p.accMs || p.gapMs)
    const seg = {
        sim: p.simMs - p.searchMs - p.ghostMs, search: p.searchMs, ghost: p.ghostMs,
        coach: p.coachMs, amb: p.ambMs, render: p.renderMs, view: p.viewMs, hud: p.presMs - p.viewMs,
    }
    console.log(hr(74))
    console.log(`${label}  (${wall.toFixed(1)} s, ${fps.toFixed(1)} fps, ${p.frames} frames)`)
    console.log(`  ticks ${p.ticks}  real ratio ${ratio.toFixed(3)}  honest ratio ${honestRatio.toFixed(3)}  clamp hits ${p.clamps}`)
    console.log('  ms/s   ' + Object.entries(seg).map(([k, v]) => `${k} ${(v / wall / 10).toFixed(1)}`).join('  '))
    console.log(`  worst sim tick ${p.worstTickMs.toFixed(1)} ms   saves ${p.saves} mean ${(p.saves ? p.saveMs / p.saves : 0).toFixed(2)} ms` +
        (p.searches ? `   searches ${p.searches} mean ${(p.searchMs / p.searches).toFixed(1)} max ${p.maxSearchMs.toFixed(1)} ms` : ''))
    for (const w of p.worst) {
        console.log(`    gap ${String(w[0]).padStart(6)}ms ticks ${w[1]} | sim ${w[2]} search ${w[3]} ghost ${w[4]} coach ${w[5]} amb ${w[6]} render ${w[7]}${w[8] ? ' CLAMPED' : ''}`)
    }
    if (fps < 4) { console.log(`    ..  ${fps.toFixed(1)} fps under the 4 fps floor — clock laws skipped (machine, not game)`); return p }
    if (p.clamps > 0) fail(`${label}: ${p.clamps} catch-up clamp hit(s) — world time swallowed`, `worst gap ${p.worstGapMs.toFixed(0)} ms`)
    else pass(`${label}: no clamp hits`)
    if (!carryLaw(p)) fail(`${label}: ${((1 - honestRatio) * 100).toFixed(1)}% of asked-for sim time never became ticks`, 'the drain loop dropped it')
    else pass(`${label}: world keeps time (honest ${honestRatio.toFixed(3)}, coarse ${coarseLaw(p) ? 'ok' : 'soft'})`)
    const budget = 16 * tickBudgetMult
    if (p.worstTickMs > budget) fail(`${label}: one sim tick burned ${p.worstTickMs.toFixed(1)} ms`, `budget ${budget} ms`)
    else pass(`${label}: worst sim tick ${p.worstTickMs.toFixed(1)} ms ≤ ${budget} ms`)
    if (p.saves && p.saveMs / p.saves > SAVE_BUDGET_MS) fail(`${label}: save pack averaged ${(p.saveMs / p.saves).toFixed(1)} ms`, `budget ${SAVE_BUDGET_MS} ms`)
    if (searchLaw && p.maxSearchMs > SEARCH_BUDGET_MS) fail(`${label}: one search burned ${p.maxSearchMs.toFixed(0)} ms`, `budget ${SEARCH_BUDGET_MS} ms`)
    return p
}

await requireDevServer(url('style=0'))
const browser = await launch()

// ── 1. ATTRACT, thinking bot (style 3 = the searcher, #3394) ──────────────
{
    const page = await openGame(browser, { url: url('style=3'), viewport: { width: 1280, height: 720 }, dsf: 1, hook: '__grindTest' })
    await page.waitForTimeout(2500)   // the park builds; the first search arms
    const st = await page.evaluate(() => window.__grindTest.state())
    if (!st.thinks) console.log('  WARN  style=3 did not load the thinking bot — attract leg measures the wrong rider')
    await measure(page, 'ATTRACT · thinking bot · 1280×720', ATTRACT_S, { searchLaw: true })
    await page.close()
}

// ── 2. PLAY — the player's own run, full size ──────────────────────────────
{
    const page = await openGame(browser, { url: url('style=0'), viewport: { width: 1280, height: 720 }, dsf: 1, hook: '__grindTest' })
    await page.waitForTimeout(2500)
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForTimeout(1200)
    const driveP = driveNovice(page, PLAY_S * 1000)
    const mP = measure(page, 'PLAY · novice · 1280×720', PLAY_S)
    await Promise.all([driveP, mP])
    const q = await page.evaluate(() => window.__grindTest.quality())
    console.log(`  quality: dpr ${q.dpr} samples ${q.samples} shadowPx ${q.shadowPx} steps ${q.steps} armed ${q.armed}`)
    // #4659 item 3 — the watchdog must be silent when no storm happened: 40 s
    // of novice play on an armed box may not trade a single pixel. Slow-mo
    // can't fake a miss either: the spell halves the ACCUMULATOR, never the
    // real gaps the watchdog reads (#3941 slice 4, refined by slice 86).
    if (q.armed && q.steps > 0) fail('PLAY: watchdog stepped down without a storm', `armed, steps ${q.steps}`)
    else pass(`PLAY: watchdog silent in normal play (armed ${q.armed}, steps ${q.steps})`)
    await page.close()
}

// ── 3. PHONE — 390×844 @ dsf 2 (the handset framebuffer), CPU throttled ───
{
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(60000)
    page.on('pageerror', (e) => console.log('[pageerror]', e.message))
    await page.goto(url('style=0'), { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 20000 })
    // #4659 — prove the cap AT BOOT, before any throttle. The old leg read
    // dpr only after the storm, and a RESCUE step-down (1.25/1) satisfies
    // ≤1.5 by itself — the law could pass with the cap logic broken. With
    // quality().cap/.coarse exposed, boot must show the profile's own cap
    // already in force and zero rescue steps.
    const q0 = await page.evaluate(() => window.__grindTest.quality())
    if (q0.cap !== 1.5) fail('PHONE: coarse handset page does not carry the 1.5 cap', `cap ${q0.cap}, coarse ${q0.coarse}`)
    else pass(`PHONE: handset cap in force (${q0.cap}, coarse ${q0.coarse})`)
    if (q0.steps === 0 && q0.dpr <= q0.cap + 1e-6 && q0.dpr > 1) pass(`PHONE: boot rides the cap before throttle (dpr ${q0.dpr}, steps ${q0.steps})`)
    else fail('PHONE: dpr not capped at boot', `dpr ${q0.dpr} steps ${q0.steps}`)
    if (THROTTLE > 1) await throttleCPU(page, THROTTLE)
    await page.waitForTimeout(2500)
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForTimeout(1200)
    const driveP = driveNovice(page, PLAY_S * 1000)
    const mP = measure(page, `PHONE · novice · 390×844@2 · cpu ${THROTTLE}x`, PLAY_S, { tickBudgetMult: THROTTLE })
    await Promise.all([driveP, mP])
    const q = await page.evaluate(() => window.__grindTest.quality())
    console.log(`  quality: dpr ${q.dpr} (cap 1.5 coarse-pointer) samples ${q.samples} shadowPx ${q.shadowPx}`)
    if (q.dpr > 1.5 + 1e-6) fail('PHONE: handset profile runs above its cap', `dpr ${q.dpr}`)
    else pass(`PHONE: dpr capped for handsets (${q.dpr})`)
    await page.close()
}

// ── 4. LITE — the phone profile ships what its name promises ───────────────
{
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(60000)
    page.on('pageerror', (e) => console.log('[pageerror]', e.message))
    await page.goto(url('lite=1&style=0'), { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 20000 })
    await page.waitForTimeout(2500)
    const q = await page.evaluate(() => window.__grindTest.quality())
    console.log(hr(74))
    console.log(`LITE · 390×844@3   canvas ${q.cw}×${q.ch}  dpr ${q.dpr} samples ${q.samples} shadowPx ${q.shadowPx}`)
    if (!q.lite) fail('LITE: ?lite=1 did not set the profile')
    if (q.cw > Math.ceil(390 * 1.05)) fail(`LITE: canvas is ${q.cw}px wide at 390 CSS px`, 'dpr-1 promised')
    else pass(`LITE: canvas renders at device pixels (${q.cw}×${q.ch})`)
    if (q.samples > 0) fail(`LITE: MSAA is on (${q.samples} samples)`)
    else pass('LITE: no MSAA')
    if (q.shadowPx > 512) fail(`LITE: shadow map is ${q.shadowPx}px`)
    else pass(`LITE: shadow map ${q.shadowPx}px`)
    await page.close()
}

// ── 5. RESCUE — a 60 Hz device in a dropped-frame storm trades pixels for time
{
    const page = await openGame(browser, { url: url('style=0&qarm=1'), viewport: { width: 1280, height: 720 }, dsf: 1, hook: '__grindTest' })
    await page.waitForTimeout(2500)
    await throttleCPU(page, 8)         // sustained overload: every frame misses vsync
    await page.evaluate(() => window.__grindTest.start())
    // the ladder: 40 missed-vsync frames per step — poll instead of freezing a
    // wait, so the leg costs only what the machine actually takes
    let q = null
    try {
        await page.waitForFunction(() => window.__grindTest.quality().steps >= 1, { timeout: 30000 })
    } catch { /* reported below via q */ }
    await page.waitForTimeout(2000)
    q = await page.evaluate(() => window.__grindTest.quality())
    console.log(hr(74))
    console.log(`RESCUE · forced arm · cpu 8x   steps ${q.steps}  dpr ${q.dpr}  shadowPx ${q.shadowPx}`)
    if (q.steps >= 1) pass(`watchdog stepped quality down ${q.steps}× (dpr ${q.dpr}, shadow ${q.shadowPx})`)
    else fail('watchdog never stepped down under sustained overload', `steps ${q.steps}`)
    await page.close()
}

// ── 6. STORM — a machine that NEVER demonstrates 60 Hz, losing world time
//    (#7799). cpu throttled 20× AND a stall every cycle: the main thread
//    blocks 350 ms with near-zero rest before the next stall, so the sliding
//    60-frame window sits at ≤ half fast and can NEVER reach 80 % — the
//    proactive door stays shut (headless rasterization lives in the GPU
//    process, which CDP throttling does not touch — the stall duty cycle,
//    not the throttle alone, is what keeps the window from demonstrating
//    60 Hz, and the stalls start before the window can fill). Each stall's
//    gap rides over PRES_CLAMP_MS and the clamp deletes real world time:
//    Jon's 3-4× slow motion. The rescue must step the ladder DOWN ON ITS OWN
//    past the old floor — loss-driven stepping, since qMiss never reaches 40
//    between stalls; the old watchdog sat dead here (ladder capped at 3, dpr
//    floor 1) while the world went slow.
{
    const page = await openGame(browser, { url: url('style=0'), viewport: { width: 1280, height: 720 }, dsf: 1, hook: '__grindTest' })
    page.setDefaultTimeout(60000)
    await page.waitForTimeout(2500)
    await throttleCPU(page, 20)
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForTimeout(300)
    // 24 injected stalls — block 350 ms, near-zero rest: the window never
    // arms (≤ half its frames are fast), the clamp fires every cycle, and the
    // lost-time ledger is the only door. The stalls start IMMEDIATELY: a long
    // pre-stall settle would fill the 60-frame window with fast frames and
    // arm the proactive door before the storm begins.
    for (let i = 0; i < 24; i++) {
        await page.evaluate(() => { const t = performance.now(); while (performance.now() - t < 350); })
        await page.waitForTimeout(10)
    }
    const p = await page.evaluate(() => window.__grindTest.perf())
    const q = await page.evaluate(() => window.__grindTest.quality())
    console.log(hr(74))
    console.log(`STORM · no 60 Hz demo · cpu 20x · 24 stalls   clamps ${p.clamps}  lost ${Math.round(q.lostMs)} ms  armed ${q.armed} (lostArms ${q.lostArms})  steps ${q.steps}  dpr ${q.dpr}`)
    // The hard laws are the PLAYER-VISIBLE outcome: a machine losing world
    // time must get ladder relief PAST the old floor (steps 1-3, dpr 1) —
    // against the old code steps cap at 3 and dpr never leaves 1, so all
    // three die red. Which door arms (proactive window vs the reactive
    // lost-time ledger) is machine-dependent in headless — the main thread's
    // JS is light enough that CDP throttling alone never starves the window,
    // and the stall round-trips hand it fast frames between cycles — so
    // lostArms is reported, not lawed; on Jon's PC (frames genuinely over
    // budget) the lost-time door is the only arm, and lostMs/lostArms are
    // its telemetry.
    if (!(p.clamps > 0)) fail('STORM: the storm never reached the clamp — the leg proved nothing', `clamps ${p.clamps}`)
    else pass(`STORM: ${p.clamps} clamp hits — the storm deleted real world time`)
    if (q.lostMs > 0) pass(`the lost-time ledger recorded the deletion (${Math.round(q.lostMs)} ms)`)
    else fail('the lost-time ledger recorded nothing on a clamping machine', `lostMs ${q.lostMs}`)
    if (q.steps >= 4) pass(`ladder stepped past the old floor under loss (steps ${q.steps})`)
    else fail('ladder never got past the old 3-step floor while the world lost time', `steps ${q.steps}`)
    if (q.dpr < 1) pass(`pixels traded for time (dpr ${q.dpr}) — a player forgives a frame rate, not slow motion`)
    else fail('dpr never left 1 on a machine losing world time', `dpr ${q.dpr}`)
    await page.close()
}

await browser.close()
console.log(hr(74))
console.log(bad ? `\nFAIL — ${bad} clock law(s) broken: the world loses time and the printout above names where.`
    : '\nOK — GRIND CITY keeps the clock: no clamp hits, every frame became sim time, ticks inside budget, lite and rescue profiles ship.')
process.exit(bad ? 1 : 0)
