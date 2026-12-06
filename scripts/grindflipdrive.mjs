// grindflipdrive — #3941 slice 43: TWICE THE FLIP, PROVEN WITH REAL KEYS.
// The Node laws pin the completion law in the sim; this leg proves the page:
// a tapped B pops one turn and the wire never asks again; B held CONTINUOUSLY
// from the kick grows the demand live to 2 turns — the HUD speaks `720!` while
// the air still holds — and the same flat pop lands CLEAN with Double Flip in
// the bank. Releasing before the catch kills the ask for the whole air (a late
// re-press is dead). Zero page errors — slice-35/36 browser doctrine: assert
// what the rider asked for on the state wire, not on pixel guesses.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindflipdrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

const st = () => page.evaluate(() => window.__grindTest.state())
const grounded = () => page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
const FLAT = { x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0 }

// tap to start: a real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) TAP — press B mid-pop and release: one turn is the whole ask. The wire
//        never grows a second demand, and the landing rides clean.
await grounded()
await page.evaluate((p) => window.__grindTest.teleport(p), FLAT)
await page.waitForTimeout(400)
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')
await page.keyboard.down('KeyB')
await page.waitForFunction(() => window.__grindTest.state().airFlip, null, { timeout: 1200 })
await page.keyboard.up('KeyB')
// the ask is silent — read = commit (#5007 item 1): mid-air, before the pay,
// the callout must NOT speak the name; the press never earns a word.
await page.waitForTimeout(150)
const askSilent = await page.evaluate(() => {
    const el = document.querySelector('[data-q="callout"]')
    return !el || !(el.textContent === 'KICKFLIP!' && parseFloat(el.style.opacity || '0') > 0)
})
let tapGrew = false
try { await page.waitForFunction(() => window.__grindTest.state().airFlipTurns >= 2, null, { timeout: 900 }); tapGrew = true } catch { /* expected */ }
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
// THE NAME — the wire paid trick:Kickflip: at speed 6 (the flipDir stamp,
// slice 119); the callout must SHOUT it while it burns (#5007 item 1).
const shouted = await page.waitForFunction(() => {
    const el = document.querySelector('[data-q="callout"]')
    return !!el && el.textContent === 'KICKFLIP!' && parseFloat(el.style.opacity || '0') > 0
}, null, { timeout: 1500 }).then(() => true).catch(() => false)
const tapPhase = (await st()).phase
r.check('tap flips once — a released B never grows the demand past one turn and the landing stays clean',
    !tapGrew && tapPhase === 'play', `grew=${tapGrew} phase=${tapPhase}`)
r.check('the paid flick shouts its name — the callout says KICKFLIP! the moment the wire pays it, and the ask stayed silent before the pay (read = commit, never the press)',
    shouted && askSilent, `shouted=${shouted} askSilent=${askSilent}`)

// ── 2) HOLD — B continuous from the kick: the wire grows 1→2 at the catch,
//        the HUD says 720! while the air still holds, and the pop is long
//        enough to LAND it: Double Flip banks with a clean phase.
await grounded()
await page.evaluate((p) => window.__grindTest.teleport(p), FLAT)
await page.waitForTimeout(400)
const before = await st()
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')
await page.keyboard.down('KeyB')       // held from the kick through BOTH catches
let grew2 = false, voiced = false
try {
    await page.waitForFunction(() => window.__grindTest.state().airFlipTurns === 2, null, { timeout: 1500 })
    grew2 = true
} catch { /* recorded below */ }
try {
    await page.waitForFunction(() => document.body.innerText.includes('720!'), null, { timeout: 1200 })
    voiced = true
} catch { /* recorded below */ }
await page.waitForFunction(() => !window.__grindTest.state().air || window.__grindTest.state().phase !== 'play', null, { timeout: 4000 })
// THE DOUBLE'S NAME — the held pop at speed 6 stamps flipDir:1, flipName
// prefixes Double; the callout shouts it at the pay (#5007 item 1).
const shoutedD = await page.waitForFunction(() => {
    const el = document.querySelector('[data-q="callout"]')
    return !!el && el.textContent === 'DOUBLE KICKFLIP!' && parseFloat(el.style.opacity || '0') > 0
}, null, { timeout: 1500 }).then(() => true).catch(() => false)
await page.keyboard.up('KeyB')
// the chain banks on its clock (chainClean + ~0.6 s), not at touchdown —
// wait for the money to reach the wire before judging.
let banked = false
try {
    await page.waitForFunction((b) => window.__grindTest.state().score > b.score, before, { timeout: 3000 })
    banked = true
} catch { /* recorded below */ }
const landed = await st()
r.check('hold asks — the demand grows 1→2 mid-air and the HUD says 720! while the air still holds',
    grew2 && voiced, `grew=${grew2} voiced=${voiced}`)
r.check('the double lands — same flat pop rides clean (phase play) and banks its money on the wire',
    landed.phase === 'play' && banked && landed.score > before.score + 100,
    `phase=${landed.phase} score=${before.score}->${landed.score} banked=${banked}`)
r.check('the paid double shouts its name — DOUBLE KICKFLIP! on the callout the moment the wire pays it', shoutedD)

// ── 3) RELEASE-KILL — let B up before the catch, press it again mid-second:
//        the ask died with the release (slice 38's kill law at flip
//        granularity) — the wire stays a single and the air lands paid.
await grounded()
await page.evaluate((p) => window.__grindTest.teleport(p), FLAT)
await page.waitForTimeout(400)
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')
await page.keyboard.down('KeyB')
await page.waitForFunction(() => window.__grindTest.state().airFlip, null, { timeout: 1200 })
await page.keyboard.up('KeyB')
await page.waitForTimeout(250)          // past the release, still mid-air
await page.keyboard.down('KeyB')       // the re-press — dead by law
let killGrew = false
try { await page.waitForFunction(() => window.__grindTest.state().airFlipTurns >= 2, null, { timeout: 900 }); killGrew = true } catch { /* expected */ }
await page.keyboard.up('KeyB')
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
const killPhase = (await st()).phase
r.check('release kills the hold — re-pressing B later never revives the double; the air lands as a paid single',
    !killGrew && killPhase === 'play', `grew=${killGrew} phase=${killPhase}`)

// die and restart — the slice sits inside the full loop
await page.evaluate(() => window.__dbg.act('bail'))
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 6000 }).catch(() => {})
const afterBail = await st()
r.check('a bail recovers onto the plaza (phase back to play)', afterBail.phase === 'play', `phase=${afterBail.phase}`)
await page.evaluate(() => window.__grindTest.start())
const fresh = await st()
r.check('restart lands a fresh run (clock back to 2:00)', Math.abs(fresh.timeLeft - 120) < 1, `t=${fresh.timeLeft}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
