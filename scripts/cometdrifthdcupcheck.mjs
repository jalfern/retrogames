// COMET DRIFT HD — the COMET CUP x3 check (#7660) — HD's leg of GP's #1737
// grand prix, driven with NOTHING but real key/tap events:
//
//   npm run cometdrifthdcupcheck   (needs `npm run dev`; DEV_PORT/COMETHD_URL respected)
//
//   1. C ARMS THE BADGE — real KeyC toggles the COMET CUP badge on the title,
//      and the drawn pill visibly changes (gold pixels appear where the dim
//      pill was, sampled at the geometry the game itself reports as drawn):
//      the picture matches the logical state.
//   2. THE CUP RACES ITS THREE LEGS — tap-to-start drives Gulch, the flag
//      lands on the standings break (not the plain end screen), a real tap
//      walks leg 2 (Sandbank) and leg 3 (Corkscomb), and the final panel
//      crowns the points leader.
//   3. THE POINTS ARE THE LIVE ORDER — COMET crossing first scores the win's
//      10, the ledger carries each leg's course, and the standings are the
//      sim's classification (ordered, sum 102 = three full 7-kart boards).
//   4. HOME IS CLEAN — a tap from the final panel returns to attract with the
//      cup reset but still armed (GP's law), and disarming switches back to
//      the classic single-race flow. Zero page errors throughout.
// Legs are completed by the game's own certified autopilot (setPlan — the same
// decide() line cometcheck wins with in Node and the attract demo drives on):
// every checkpoint, lap and place stays honest. The rules themselves are
// pure in the twin's cup.js and audited by GP's cometcheck — this check owns
// the HD WIRING: screens, seed law, course order, tally routing, badge.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.COMETHD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd?lite=1`
await requireDevServer(URL)

const r = new Report('cometdrifthdcupcheck')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 840, height: 420 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(300000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

await page.goto(URL, { waitUntil: 'networkidle' })
await page.waitForFunction(() => !!window.__cometHDTest, null, { timeout: 60000 })
const wait = (ms) => page.waitForTimeout(ms)
const probe = () => page.evaluate(() => {
    const t = window.__cometHDTest
    const g = t.game()
    return { screen: t.screen(), course: t.course(), phase: g.phase, end: g.end, cup: t.cup(), place: g.karts[0].place }
})

// gold-pixel census of the badge pill. getImageData on the live HUD canvas
// reads back empty for cross-frame content in this environment (a manual
// same-task draw reads fine; the screenshot does not) — so the census goes
// through a Playwright screenshot, decoded into a FRESH 2D canvas inside the
// same evaluate (the phonecheck pngStats decode, but in-page: this
// single-process Chrome boots shell+sp (#1622) and a second page kills it).
// The box is in page coords: the canvas rect times the view scale the game
// reports; at deviceScaleFactor 1 the screenshot is 1:1 with CSS pixels.
const grabShot = () => page.screenshot()
const badgeGold = async () => {
    const box = await page.evaluate(() => {
        const c = document.querySelector('canvas.pointer-events-none')
        if (!c) return null
        const rect = c.getBoundingClientRect()
        const t = window.__cometHDTest
        const v = t.view(); const g = t.cupBadge()
        const sx = rect.width / v.w; const sy = rect.height / v.h
        return {
            x0: rect.left + (g.cx - g.hw) * sx, y0: rect.top + (g.cy - g.hh) * sy,
            x1: rect.left + (g.cx + g.hw) * sx, y1: rect.top + (g.cy + g.hh) * sy,
        }
    })
    if (!box || box.x1 <= box.x0 || box.y1 <= box.y0) return -1
    const b64 = (await grabShot()).toString('base64')
    return page.evaluate(async ({ url, b }) => {
        const img = new Image()
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
        const c = document.createElement('canvas')
        c.width = img.width; c.height = img.height
        const x = c.getContext('2d')
        x.drawImage(img, 0, 0)
        const x0 = Math.max(0, Math.round(b.x0)); const x1 = Math.min(c.width, Math.round(b.x1))
        const y0 = Math.max(0, Math.round(b.y0)); const y1 = Math.min(c.height, Math.round(b.y1))
        if (x1 <= x0 || y1 <= y0) return -1
        const d = x.getImageData(x0, y0, x1 - x0, y1 - y0).data
        let gold = 0
        for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 120) gold++
        }
        return gold
    }, { url: 'data:image/png;base64,' + b64, b: box })
}

r.check('the title loads on attract', (await probe()).screen === 'attract')

// 1 — real C arms the badge, and the drawn pill turns gold
const dim = await badgeGold()
await page.keyboard.press('KeyC')
await wait(250)
const armed = (await probe()).cup
const lit = await badgeGold()
r.check('C arms the cup (state) and the badge visibly lights up (pixels)', armed?.on === true && lit > dim, `dim ${dim} -> lit ${lit}`)
await page.keyboard.press('KeyC')
await wait(150)
r.check('C again disarms (state)', (await probe()).cup?.on === false)
await page.keyboard.press('KeyC')
await wait(150)

// 2 — tap-to-start races leg 1 on Gulch
const box = await (await page.$('canvas.pointer-events-none')).boundingBox()
const tapMid = async () => { await page.mouse.click(Math.round(box.x + box.width / 2), Math.round(box.y + box.height * 0.6)) }
await tapMid()
await wait(400)
let s = await probe()
r.check('a tap starts leg 1 (Gulch) with the cup live', s.screen === 'race' && s.course === 'gulch' && s.cup?.on && s.cup.raceIdx === 0, `${s.screen} ${s.course} ${JSON.stringify(s.cup)}`)

