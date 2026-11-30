// grindmanspin — #3941 slice 38: THE MANUAL SPIN LADDER, PROVEN WITH REAL KEYS.
// The Node laws pin completion-pay + held-steer extension in the sim; this leg
// proves the PAGE: a manual begun from a real landing press, steered and HELD
// through the half-turn boundary, grows its committed target live on the wire
// (manualTarget 180 → 360) and the HUD speaks `360!` while the board is still
// rolling. A tap (steer released before the boundary) completes exactly 180 and
// never asks again; a reverse is a release. Asserting the state wire + the real
// HUD msg element, not pixel guesses (slice-35/36/37 browser doctrine).
// Doctrine from slice 37: headless DOM keys can die mid-suite — verify each
// press landed on the wire; if DOM keys drop, fall back to __grindTest.press/
// release (same keysRef) and say so.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindmanspin')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

const st = () => page.evaluate(() => window.__grindTest.state())
const grounded = () => page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
const hudMsg = () => page.evaluate(() => document.querySelector('[data-q="msg"]')?.textContent || '')
const chip = () => page.evaluate(() => { const el = [...document.querySelectorAll('div,span')].find((d) => /^MANUAL( \d+)? \+\d+$/.test(d.textContent.trim())); return el ? el.textContent.trim() : '' })

// real key with a wire check + press/release fallback (same keysRef)
const keyDown = async (k) => { await page.keyboard.down(k); return k }
const keyUp = async (k) => { await page.keyboard.up(k) }
let domAlive = true
const manualStart = async (steerKey) => {
    await grounded()
    await page.evaluate(() => window.__grindTest.teleport({ x: 10, z: -14, y: 0, heading: 0, speed: 6, vy: 0 }))
    await page.waitForTimeout(350)
    { if (domAlive) await keyDown('Space'); else await page.evaluate(() => window.__grindTest.press('Space')) }
    await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
    { if (domAlive) await keyUp('Space'); else await page.evaluate(() => window.__grindTest.release('Space')) }
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    { if (domAlive) await keyDown('Space'); else await page.evaluate(() => window.__grindTest.press('Space')) }
    const started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
        .then(() => true).catch(() => false)
    if (!started && domAlive) {          // DOM keys died (slice-37 lesson) — same keysRef fallback
        domAlive = false
        await keyUp('Space').catch(() => {})
        await page.evaluate(() => window.__grindTest.press('Space'))
        await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
    }
    if (steerKey) { if (domAlive) await keyDown(steerKey); else await page.evaluate(() => window.__grindTest.press(steerKey)) }
    return started
}
const steerUp = async (k) => { if (domAlive) await keyUp(k); else await page.evaluate((kk) => window.__grindTest.release(kk), k) }
const endManual = async () => { if (domAlive) await keyUp('Space'); else await page.evaluate(() => window.__grindTest.release('Space')); await page.waitForFunction(() => !window.__grindTest.state().manual, null, { timeout: 2000 }) }

// start the run with a real key
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) TAP — steer captured, commit 180, released BEFORE the boundary: the
// board completes exactly one half-turn, the chip reads MANUAL 180, `360!`
// is never spoken (release freezes the ask — the old bytes, honestly paid).
await manualStart('ArrowRight')
await page.waitForTimeout(500)
await steerUp('ArrowRight')
let tapSpoke = false
try { await page.waitForFunction(() => document.querySelector('[data-q="msg"]')?.textContent === '360!', null, { timeout: 900 }); tapSpoke = true } catch { /* expected */ }
const tapChip = await chip()
await endManual()
r.check('tap completes 180 and freezes — chip renames on completion, 360! never asked',
    !tapSpoke && /MANUAL( 180)? \+\d+/.test(tapChip), `chip=${tapChip} spoke360=${tapSpoke}`)

// ── 2) HOLD — steer held THROUGH the boundary grows the target live and the
// HUD speaks 360! while the manual still rolls; the chip rides to MANUAL 360.
await manualStart('ArrowRight')
let grew360 = false, voiced = false
try {
    await page.waitForFunction(() => window.__grindTest.state().manualTarget >= 360, null, { timeout: 1500 })
    grew360 = true
} catch { /* recorded */ }
const holdMsg = await hudMsg()
voiced = holdMsg === '360!'
await steerUp('ArrowRight')
// the chip renames on COMPLETION — wait for the board to actually finish the
// 360 (held the ask for one more half-turn after release), never past it.
const chip360 = await page.waitForFunction(() => {
    const el = [...document.querySelectorAll('div,span')].find((d) => /^MANUAL( \d+)? \+\d+$/.test(d.textContent.trim()))
    return el && /MANUAL 360 \+\d+/.test(el.textContent.trim())
}, null, { timeout: 1500 }).then(() => true).catch(() => false)
let grew540 = false
try { await page.waitForFunction(() => window.__grindTest.state().manualTarget >= 540, null, { timeout: 900 }); grew540 = true } catch { /* expected — release freezes */ }
await endManual()
r.check('hold asks, the ground answers — manualTarget grows 180→360 live and the HUD speaks 360! through the real msg element',
    grew360 && voiced, `grew=${grew360} msg=${holdMsg}`)
r.check('release after the extend freezes the ask — the 360 finishes (chip renames on completion), 540 is never asked',
    !grew540 && chip360, `chip360=${chip360} grew540=${grew540}`)

// ── 3) REVERSE is a release — flip the steer the other way after the commit;
// no extension happens and the committed 180 completes clean.
await manualStart('ArrowRight')
await page.waitForTimeout(500)
await steerUp('ArrowRight')
if (domAlive) await keyDown('ArrowLeft'); else await page.evaluate(() => window.__grindTest.press('ArrowLeft'))
await page.waitForTimeout(400)
if (domAlive) await keyDown('ArrowRight'); else await page.evaluate(() => window.__grindTest.press('ArrowRight'))
await page.waitForTimeout(700)
const revChip = await chip()
const revMsg = await hudMsg()
await steerUp('ArrowRight'); await steerUp('ArrowLeft')
await endManual()
r.check('reverse kills — steering left after the commit puts the hold down: no 360! word, the 180 completes',
    revMsg !== '360!' && /MANUAL( 180)? \+\d+/.test(revChip), `chip=${revChip} msg=${revMsg} domAlive=${domAlive}`)

r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
