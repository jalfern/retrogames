// grindgrabdrive — #3941 slice 36: NAMED GRABS, PROVEN WITH REAL KEYS.
// The Node laws pin the naming ternary in source and drive it in the sim;
// this leg proves the real page: a direction held through a real Space press
// in the air commits ITS name (state.airGrab), the press tick says the name on
// the HUD msg wire, and the landing pays it into the chain. Then a bail and a
// restart, zero page errors — the slice-35 browser doctrine: assert what the
// rider asked for, and never sample a vy (names stick to the chain, so no
// catch-up-frame lottery here).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindgrabdrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

const st = () => page.evaluate(() => window.__grindTest.state())

// tap to start: any real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

const MODS = [
    ['Method', 'ArrowUp'],
    ['Nosegrab', 'ArrowLeft'],
    ['Melon', 'ArrowRight'],
    ['Indy', null],
]
const seen = []
for (const [want, mod] of MODS) {
    // settled on flat ground, honest speed, off the manual grace
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 6000 })
    await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0 }))
    await page.waitForTimeout(400)
    // pop
    await page.keyboard.down('Space')
    await page.waitForTimeout(160)
    await page.keyboard.up('Space')
    await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
    // reach: modifier first, then the grab — the classics' order
    if (mod) await page.keyboard.down(mod)
    await page.waitForTimeout(160)
    const scoreBefore = await page.evaluate(() => window.__grindTest.state().score)
    await page.keyboard.down('Space')
    let name = null
    try {
        name = await page.waitForFunction(() => window.__grindTest.state().airGrab, null, { timeout: 2500 })
            .then((h) => h.jsonValue())
    } catch { /* recorded below */ }
    // the voice: the HUD msg line prints the name while the air still holds
    // (the expected text rides as an ARG — the predicate is re-evaluated in
    // the page, where script locals do not exist)
    let voiced = false
    try {
        await page.waitForFunction((t) => document.body.innerText.includes(t), `${want.toUpperCase()} GRAB`, { timeout: 1500 })
        voiced = true
    } catch { /* recorded below */ }
    if (mod) await page.keyboard.up(mod)
    await page.keyboard.up('Space')
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    // pay: the chain banks ~1.5–2 s after the last trick (addTrick credits
    // chainPts, score moves at the bank) — poll the bank; this flat line has
    // nothing else to bank, so the rise is the grab's own money.
    let paid = false
    try {
        await page.waitForFunction((before) => window.__grindTest.state().score - before >= 60, scoreBefore, { timeout: 4000 })
        paid = true
    } catch { /* recorded below */ }
    seen.push({ want, got: name, voiced, paid })
    await page.waitForTimeout(250)
}

for (const s of seen) {
    r.check(`real keys: ${s.want} — direction + Space commits, the HUD says it, the chain pays it`,
        s.got === s.want && s.voiced && s.paid, `airGrab=${s.got} voiced=${s.voiced} paid=${s.paid}`)
}

// die and restart — the slice still sits inside the full loop
await page.evaluate(() => window.__dbg.act('bail'))
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 6000 }).catch(() => {})
const afterBail = await st()
r.check('a bail recovers onto the plaza (phase back to play)', afterBail.phase === 'play', `phase=${afterBail.phase}`)
await page.evaluate(() => window.__grindTest.start())
const fresh = await st()
r.check('restart lands a fresh run (clock back to 2:00)', Math.abs(fresh.timeLeft - 120) < 1, `t=${fresh.timeLeft}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
