// grindsimmer — THE SIMMER SIMMERS ON SCREEN, PROVEN ON THE PAGE (#3941 slice 153).
// grindcheck pins the kitchens headlessly; this drives the LIVE cabinet through
// two DWELL-TIMED legs on the same armed seat (armTell deckedge @ bal 0.9 —
// the tell stands at 82, the dare opens at 328): the SHORT ollie fires at
// wire dwell 0.25 — the exit sizzle lands inside the FREE half-second, so the
// kiss pays NO premium: the wire never leaves 328, the chip shouts
// `DARE +328` in seal gold (slice 157: at/over the pay floor 160 the paid
// purse shouts its number — the simmer ladder stops whispering), the settle
// pays EXACTLY 328
// and the flash names the kitchen `+328 · RAIL` — slice 156: with the kick
// lit the same voice dresses as `+328 · KICK +2.18 · RAIL` (the kitchen
// keeps its name; the kick speaks between the money and the name). The LONG
// ollie fires at
// dwell 3.1 — the chip already shouts `DARE +428` (slice 157: the paid form
// owns the chip at/over 160 — the CAPPED seal rides the wire, not the chip) —
// the exit sizzle is capped, the settle pays EXACTLY 428, the flash again
// names RAIL. After each pop the in-page sampler owns the QUIET controller:
// the re-latched second grind is steered by the signed wire bal (±0.1 deadband
// — tell under TELL_WARN 40, never a feed, never a bail) so it rides to the
// rail end quiet and the dare outlives the air. The score moves by the byte
// ALONE (read = commit — the chain folds earlier, not at the dare tick).
// Advisory: only the CI `static` job blocks merges.
// Run: npm run grindsimmer (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindsimmer')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
r.check('a real tap starts a run (the simmer rides a live board)', await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }))

// the law-side simmer ladder, hardcoded HERE (the same table grindcheck grades
// against): 0.5 s free, +40/s, cap 3.0 s → +100. Float-exact by construction
// (0.5/2.5/3.0/40 are binary-exact; the sim's own formula is this one).
const lawSimmer = (sz) => Math.max(0, Math.min(sz || 0, 3.0) - 0.5) * 40

// one dwell-timed leg: seat the board, then the in-page sampler owns the WHOLE
// ride — the ollie at the dwell trigger (Space held two samples: one edge, no
// repeat), the quiet steer after it ONLY (while the second grind stands), the
// chip/flash DOM sightings every sample. Waits are world-state conditions,
// never setTimeout; the timeouts are generous ceilings for software rendering.
const leg = async (trig, byte, chipTxt, chipCol, flashTxt) => {
    await page.waitForFunction(() => {
        const s = window.__grindTest.state()
        return s && s.screen === 'play' && s.wreck === 0 && !s.grinding && !s.stall
    }, { timeout: 30000 })
    const armed = await page.evaluate(() => window.__grindTest.armTell('deckedge', 0.9))
    if (!armed) { r.check(`armTell(deckedge, 0.9) seated the live board (dwell ${trig} leg)`, false, 'armTell refused'); return null }
    await page.evaluate((trig) => {
        const gt = window.__grindTest
        window.__sm = { samples: [], chips: [], flashes: [], phase: 'ride', hold: 0, cashed: false }
        window.__si = setInterval(() => {
            const s = gt.state()
            if (!s) return
            const m = window.__sm
            m.samples.push({ d: s.dare || 0, dw: s.dareDwell || 0, sm: s.dareSimmer || 0, src: s.dareSrc || '', rt: s.riskTell || 0, bal: s.grindBal || 0, g: !!s.grinding, sc: s.score })
            const chipEl = document.querySelector('[data-q="simmer-chip"]')
            if (chipEl && Number(chipEl.style.opacity) > 0.5) m.chips.push({ txt: chipEl.textContent, col: chipEl.style.color })
            const flEl = document.querySelector('[data-q="flash"]')
            if (flEl && flEl.textContent && Number(flEl.style.opacity) > 0.05) m.flashes.push({ txt: flEl.textContent, col: flEl.style.color })
            // the controller: ollie at the trigger, then the quiet steer —
            // AFTER the pop ONLY, and only while the second grind stands.
            if (m.phase === 'ride') {
                if ((s.dareDwell || 0) >= trig) { gt.press('Space'); m.phase = 'press'; m.hold = 0 }
            } else if (m.phase === 'press') {
                m.hold++
                if (m.hold >= 2) { gt.release('Space'); m.phase = 'quiet' }
            } else if (m.phase === 'quiet') {
                if (s.dare === 0) { m.cashed = true; gt.release('ArrowLeft'); gt.release('ArrowRight') }
                else if (s.grinding) {
                    const b = s.grindBal || 0
                    if (b > 0.1) { gt.press('ArrowLeft'); gt.release('ArrowRight') }
                    else if (b < -0.1) { gt.press('ArrowRight'); gt.release('ArrowLeft') }
                    else { gt.release('ArrowLeft'); gt.release('ArrowRight') }
                }
            }
        }, 16)
    }, trig)
    // the cash: the wire's purse dies (>0 → 0) exactly when the feet pay.
    let settled = false
    try {
        await page.waitForFunction(() => {
            const p = window.__sm.samples
            return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
        }, { timeout: 60000 })
        settled = true
    } catch { /* report through samples */ }
    await page.waitForTimeout(1600)   // let the flash speak its name (1.2 s window) and fade
    const out = await page.evaluate(() => {
        clearInterval(window.__si)
        window.__grindTest.release('ArrowLeft'); window.__grindTest.release('ArrowRight'); window.__grindTest.release('Space')
        return window.__sm
    })
    return { out, settled, trig, byte, chipTxt, chipCol, flashTxt }
}

