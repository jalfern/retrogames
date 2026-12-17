// #4583 stage C leg — the LEASE truth on the live page (slice 80):
// the three leases card their word, and FOOT's chip honestly lights
// K moved because home slid down the lip row while FOOT keeps the point.
// #5697 ladder leg — the browser proof where the sim proof already is
// (grindcheck's #3941 blocks): all EIGHT rungs replay the lobby ladder with
// REAL keys — a seeded shelf, ArrowUp selection, the real Space drop-in —
// wear their own chip face, then close the tour through the REAL gate.
// #7814 slice 2 — the ladder is a LADDER, not a line: rung 7 (THE DOCKS
// LINE) hangs off the EAST branch past PLAZA's crown, and the lobby reads
// the branch the selection rides. The crown faces are branch-aware: every
// capstone wears 👑 in the lobby, but the chip's crown + gold ride the TOP
// rung only (grindcheck's codec pin). #8095 — the district deepened: rung 8
// (THE ROOF LINE) joins the EAST branch and carries the crown; rung 7's chip
// is a plain rung now, and its ceremony names the unlock it opens.
// Rungs 2-6's last gate is a counter or a flag: the teleport seeds the run
// at chal=2 and the real chalCheck closes the open gate on the next tick
// (slice 169's proof pattern). Rung 1's ROOF MEGA is a landing-context gate
// (OBJ_CTX — and the teleport forces air off), so its launch rides the
// resume wire: a snapshot re-stamped to the grindcheck SK roof-deck launch
// (vy 7.3 → apex ≈2.7 m over MEGA_RISE 1.90). The landing is real physics;
// the gate closes on the real end-of-land chalCheck, like every other rung.
// One-off stage verification (the standing laws live in grindcheck).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindstagesc')

const CASES = [
    { seed: 3, tag: 'THE DRAIN', line: 'S DRAIN · K LIP · A LAND · T FLOOR · E DOOR', movers: [false, false, false, false, false] },
    { seed: 1, tag: 'THE TIP', line: 'S TIP · K LAND · A FLOOR · T RAIL · E DOOR', movers: [true, true, true, true, false] },
    { seed: 2, tag: 'THE FOOT', line: 'S FOOT · K LIP · A LAND · T FLOOR · E DOOR', movers: [true, true, false, false, false] },
]

