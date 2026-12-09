// #4583 stage C leg — the LEASE truth on the live page (slice 80):
// the three leases card their word, and FOOT's chip honestly lights
// K moved because home slid down the lip row while FOOT keeps the point.
// #5697 ladder leg — the browser proof where the sim proof already is
// (grindcheck's #3941 blocks): all six rungs replay the lobby ladder with
// REAL keys — a seeded shelf, ArrowUp selection, the real Space drop-in —
// wear their own chip face, then close the tour through the REAL gate.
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

// ── #5697 the LADDER leg — all six rungs, real keys, real gates ────────────
// The shelf is seeded per rung (unlocked = this rung's index, the highest
// crowned), so the lobby's ↑/↓ rotation (top = unlocked) offers exactly the
// rungs up to this one and ArrowUp ×n climbs to it. Space is the real
// drop-in; the chip and the lobby line are read from the DOM; the crown
// closes through the sim's own gate law; the shelf write is read back.
const RUNGS = [
    { n: 0, name: 'DOWNTOWN PLAZA', short: 'PLAZA', wire: true },                                  // roofMega — the resume wire carries the launch
    { n: 1, name: 'SUNSET BASIN', short: 'BASIN', seed: { chal: 2, railGrabCnt: 1 } },              // HOLD THE LINE · RAIL GRAB
    { n: 2, name: 'MIDNIGHT MEGA', short: 'MEGA', seed: { chal: 2, megaCnt: 2 } },                  // DOUBLE DECKER · MEGA ×2
    { n: 3, name: 'RUSH HOUR', short: 'RUSH', seed: { chal: 2, railGrabCnt: 2 } },                  // GRAB ×2
    { n: 4, name: 'OVERTIME', short: 'OVERTIME', seed: { chal: 2, megaCnt: 3 } },                   // TRIPLE DECKER · MEGA ×3
    { n: 5, name: 'THE FINAL CARD', short: 'CARD', seed: { chal: 2, spotDone: true } },             // THE SENTENCE · SPOT LINE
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
    // REAL keys: the arrows climb the shelf, Space drops in (skip law — the
    // arrows keep their usual job on the attract, the tour swallows nothing)
    for (let k = 0; k < g.n; k++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(50) }
    // the lobby line names the rung — and the top rung wears the crown's face
    const lobby = await page.evaluate(() => ({
        line: document.querySelector('[data-q="stage-select"]')?.textContent || '',
        final: document.querySelector('[data-q="stage-final"]')?.textContent || '',
    }))
    r.check(`rung ${g.n + 1}: the lobby line names the rung`,
        lobby.line.includes(`STAGE ${g.n + 1}/6 · ${g.name}`), `"${lobby.line}"`)
    if (g.n === 5) {
        r.check('rung 6: the lobby line wears the crown (#5697 — picking THE card reads as picking THE moment)',
            lobby.final.includes('👑') && lobby.final.includes('THE FINAL CARD'), `"${lobby.final}"`)
    }
    await page.keyboard.press('Space')
    const dropped = await waitOr(page, () => window.__grindTest.state().screen === 'play', null, 15000)
    r.check(`rung ${g.n + 1}: Space drops into the picked rung`, dropped === true, `screen=${dropped}`)
    if (dropped !== true) { await page.close(); continue }
    const st = await page.evaluate(() => window.__grindTest.state())
    r.check(`rung ${g.n + 1}: the run rides the picked rung`, st.stage === g.n, `stage=${st.stage}`)
    // the in-play chip wears the rung's own name — rung 6 the 👑 in pure gold
    const chipWant = g.n === 5 ? '👑 STAGE 6/6 · CARD' : `STAGE ${g.n + 1}/6 · ${g.short}`
    const chipGot = await waitOr(page,
        (w) => { const el = document.querySelector('[data-q="stage-chip"]'); return (el?.textContent || '') === w ? el.textContent : null },
        chipWant, 5000)
    r.check(`rung ${g.n + 1}: the stage chip wears the rung's face`, chipGot === chipWant, `got "${chipGot}" want "${chipWant}"`)
    if (g.n === 5) {
        const gold = await page.evaluate(() => getComputedStyle(document.querySelector('[data-q="stage-chip"]')).color)
        r.check('rung 6: the chip wears pure gold (#5697 — the hardest card no longer looks like the easiest)',
            gold === 'rgb(255, 215, 0)', gold)
    }
    // close the tour through the REAL gate
    let wire = null
    if (g.wire) {
        // rung 1's ROOF MEGA is a landing-context gate — the teleport can't
        // carry air, so the launch rides the resume wire (the snapshot wire's
        // own law: a mid-launch pack IS a paused-then-resumed run). The apex
        // is real physics: vy 7.3 rises ≈2.7 m over the 1.90 MEGA_RISE.
        wire = await page.evaluate(() => {
            const p = window.__grindTest.snapshot()
            Object.assign(p.sim, {
                x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, airVXZ: 10,
                air: true, vy: 7.3, launchY: 0, airTop: 0,
                airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 },
                grind: null, stall: null, manual: null,
                specialT: 0, grindCd: 0, manualT: 0, chal: 2,
            })
            window.__grindTest.restore(p)
            const s = window.__grindTest.state()
            return { x: s.x, z: s.z, air: s.air, vy: s.vy }
        })
    } else {
        await page.evaluate((seed) => window.__grindTest.teleport(seed), g.seed)
    }
    const cleared = await waitOr(page, () => window.__grindTest.state().stageClear === true, null, 8000)
    r.check(`rung ${g.n + 1}: the real gate law crowns the tour`, cleared === true,
        `stageClear=${cleared}${wire ? ` wire=${JSON.stringify(wire)}` : ''}`)
    // the cleared chip turns green and drops the "/6" — the run's fact
    const chipCleared = g.n === 5 ? '👑 STAGE 6 ✓ CARD' : `STAGE ${g.n + 1} ✓ ${g.short}`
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
    const titleWant = g.n === 5 ? '★ THE PARK IS YOURS ★' : `RUNG ${g.n + 1} CLEARED — ${g.name} ✓`
    r.check(`rung ${g.n + 1}: the crown card names the crown (#5697)`,
        !!card && card.title === titleWant, card ? `"${card.title}"` : '(no card)')
    if (g.n === 5) {
        r.check('rung 6: the capstone card speaks the finale', !!card && card.sub === 'THE FINAL CARD IS YOURS · EVERY RUNG CROWNED', card ? `"${card.sub}"` : '(no card)')
    }
    // the shelf remembers: a crown raises the next rung; the capstone stamps done
    const store = await page.evaluate(() => {
        try { return JSON.parse(window.localStorage.getItem('grindcity.stages.v1')) } catch { return null }
    })
    r.check(`rung ${g.n + 1}: the shelf remembers the climb`,
        !!store && store.v === 1 && store.unlocked === Math.min(g.n + 1, 5) && store.done === (g.n === 5),
        JSON.stringify(store))
    r.check(`rung ${g.n + 1}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

r.exit(browser)