// the DOM normalizes hex colors to rgb() on read-back — grade against that.
const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})` }

// grade one leg: the byte EXACT (score moves by it alone), the wire's voice
// (RAIL dominant on every armed sample — the stall kitchen never lit), the
// chip's live ladder (sm === the law's ladder of the wire's own dwell), the
// leg's signature shape (SHORT never leaves 328; LONG counts to the cap),
// and the DOM: the chip sighting and the flash's name.
const grade = (res) => {
    if (!res) return
    const { out, settled, trig, byte, chipTxt, chipCol, flashTxt } = res
    const armed = out.samples.filter((p) => p.d > 0)
    const payI = out.samples.findIndex((p, i) => i > 0 && out.samples[i - 1].d > 0 && p.d === 0)
    const jump = payI > 0 ? out.samples[payI].sc - out.samples[payI - 1].sc : 0
    const lastW = armed.length ? armed[armed.length - 1].d : 0
    const srcOk = armed.length > 0 && armed.every((p) => p.src === 'RAIL')
    const smOk = armed.every((p) => p.sm === lawSimmer(p.dw))
    const shortShape = armed.every((p) => p.d === 328)               // the FREE window holds: the kiss pays no premium
    const longShape = armed.every((p, i) => i === 0 || p.d >= armed[i - 1].d) && armed.every((p) => p.d <= 428) && lastW === 428
    const chipOk = out.chips.some((c) => c.txt === chipTxt && c.col === toRgb(chipCol))
    // #3941 slice 156 — the kick's suffix rides the green third while it lives:
    // the kitchen keeps its name and its tail slot, the kick speaks between the
    // money and the name (`+328 · KICK +2.18 · RAIL`). Both voices pass — the
    // gift's own law is grindkick's to pin; the kitchen's NAME is the claim here.
    const kitchenSrc = flashTxt.split(' · ')[1]
    const kickDressed = new RegExp(`^\\+${byte} · KICK \\+\\d+\\.\\d+ · ${kitchenSrc}$`)
    const flashOk = out.flashes.some((f) => f.txt === flashTxt || kickDressed.test(f.txt))
    r.check(`${trig < 1 ? 'SHORT' : 'LONG'} leg — dwell ${trig} ollies the armed seat and the page pays + read = commit: ${armed.length} armed wire samples, the voice RAIL on EVERY one (the stall kitchen never lit), the chip's premium === the law's ladder of the wire's own dwell on every sample, the settle tick moving the score by EXACTLY the byte (+${jump}; the chain folded earlier, not here), the chip sighting \`${chipTxt}\` in ${chipCol} and the flash naming the kitchen \`${flashTxt}\` (slice 156: bare, or dressed with the kick's suffix between money and name)`,
        settled && out.cashed && armed.length > 200 && jump === byte && jump === lastW && srcOk && smOk
        && (trig < 1 ? shortShape : longShape) && chipOk && flashOk,
        `settled=${settled} cashed=${out.cashed} armed=${armed.length} jump=${jump} lastW=${lastW} srcOk=${srcOk} smOk=${smOk} shape=${trig < 1 ? shortShape : longShape} chipOk=${chipOk} (${out.chips.length} chip samples${out.chips.length ? `, last="${out.chips[out.chips.length - 1].txt}"` : ''}) flashOk=${flashOk} ${out.flashes.length ? `flash="${out.flashes[out.flashes.length - 1].txt}"` : 'no flash'}`)
}

grade(await leg(0.25, 328, 'DARE +328', '#ffd166', '+328 · RAIL'))
grade(await leg(3.1, 428, 'DARE +428', '#ffd166', '+428 · RAIL'))

r.check('the live page threw no errors across both simmer legs', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)