for (const c of CASES) {
    const page = await openGame(browser, { url: `${BASE}?seed=${c.seed}`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // REAL key to start (tap-to-start law: any key on attract)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 15000 })
    // the card reveals on the world clock — wait for all five words
    let spell = null
    try {
        spell = await page.waitForFunction(() => {
            const s = window.__grindTest.leaseSpell()
            return s && s.n >= 5 ? s : null
        }, null, { timeout: 20000 }).then((h) => h.jsonValue())
    } catch { spell = null }
    r.check(`seed ${c.seed}: the spell completes five words on the card clock`, !!spell, JSON.stringify(spell))
    r.check(`seed ${c.seed}: the chip's movers tell the slice-80 truth`,
        !!spell && JSON.stringify(spell.movers) === JSON.stringify(c.movers),
        `got ${JSON.stringify(spell && spell.movers)} want ${JSON.stringify(c.movers)}`)
    const dom = await page.evaluate(() => ({
        tag: document.querySelector('[data-q="lease-tag"]')?.textContent || '',
        line: document.querySelector('[data-q="lease-line"]')?.textContent || '',
    }))
    r.check(`seed ${c.seed}: the card names ${c.tag}`, dom.tag === c.tag, `tag="${dom.tag}"`)
    r.check(`seed ${c.seed}: the card line reads the lease`, dom.line === c.line, `line="${dom.line}"`)
    r.check(`seed ${c.seed}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #5697 the LADDER leg — all rungs, real keys, real gates ─────────────────
// The shelf is seeded per rung (unlocked = this rung's index, the highest
// crowned), so the lobby's ↑/↓ rotation (top = unlocked) offers exactly the
// rungs up to this one and ArrowUp ×n climbs to it. Space is the real
// drop-in; the chip and the lobby line are read from the DOM; the crown
// closes through the sim's own gate law; the shelf write is read back.
// The resume wire's launch shapes (the snapshot wire's own law: a mid-launch
// pack IS a paused-then-resumed run) — the landing-context gates can't ride
// the teleport, which cannot carry air. Rung 1's ROOF MEGA: the roof-deck
// launch (vy 7.3 → apex ≈2.7 m over MEGA_RISE 1.90). Rung 8's CANAL FLIGHT
// (#8095, gapAir — grindcheck's SK gapAir driver shape): BIG AIR + GAP on
// the same landing, y = parkHeight(0, 2.4) + 0.2 — the proven launch over
// the trench (GAP z 4..10.5, the flight lands past it).
const LAUNCH_ROOF = { x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, airVXZ: 10, air: true, vy: 7.3, launchY: 0, airTop: 0, airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 } }
const LAUNCH_GAP = { x: 0, z: 2.4, y: 0.3500493867804704, heading: Math.PI / 2, speed: 11, airVXZ: 11, air: true, vy: 6.6, launchY: 0.3500493867804704, airTop: 0.3500493867804704, airTrick: { t: 0.1, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 } }
const RUNGS = [
    { n: 0, name: 'DOWNTOWN PLAZA', short: 'PLAZA', wire: true, launch: LAUNCH_ROOF, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },   // roofMega — the resume wire carries the launch
    { n: 1, name: 'SUNSET BASIN', short: 'BASIN', seed: { chal: 2, railGrabCnt: 1 }, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },              // HOLD THE LINE · RAIL GRAB
    { n: 2, name: 'MIDNIGHT MEGA', short: 'MEGA', seed: { chal: 2, megaCnt: 2 }, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },                  // DOUBLE DECKER · MEGA ×2
    { n: 3, name: 'RUSH HOUR', short: 'RUSH', seed: { chal: 2, railGrabCnt: 2 }, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },                  // GRAB ×2
    { n: 4, name: 'OVERTIME', short: 'OVERTIME', seed: { chal: 2, megaCnt: 3 }, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },                   // TRIPLE DECKER · MEGA ×3
    { n: 5, name: 'THE FINAL CARD', short: 'CARD', seed: { chal: 2, spotDone: true }, park: 'DOWNTOWN PLAZA · BRANCH 1 OF 2 · 6 CARDS' },             // THE SENTENCE · SPOT LINE — PLAZA's capstone
    { n: 6, name: 'THE DOCKS LINE', short: 'DOCKS', seed: { chal: 2, specialCount: 2 }, park: 'EAST DISTRICT · BRANCH 2 OF 2 · 3 CARDS' },            // SODIUM NIGHT · SPELL ×2 — the EAST branch's first card (#7814); the branch deepened twice and the crown moved on (#8095, #8219)
    { n: 7, name: 'THE ROOF LINE', short: 'ROOFS', wire: true, launch: LAUNCH_GAP, park: 'EAST DISTRICT · BRANCH 2 OF 2 · 3 CARDS' },                // THE CANAL FLIGHT · BIG AIR — the EAST branch's second card (#8095); the gap gate is a landing-context gate, the launch rides the resume wire
    { n: 8, name: 'THE BOWL LINE', short: 'BOWL', park: 'EAST DISTRICT · BRANCH 2 OF 2 · 3 CARDS' },                                                 // DOCK STEEL TWICE · GRAB ×2 — the EAST branch's third card and crown (#8219); the flow verbs ride the ground's own faces, no launch wire
]

const waitOr = async (page, fn, arg, timeout) => {
    try { return await page.waitForFunction(fn, arg, { timeout }).then((h) => h.jsonValue()) } catch { return null }
}

for (const g of RUNGS) {
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate((u) => {
        window.localStorage.setItem('grindcity.stages.v1', JSON.stringify({ v: 1, unlocked: u, done: false }))
    }, g.n)
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // #7814 slice 1 — REAL keys ride THE HUB: a living ladder opens on the
    // park choice, Space descends the chosen park's ladder (seated at its top
    // unlocked rung), Space drops in. Rung 1 (unlocked 0) keeps the old flat
    // path — no hub, no climb. Rung 7 hops EAST first: the branch is a choice
    // now, and the hop proves the choice rides real keys. (Skip law — the
    // arrows keep their usual job on the attract, the tour swallows nothing.)
    if (g.n === 0) {
        // fresh shelf: no hub — Space drops straight into rung 1
    } else {
        if (g.n === 6 || g.n === 7 || g.n === 8) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(50) }   // hub: PLAZA → EAST (all district cards hop the branch)
        try { await page.waitForFunction(() => !!document.querySelector('[data-q="park-select"]'), { timeout: 5000 }) } catch { /* the checks below report it */ }
        const hub = await page.evaluate(() => ({
            sel: document.querySelector('[data-q="park-select"]')?.textContent || '',
            rows: [...document.querySelectorAll('[data-q="park-row"]')].map((el) => el.textContent || ''),
        }))
        r.check(`rung ${g.n + 1}: the living ladder opens the park hub`,
            hub.sel.includes('CHOOSE YOUR PARK') && hub.rows.length === 2, JSON.stringify(hub.rows))
        r.check(`rung ${g.n + 1}: the hub names the parks, their cards and the seat`,
            (hub.rows[0] || '').startsWith(g.n === 6 || g.n === 7 || g.n === 8 ? 'DOWNTOWN PLAZA' : '▶ DOWNTOWN PLAZA') &&
            /DOWNTOWN PLAZA · \d OF 6 CARDS/.test(hub.rows[0] || '') &&
            (g.n === 6
                ? (hub.rows[1] || '').startsWith('▶ EAST DISTRICT') && /EAST DISTRICT · 1 OF 3 CARDS/.test(hub.rows[1] || '')
                : g.n === 7
                    ? (hub.rows[1] || '').startsWith('▶ EAST DISTRICT') && /EAST DISTRICT · 2 OF 3 CARDS/.test(hub.rows[1] || '')
                    : g.n === 8
                        ? (hub.rows[1] || '').startsWith('▶ EAST DISTRICT') && /EAST DISTRICT · 3 OF 3 CARDS/.test(hub.rows[1] || '')
                        : /EAST DISTRICT · LOCKED/.test(hub.rows[1] || '')),
            JSON.stringify(hub.rows))
        await page.keyboard.press('Space'); await page.waitForTimeout(50)   // descend: hub → the park's ladder
    }
    // the lobby line names the rung — and every capstone wears the crown's
    // face (#7814: branch-aware, not just the last index — #8095: the EAST
    // branch's crown rides its LAST card, so rung 6's lobby line is a plain
    // rung now); the branch read names the park the selection rides
    const lobby = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        final: document.querySelector('[data-q="stage-final"]')?.textContent || '',
        park: document.querySelector('[data-q="stage-park"]')?.textContent || '',
    }))
    r.check(`rung ${g.n + 1}: the lobby line names the rung`,
        lobby.line.includes(`STAGE ${g.n + 1}/9 · ${g.name}`), `"${lobby.line}"`)
    const parkWant = g.n === 0 ? g.park : `${g.park} · ESC PARKS`
    r.check(`rung ${g.n + 1}: the lobby reads the branch the card rides`,
        lobby.park === parkWant, `"${lobby.park}" want "${parkWant}"`)
    if (g.n === 5 || g.n === 8) {
        r.check(`rung ${g.n + 1}: the lobby line wears the crown (#5697 + #7814 — a capstone reads as picking THE moment)`,
            lobby.final.includes('👑') && lobby.final.includes(g.name), `"${lobby.final}"`)
    }
    if (g.n === 6 || g.n === 7) {
        // #8219 — the crown moved again: rungs 7 and 8's lobby lines are plain
        // rungs now (the branch's crown rides its last card)
        r.check(`rung ${g.n + 1}: the lobby line wears no crown (#8219 — the branch's crown moved to its last card)`,
            lobby.final === '', `"${lobby.final}"`)
    }
    await page.keyboard.press('Space')
    const dropped = await waitOr(page, () => window.__grindTest.state().screen === 'play', null, 15000)
    r.check(`rung ${g.n + 1}: Space drops into the picked rung`, dropped === true, `screen=${dropped}`)
    if (dropped !== true) { await page.close(); continue }
    const st = await page.evaluate(() => window.__grindTest.state())
    r.check(`rung ${g.n + 1}: the run rides the picked rung`, st.stage === g.n, `stage=${st.stage}`)
    // the in-play chip wears the rung's own name — the TOP rung (the ladder's
    // end — the district's second card, #8095) wears the 👑 in pure gold;
    // PLAZA's capstone and the branch's FIRST card keep plain-rung chips now
    const chipWant = g.n === 8 ? '👑 STAGE 9/9 · BOWL' : `STAGE ${g.n + 1}/9 · ${g.short}`
    const chipGot = await waitOr(page,
        (w) => { const el = document.querySelector('[data-q="stage-chip"]'); return (el?.textContent || '') === w ? el.textContent : null },
        chipWant, 5000)
    r.check(`rung ${g.n + 1}: the stage chip wears the rung's face`, chipGot === chipWant, `got "${chipGot}" want "${chipWant}"`)
    if (g.n === 8) {
        const gold = await page.evaluate(() => getComputedStyle(document.querySelector('[data-q="stage-chip"]')).color)
        r.check('rung 9: the chip wears pure gold (#8219 — the ladder\'s end card no longer looks like a plain rung)',
            gold === 'rgb(255, 215, 0)', gold)
    }
    // close the tour through the REAL gate
    let wire = null
    if (g.wire) {
        // The landing-context gates (rung 1's ROOF MEGA, rung 8's CANAL
        // FLIGHT) can't ride the teleport — it cannot carry air — so the
        // launch rides the resume wire (the snapshot wire's own law: a
        // mid-launch pack IS a paused-then-resumed run). The apex is real
        // physics; the gate closes on the real end-of-land chalCheck.
        wire = await page.evaluate((launch) => {
            const p = window.__grindTest.snapshot()
            Object.assign(p.sim, {
                ...launch,
                grind: null, stall: null, manual: null,
                specialT: 0, grindCd: 0, manualT: 0, chal: 2,
            })
            window.__grindTest.restore(p)
            const s = window.__grindTest.state()
            return { x: s.x, z: s.z, air: s.air, vy: s.vy }
        }, g.launch)
    } else {
        await page.evaluate((seed) => window.__grindTest.teleport(seed), g.seed)
    }
    const cleared = await waitOr(page, () => window.__grindTest.state().stageClear === true, null, 8000)
    r.check(`rung ${g.n + 1}: the real gate law crowns the tour`, cleared === true,
        `stageClear=${cleared}${wire ? ` wire=${JSON.stringify(wire)}` : ''}`)
    // the cleared chip turns green and drops the "/8" — the run's fact
    const chipCleared = g.n === 7 ? '👑 STAGE 8 ✓ ROOFS' : `STAGE ${g.n + 1} ✓ ${g.short}`
    const chipDone = await waitOr(page,
        (w) => { const el = document.querySelector('[data-q="stage-chip"]'); return (el?.textContent || '') === w ? el.textContent : null },
        chipCleared, 5000)
    r.check(`rung ${g.n + 1}: the cleared chip tells the run's fact`, chipDone === chipCleared, `got "${chipDone}" want "${chipCleared}"`)
    // the ceremony's face (#5697) — the crown card answers the crown, live play only
    const card = await waitOr(page, () => {
        const el = document.querySelector('[data-q="crown-card"]')
        if (!el || parseFloat(getComputedStyle(el).opacity) <= 0.5) return null
        return { title: el.querySelector('[data-q="crown-title"]')?.textContent || '', sub: el.querySelector('[data-q="crown-sub"]')?.textContent || '' }
    }, null, 5000)
    const titleWant = g.n === 7 ? '★ THE PARK IS YOURS ★' : `RUNG ${g.n + 1} CLEARED — ${g.name} ✓`
    r.check(`rung ${g.n + 1}: the crown card names the crown (#5697)`,
        !!card && card.title === titleWant, card ? `"${card.title}"` : '(no card)')
    if (g.n === 7) {
        r.check('rung 8: the capstone card speaks the finale (#8095 — the ceremony speaks for the whole ladder)',
            !!card && card.sub === 'EVERY RUNG CROWNED · THE LADDER IS YOURS', card ? `"${card.sub}"` : '(no card)')
    }
    if (g.n === 6) {
        // #8095 — the crown moved on: THE DOCKS LINE's ceremony names the
        // unlock it opens, and the unlock is the district's second card.
        r.check('rung 7: THE DOCKS LINE names the unlock it opens (#8095 — the crown moved to the branch\'s last card)',
            !!card && card.sub === 'DOCKS TOUR · THE ROOF LINE UNLOCKED', card ? `"${card.sub}"` : '(no card)')
    }
    if (g.n === 5) {
        // PLAZA's capstone answers the crown and names the branch it opens
        r.check('rung 6: PLAZA\'s capstone names the unlock it opens (#7814)',
            !!card && card.sub === 'CARD TOUR · THE DOCKS LINE UNLOCKED', card ? `"${card.sub}"` : '(no card)')
    }
    // the shelf remembers: a crown raises the next rung; the ladder's end stamps done
    const store = await page.evaluate(() => {
        try { return JSON.parse(window.localStorage.getItem('grindcity.stages.v1')) } catch { return null }
    })
    r.check(`rung ${g.n + 1}: the shelf remembers the climb`,
        !!store && store.v === 1 && store.unlocked === Math.min(g.n + 1, 7) && store.done === (g.n === 7),
        JSON.stringify(store))
    r.check(`rung ${g.n + 1}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

// ── #7814 slice 1 — the ESC round trip: the ladder tier answers ESC with
// the park hub, the hub rides back down with Space, and the seat is kept.
{
    const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => { window.localStorage.setItem('grindcity.stages.v1', JSON.stringify({ v: 1, unlocked: 2, done: false })) })
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    try { await page.waitForFunction(() => !!document.querySelector('[data-q="park-select"]'), { timeout: 5000 }) } catch { /* reported below */ }
    await page.keyboard.press('Space'); await page.waitForTimeout(80)   // hub → PLAZA ladder, seated at its top rung
    const tier = await page.evaluate(() => ({
        hub: !!document.querySelector('[data-q="park-select"]'),
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
    }))
    r.check('the descent seats the ladder tier at the park\'s top rung',
        !tier.hub && tier.line.includes('STAGE 3/8 · MIDNIGHT MEGA'), JSON.stringify(tier))
    await page.keyboard.press('Escape'); await page.waitForTimeout(80)
    const back = await page.evaluate(() => ({
        hub: document.querySelector('[data-q="park-select"]')?.textContent || '',
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
    }))
    r.check('ESC answers the ladder tier with the park hub',
        back.hub.includes('CHOOSE YOUR PARK') && back.line === '', JSON.stringify(back))
    await page.keyboard.press('Space'); await page.waitForTimeout(80)
    const again = await page.evaluate(() => document.querySelector('[data-q="stage-select"]')?.textContent || '')
    r.check('Space rides back down — the seat is kept',
        again.includes('STAGE 3/8 · MIDNIGHT MEGA'), `"${again}"`)
    r.check('the hub round trip: zero page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

r.exit(browser)
