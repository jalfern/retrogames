// grindwreckdrive — THE SLAM TAKES THE BOARD OFF, PROVEN ON THE PAGE
// (#3941 slice 118). grindcheck pins the wreck laws (stepper honesty,
// closed-form flight over the real parkHeight, save-never-wrecks, contract
// determinism); this drives the LIVE page: a real run, a short-flip slam,
// and the `wreck` channel riding the sim's own tumble countdown — armed at
// the full 1.15 s, decaying every tick to exactly zero at resume. A lid on
// the slate and the same slam never arms: the save keeps its board.
// Screenshots land at the peak of the flight and on the settled wreck.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: npm run grindwreckdrive   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { writeFileSync } from 'node:fs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindwreckdrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// cold slate: a stored line could replace the attract and the run start
await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// real keys: any key starts the run from attract
await page.keyboard.press('Space')
await page.waitForTimeout(700)
const started = await page.evaluate(() => { const s = window.__grindTest.state(); return s.screen === 'play' })
r.check('a real tap starts a run (the drive slams a live board, not a menu)', started)

// full slam: arm, sample the channel at ~16 ms, catch the peak and the rest
const sampleLeg = async (save, shotPeak, shotRest, dir, peakMs = 330) => {
    await page.evaluate(() => {
        window.__wreck = []
        window.__wi = setInterval(() => {
            const s = window.__grindTest.state()
            window.__wreck.push(s ? s.wreck : null)
        }, 16)
    })
    await page.evaluate(([sv, d]) => window.__grindTest.armWreck(sv, d), [save, dir])
    if (shotPeak) { await page.waitForTimeout(peakMs); await page.screenshot({ path: shotPeak }) }
    if (shotRest) { await page.waitForTimeout(620); await page.screenshot({ path: shotRest }) }
    await page.waitForTimeout(900)
    const out = await page.evaluate(() => { clearInterval(window.__wi); return window.__wreck })
    return out.filter((v) => v !== null)
}

const full = await sampleLeg(false, '/tmp/forge/gc118-peak.png', '/tmp/forge/gc118-rest.png')
const armed = full.filter((v) => v > 0)
const decay = armed.every((v, i) => i === 0 || v <= armed[i - 1] + 1e-9)
const tailZero = full.length > 0 && full[full.length - 1] === 0
r.check('the full slam arms the wreck at the sim\u2019s own countdown (first read within one tick of 1.15 s) and it decays monotonically, hitting exactly zero by the time the rider stands',
    armed.length >= 40 && armed[0] >= 1.1 && armed[0] <= 1.15 && decay && tailZero,
    `${armed.length} armed samples, first ${armed[0]} last ${armed[armed.length - 1]}, zero after resume: ${tailZero}`)

const sv = await sampleLeg(true, '/tmp/forge/gc118-save.png', null)
r.check('the same slam WITH A LID is a save — the channel never arms (0.45 s of scramble, board welded to the feet all the way through)',
    sv.length > 10 && sv.every((v) => v === 0),
    `${sv.length} samples, max ${Math.max(...sv, 0)}`)

// #4989 mirror pair: the same slam stamped with the OTHER flip sign. The
// channel is sign-blind (it carries the tumble's TIME, not its sense), so the
// leg arms/decays identically; the shots land early in the first hop for the
// side-cam judgment of the mirrored tumble.
const mir = await sampleLeg(false, '/tmp/forge/gc118-mirror-peak.png', '/tmp/forge/gc118-mirror-rest.png', -1, 150)
const mirArmed = mir.filter((v) => v > 0)
const mirDecay = mirArmed.every((v, i) => i === 0 || v <= mirArmed[i - 1] + 1e-9)
const mirZero = mir.length > 0 && mir[mir.length - 1] === 0
r.check('the mirrored flip sign arms the wreck identically — the channel decays monotonically to dead zero like any slam (the mirror lives in the pose, never in the countdown)',
    mirArmed.length >= 40 && mirArmed[0] >= 1.1 && mirArmed[0] <= 1.15 && mirDecay && mirZero,
    `${mirArmed.length} armed samples, first ${mirArmed[0]}, zero after resume: ${mirZero}`)

const after = await page.evaluate(() => { const s = window.__grindTest.state(); return s.wreck === 0 })
r.check('the wire reads dead zero on the standing board after both slams', after)

r.check('zero page errors across both slams', errors.length === 0, errors.slice(0, 2).join(' | '))

writeFileSync('/tmp/forge/gc118-drive.json', JSON.stringify({
    full: { armed: armed.length, first: armed[0], decay, tailZero },
    save: { n: sv.length, max: Math.max(...sv, 0) },
    mirror: { armed: mirArmed.length, first: mirArmed[0], decay: mirDecay, tailZero: mirZero },
    errors,
}, null, 2))

r.exit(browser)