// #8476 item 3 — THE QUARRY's crown, committed with REAL KEYS on the
// commute's steel. The sim laws pin the commute (grindcheck's #7770 branch
// law — "the crown is the stage-6 commute repeated: west across the open
// seam to the plaza's steel" — and the plaza-rail grab leg), and
// grindstagesc rung 9 seeds the grab2 counter gate ({chal:2, railGrabCnt:2})
// to close the tour — but no drive ever COMMITTED a rail grab on the live
// page: the wire "hold B on the steel, the grab engages, the hold pays"
// stood on sim proof alone (#3289's law, the commute's crown). This leg is
// that wire, on the capstone's own card:
//
//   1. a FRESH shelf climbs to THE QUARRY LINE with real ArrowUps (#8321's
//      shape — the gate is gone, the ring is the lobby) and a real Space
//      drop-in puts the rider on stage 9;
//   2. the rider is placed on the plaza's steel — the commute's crown, the
//      sim law's own latch point (-12, -2, heading east, 6 m/s), cooldowns
//      zeroed the way the resume wire's own launch packs do. The ride west
//      across the seam is the sim's proof (the autopilot drives it); the
//      browser's proof is the commit on the steel the card crowns on;
//   3. TWO held rail grabs commit with real keys: the press edge engages
//      (Feeble, travel > 0), the hold passes GRAB_COMMIT_T (0.30 s), the
//      release pays (#3289: a mash never commits — the leg also proves the
//      mash stays poor). railGrabCnt reaches 2: the capstone's counter
//      fills with commits a player can actually make, not a seeded number.
//
// Run: DEV_PORT=5174 node scripts/grindquarrysteel.mjs  (needs the dev server)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindquarrysteel')
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const st = () => page.evaluate(() => window.__grindTest.state())
const waitOr = async (fn, arg, timeout) => {
    try { return await page.waitForFunction(fn, arg, { timeout }).then((h) => h.jsonValue()) } catch { return null }
}

async function main() {
    // ── 1. the fresh shelf climbs to the capstone ──────────────────────────
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    for (let i = 0; i < 9; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(40) }
    const lobby = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        park: document.querySelector('[data-q="stage-park"]')?.textContent || '',
    }))
    r.check('the fresh shelf climbs to THE QUARRY LINE', lobby.line.includes('STAGE 10/10 · THE QUARRY LINE'), `"${lobby.line}"`)
    r.check('the selection reads the quarry branch', lobby.park === 'THE QUARRY · BRANCH 3 OF 3 · 1 CARD', `"${lobby.park}"`)

    await page.keyboard.press('Space')
    const dropped = await waitOr(() => window.__grindTest.state().screen === 'play', null, 15000)
    r.check('Space drops into the quarry card', dropped === true, `screen=${dropped}`)
    if (dropped !== true) { await page.close(); r.exit(browser); return }
    const st0 = await st()
    r.check('the run rides stage 9 — THE QUARRY LINE', st0.stage === 9, `stage=${st0.stage}`)

    // ── 2. place the rider on the commute's steel ──────────────────────────
    // The plaza rail, the sim law's own latch point (grindcheck's grab leg:
    // (-12, -2), heading 0, speed 6). Cooldowns zeroed the way the resume
    // wire's launch packs do (grindstagesc: grindCd/manualT/specialT) — the
    // drop-in's own landing must not eat the pop. The teleport is placement;
    // the commit below is the proof, with real keys on real steel.
    await page.evaluate(() => window.__grindTest.teleport({
        x: -12, z: -2, y: 0, heading: 0, speed: 6, vy: 0,
        grindCd: 0, manualT: 0, specialT: 0,
    }))
    const settled = await waitOr(() => {
        const s = window.__grindTest.state()
        return s.phase === 'play' && !s.air && s.speed > 4 ? true : null
    }, null, 5000)
    r.check('the rider settles on the apron west of the rim', settled === true, `settled=${settled}`)

    // the pop — the sim law's own ollie (a: true) — then trace the flight
    await page.keyboard.down('Space')
    await page.waitForTimeout(160)
    await page.keyboard.up('Space')
    const trace = []
    let latched = false
    for (let i = 0; i < 14; i++) {
        await page.waitForTimeout(150)
        const s = await st()
        trace.push(`t${i}: x=${s.x?.toFixed(1)} z=${s.z?.toFixed(1)} y=${s.y?.toFixed(2)} vy=${s.vy?.toFixed(1)} sp=${s.speed?.toFixed(1)} air=${s.air} grind=${s.grinding} grab=${s.railGrab}`)
        if (s.grinding === true) { latched = true; break }
    }
    r.check('the ollie latches the plaza rail — the commute\'s steel', latched, trace.slice(-3).join(' | '))
    if (!latched) { await page.close(); r.exit(browser); return }

    // ── 3. TWO held grabs commit — and the mash stays poor ─────────────────
    // #3289's law on the live wire: the press edge engages (Feeble, travel > 0),
    // the hold passes GRAB_COMMIT_T (0.30 s), the release pays. First a MASH —
    // a tap well under 0.30 s must never commit — then the two honest holds.
    const cnt = () => page.evaluate(() => window.__grindTest.snapshot().sim.railGrabCnt)
    const voice = async () => (await st()).msg
    const before = await cnt()
    r.info('railGrabCnt before the leg', before)

    await page.keyboard.down('b')
    await page.waitForTimeout(120)             // well under GRAB_COMMIT_T
    await page.keyboard.up('b')
    await page.waitForTimeout(150)
    const mashPaid = (await cnt()) > before
    r.check('a mash tap never commits — the steel keeps its money (#3289)', !mashPaid, `cnt=${await cnt()} msg=${await voice()}`)

    let commits = 0
    const voices = []
    for (let i = 0; i < 2; i++) {
        // engage happens on the press EDGE — press, then read the name
        await page.keyboard.down('b')
        const named = await waitOr(() => window.__grindTest.state().railGrab, null, 1200)
        r.check(`hold ${i + 1}: the B edge engages the grab on the steel`, named === 'Feeble', `railGrab=${named}`)
        await page.waitForTimeout(450)         // > GRAB_COMMIT_T (0.30 s) — held, not mashed
        await page.keyboard.up('b')
        await page.waitForTimeout(120)
        const v = await voice()
        if (v && /GRAB/i.test(v)) voices.push(v)
        commits = (await cnt()) - before
        const still = await st()
        if (!still.grinding) break             // the rail ended or the balance washed — report what paid
    }
    r.check('the held grab pays its voice on the live page', voices.length >= 1 && /FEEBLE GRAB/i.test(voices[0] || ''), voices.join(' | ') || '(no voice)')
    r.check('TWO committed grabs fill the capstone\'s counter — OLD STEEL TWICE', commits >= 2, `railGrabCnt delta=${commits} (before=${before})`)

    r.check('zero page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
    r.exit(browser)
}
await main()