// grindspeedface — #3941 slice 158: THE SPEED CHIP GETS ITS FACE, PROVEN ON
// THE PAGE. grindcheck pins the wiring headlessly (the write targets the
// mounted play chip, the dead wire stays dead, replay keeps its own element,
// the flash self-clears); this drives the LIVE cabinet in two legs.
// LEG 1 (attract, NO KEYS AT ALL): the untouched page carries NO speed chip by
// structure — speed-play mounts inside the play gate alone, speed-chip inside
// the replay gate alone, so the rung flash cannot bleed into the lobby.
// LEG 2 (play, REAL KEYS): a real tap starts the run, the board seats on the
// flat plaza (grindmanspin's staging), ollies, lands and commits a manual
// inside the landing grace, holds the steer through the 360 boundary and
// banks — the rung pays its speed and the gold chip wears the sim's own
// granted delta (`SPEED +k`, the rungflow byte the event arm built, never a
// recomputed number), idle before the grant and retired ~1 s after it
// (rungFlashT's 1.0 s breath) while the board keeps riding. The number is
// graded against the law-side gift of the OBSERVED rung (the last wire name
// before the bank tick — floor(|rot|/180) half-turns), unclamped from a 6 m/s
// seating so the ceiling cannot bite.
// Doctrine from slice 37 (grindmanspin): headless DOM keys can die mid-suite —
// verify each press landed on the wire; if DOM keys drop, fall back to
// __grindTest.press/release (same keysRef) and say so.
// Advisory: only the CI `static` job blocks merges.
// Run: npm run grindspeedface (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindspeedface')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// ── LEG 1 — the lobby carries no face by structure ──
{
    const lobby = await page.evaluate(() => ({
        screen: window.__grindTest.state().screen,
        play: !!document.querySelector('[data-q="speed-play"]'),
        replay: !!document.querySelector('[data-q="speed-chip"]'),
    }))
    r.check('the attract lobby carries no speed chip by structure (#3941 slice 158) — on the untouched ?seed=7 page NEITHER speed chip is mounted (the play gate owns speed-play alone, the replay gate owns speed-chip alone — the MOUNT is the gate), so the rung flash cannot bleed into the lobby no matter what the wire pays',
        lobby.screen !== 'play' && !lobby.play && !lobby.replay,
        `screen=${lobby.screen} play=${lobby.play} replay=${lobby.replay}`)
}

// ── LEG 2 — the rung lights the face (real keys) ──
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('a real tap starts the run the chip lives on (#3941 slice 158)', true)

// seat on the flat plaza (grindmanspin's staging): the sampler rides the whole
// drive — the wire (speed, manual, live name) and the DOM face (text + inline
// opacity), wall-stamped. Waits are world-state conditions, never setTimeout.
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
await page.evaluate(() => window.__grindTest.teleport({ x: 10, z: -14, y: 0, heading: 0, speed: 6, vy: 0 }))
await page.waitForTimeout(350)
await page.evaluate(() => {
    window.__sf = []
    window.__si = setInterval(() => {
        const s = window.__grindTest.state()
        if (!s) return
        const el = document.querySelector('[data-q="speed-play"]')
        window.__sf.push({ sp: s.speed || 0, mn: s.manual ? s.manualName : null, man: !!s.manual, txt: el ? el.textContent : null, op: el ? el.style.opacity : null, t: Date.now() })
    }, 16)
})

let domAlive = true
const key = async (code, down) => {
    if (domAlive) { if (down) await page.keyboard.down(code); else await page.keyboard.up(code) }
    else await page.evaluate((c, d) => { if (d) window.__grindTest.press(c); else window.__grindTest.release(c) }, code, down)
}