// finish a leg the certified way: the game's OWN autopilot (st.plan — the
// same decide() line the attract demo drives on) runs the four honest laps.
// Every checkpoint, lap and place is real.
// The `seated` form keeps the seat ON at the flag: the #10191 carry proof
// needs the flip to own the release, not the driver's trailing setPlan(false).
const driveToFlag = async (seated = false) => {
    let st = await probe()
    let w = 0
    while (st.screen === 'race' && st.phase !== 'race' && w++ < 200) { st = await probe(); await wait(120) }
    await page.evaluate(() => window.__cometHDTest.setPlan(true))
    st = await probe()
    let guard = 0
    while (st.screen === 'race' && guard++ < 200) { st = await probe(); await wait(1500) }
    if (!seated) await page.evaluate(() => window.__cometHDTest.setPlan(false))
    return st
}

s = await driveToFlag(true)
r.check('leg 1 flags onto the standings break, not the plain end screen', s.screen === 'cupbreak', `${s.screen}`)
// scout 2026-12-18: the final crossing RE-ARMS lapStart (sim.js's crossing
// law), so the 40-tick GO! window opened right over the break panel — the
// scout caught the 52 px callout smearing the first standings. #8870 gated
// the callout to the race screen; #10184 (scout round 7) then gated the race
// window to the FIRST lap, so the flag's crossing can no longer re-open it:
// `went` proves the window DID open at the leg's start (non-vacuous under the
// lap gate), `off === false` proves no off-race frame ever wanted it, and
// `drawn === false` the panel stayed clean.
const goC = await page.evaluate(() => window.__cometHDTest.go())
r.check('the flag never re-opens GO! — the leg\u2019s start call already fired (#10184)',
    goC.drawn === false && goC.went === true && goC.off === false, JSON.stringify(goC))
let cup = (await probe()).cup
const table = [10, 8, 6, 4, 3, 2, 1]
const comets = (cup.standings || []).find((x) => x.name === 'COMET')
const placeNow = (await probe()).place
r.check('COMET\u2019s panel points are the table value of its real finishing place',
    !!comets && comets.pts === table[placeNow - 1], `place ${placeNow} pts ${comets?.pts}`)
r.check('the ledger carries leg 1 and its real winner', cup.results?.[0]?.course === 'GULCH' && !!cup.results?.[0]?.top, JSON.stringify(cup.results))

// tap walks the panels: leg 2, leg 3, final
await wait(400)
await tapMid()
await wait(400)
s = await probe()
r.check('the panel tap launches leg 2 on Sandbank', s.screen === 'race' && s.course === 'sandbank' && s.cup.raceIdx === 1, `${s.screen} ${s.course}`)
// #10191 (scout r7): the seat RIDES the cup — the break is not the finish.
// Leg 1 was driven seated with no driver-side release, so the flip owns the
// carry: the panel tap must launch leg 2 with the prover still at the wheel,
// and the kart must move with NO setPlan call in between. Red against the
// old one-leg law (the flip AND startCupRace both ejected the seat): leg 2
// launches blind, the kart sits on the grid while the field drives away.
const carried = await page.evaluate(() => window.__cometHDTest.watching())
r.check('the seat carries through the break — leg 2 launches WATCHing', carried === true, `watching() ${carried}`)
await wait(6000)
const self = await page.evaluate(() => window.__cometHDTest.probe())
r.check('leg 2 drives itself off the line — the kart moves with no input', self.v > 1, `v ${self.v}`)
if (!carried) await r.exit(browser) // the rest of the cup would drive blind — stop here
s = await driveToFlag()
r.check('leg 2 flags onto the standings break', s.screen === 'cupbreak', `${s.screen}`)
await wait(400)
await tapMid()
await wait(400)
s = await probe()
r.check('the panel tap launches leg 3 on Corkscomb', s.screen === 'race' && s.course === 'corkscomb' && s.cup.raceIdx === 2, `${s.screen} ${s.course}`)
s = await driveToFlag()
r.check('the third flag closes the cup on the final panel', s.screen === 'cupfinal', `${s.screen}`)
cup = (await probe()).cup
const ptsSum = (cup.standings || []).reduce((a, x) => a + x.pts, 0)
const ordered = (cup.standings || []).every((x, i, arr) => i === 0 || arr[i - 1].pts >= x.pts)
r.check('the cup is done: ordered standings and three full ledgers (sum 102)',
    cup.done === true && ordered && ptsSum === 102 && cup.results?.length === 3, `sum ${ptsSum} lead ${cup.leader}`)
r.check('the champion is the standings leader', cup.leader === cup.standings?.[0]?.name, `${cup.leader} vs ${cup.standings?.[0]?.name}`)

// home is clean, and the armed reset keeps the badge state honest (GP's law:
// the final panel resets the cup but the badge stays ARMED)
await wait(400)
await tapMid()
await wait(400)
s = await probe()
r.check('the final tap rides home: attract, cup reset, badge still armed',
    s.screen === 'attract' && s.cup?.on === true && s.cup.raceIdx === 0 && Object.keys(s.cup.pts || {}).length === 0, `${s.screen} ${JSON.stringify(s.cup)}`)

// disarming switches back to the classic single-race flow
await page.keyboard.press('KeyC')
await wait(150)
await tapMid()
await wait(400)
s = await probe()
r.check('a disarmed title races the classic single race', s.screen === 'race' && s.cup?.on === false, `${s.screen} ${JSON.stringify(s.cup)}`)
await wait(200)
await tapMid() // a stray tap mid-race must not change screens
r.check('a mid-race tap stays in the race (no phantom panel)', (await probe()).screen === 'race')

r.check('zero page errors across the whole grand prix', errors.length === 0, errors.slice(0, 3).join(' | '))

await browser.close()
r.exit(browser)