// ollie → land → grace-window commit (the slice-38 manual, real keys)
await key('Space', true)
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await key('Space', false)
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
await key('Space', true)
let started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 }).then(() => true).catch(() => false)
if (!started && domAlive) {          // DOM keys died (slice-37 lesson) — same keysRef fallback
    domAlive = false
    await key('Space', false).catch(() => {})
    await page.evaluate(() => window.__grindTest.press('Space'))
    started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 }).then(() => true).catch(() => false)
}
// hold the steer: the spin arms at t > 0.35 and the boundary asks again at
// 360 — bank once the wire reads MANUAL 360 AND the sampler has HEARD it
// (n = 2; from a 6 m/s seating the grant is unclamped, the ceiling cannot
// bite). The second wait is the sampling race the debug timeline proved:
// the 360 cross and the release can fall inside ONE 16 ms gap, so grading
// "the last name before the bank" must wait for the SAMPLER's own record —
// not the rAF wire — or it reads the tier below (MANUAL 180) while the chip
// honestly wears the tier above (SPEED +1.20).
await key('ArrowRight', true)
const grew = await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.manual && s.manualName === 'MANUAL 360' }, null, { timeout: 3000 }).then(() => true).catch(() => false)
const tierHeard = await page.waitForFunction(() => window.__sf.some((q) => q.mn === 'MANUAL 360'), null, { timeout: 3000 }).then(() => true).catch(() => false)
await key('Space', false)            // bank — the rung pays
await key('ArrowRight', false)
const banked = await page.waitForFunction(() => !window.__grindTest.state().manual, null, { timeout: 2000 }).then(() => true).catch(() => false)
await page.waitForTimeout(2200)      // ride past the flash's 1.0 s breath
const sf = await page.evaluate(() => { clearInterval(window.__si); return window.__sf })

{
    // the bank tick: manual true → false on the wire. The last name before it
    // is the n the sim paid; the chip must wear THAT grant, and only that.
    const bankI = sf.findIndex((p, i) => i > 0 && sf[i - 1].man && !p.man)
    const preS = bankI > 0 ? sf.slice(0, bankI) : []
    const bankT = bankI > 0 ? sf[bankI].t : 0
    const lastName = bankI > 0 ? [...preS].reverse().find((p) => p.mn)?.mn : null
    const nObs = lastName && lastName.startsWith('MANUAL ') ? Number(lastName.split(' ')[1]) / 180 : 0
    const gift = Math.min(2.2, 1.2 + 0.5 * (nObs - 2))          // law-side, RUNG_FLOW_*
    const want = `SPEED +${gift.toFixed(2)}`
    const onS = sf.filter((q) => q.t >= bankT + 40 && q.t <= bankT + 800)
    const offS = sf.filter((q) => q.t >= bankT + 1300 && q.t <= bankT + 1700)
    // the chip wears the event's word through the ON window — the SAME number
    // on every sample (the timer holds one text), lit (inline opacity > 0).
    const wears = onS.length > 10 && onS.every((q) => q.txt === want && Number(q.op) > 0)
    // the pre-grant silence: idle text, idle opacity — the chip is born from
    // the byte alone (LEG 1 is the lobby's structural proof; this is the run's).
    const preQuiet = preS.length > 60 && preS.every((q) => q.txt === '' && (q.op === '0' || q.op === 0))
    // the clock retires it: ~1.3-1.7 s after the bank the breath is OVER —
    // text cleared AND opacity back to 0 (the pair self-clears together).
    const retired = offS.length >= 5 && offS.every((q) => q.txt === '' && (q.op === '0' || q.op === 0))
    // corroboration: the wire's roll jumped by the grant across the bank tick
    // (adjacent samples, the tick's own friction the only honest slack).
    const spJump = bankI > 0 ? Math.round((sf[bankI].sp - sf[bankI - 1].sp) * 100) / 100 : 0
    const jumpOk = spJump >= gift - 0.25 && spJump <= gift + 0.05

    r.check(`a real-key rung lights the gold chip with the sim's OWN grant (#3941 slice 158) — the drive banked ${lastName || '?'} (n = ${nObs}; the law-side gift of n is min(2.2, 1.2 + 0.5·(n−2)) = ${gift.toFixed(2)}, unclamped from the 6 m/s seating), the chip wore EXACTLY "${want}" on every sample of the +40–800 ms window (${onS.length} samples, lit), idle before the grant (${preS.length} silent samples), the wire's roll jumped +${spJump} m/s across the bank tick (the grant, friction the only slack), and the clock retired the face 1.3–1.7 s after the bank — text cleared AND opacity 0 (${offS.length} samples)`,
        started && grew && tierHeard && banked && nObs >= 2 && wears && preQuiet && retired && jumpOk,
        `domAlive=${domAlive} started=${started} grew=${grew} tierHeard=${tierHeard} banked=${banked} name=${lastName} n=${nObs} want=${want} on=${onS.length} wears=${wears} preQuiet=${preQuiet} retired=${retired} spJump=${spJump} jumpOk=${jumpOk}`)
}

r.check('the live page threw no errors across the lobby and the kicked rung', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)