// COMET DRIFT HD defend-tell gate (#11630) — scout round 23's top gap.
//
// The arcade controls list AND the pause CONTROLS page both teach "Rivals
// defend: they shuffle to the inside when you close within two lengths — set
// them up, then strike", but the sim's pull (its brain multiplies the chased
// rival's lateral target by 0.6 while a chaser sits 60-460px behind) is
// swamped by cornering lateral swing: the taught tactic was never
// experienceable — nothing named the defender or the moment. The fix names
// the state at the moment it opens: a steady amber band, the nearest rival
// inside the sim's OWN window, in the corridor's card language.
//
// This gate pins the tell to the sim's window from BOTH sides (source pins on
// the tell's compare and the brain's compare — they must not drift apart),
// then drives the browser: bunched at the grid the window is open against the
// kart ahead (named, drawn, amber pixels inside the drawn rect on the HUD
// canvas), and pushing the player a lap behind closes it (nothing drawn,
// nothing named, the rect clear).
//
//   npm run cometdrifthddefendcheck                 # gates (dev server)
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const JSX = resolve(HERE, '../src/games/CometDriftHD/index.jsx')
const SIM = resolve(HERE, '../src/games/CometDrift/sim.js')

const { launch, requireDevServer, Report } = await import('./lib/harness.mjs')
const BASE = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
const R = new Report('cometdrifthddefendcheck')

// ---- Node leg: the tell's window IS the sim's window ------------------------
{
    const jsx = readFileSync(JSX, 'utf8')
    const sim = readFileSync(SIM, 'utf8')
    R.check("the tell reads the sim's OWN defend window — the same 60-460px compare, never a drifted copy",
        jsx.includes('gapPx > 60 && gapPx < 460') && sim.includes('if (gap > 60 && gap < 460) lat *= 0.6'),
        'the tell names the state the brain acts on; if the compares drift the tell lies')
    R.check('the tell names the rival and joins the callout row law',
        jsx.includes('DEFENDS THE INSIDE') && jsx.includes('defend: defendOnNow'),
        'the band text and the callActive window term both present')
}

// ---- Browser leg: open at the grid, closed a lap behind ---------------------
const browser = await launch()
requireDevServer(BASE)

try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    await page.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
    // the window is race-gated and the grid sits BEHIND the start/finish seam
    // (#8087): a launching field outruns any straight-line chaser past 460px
    // before the seam wrap, so the open state is driven by the game's OWN
    // certified seat (the Y seat) — its proven win passes every rival, and
    // each pass opens the window against the kart being passed. Polled in
    // small steps so the read lands inside a pass window.
    await page.evaluate(() => {
        window.__game.reset(0)
        window.__cometHDTest.setPlan(true)
    })
    // the HUD (and its tell) only exists once drawHud runs on the rAF loop —
    // the contract's step() is sim-only and the loop is held while it drives,
    // so the poll alternates: drive a batch, let one frame land, read the tell
    let openAll = null
    for (let i = 0; i < 100; i++) {
        await page.evaluate(() => window.__game.step({}, 60))
        await page.waitForTimeout(120) // one rAF: drawHud runs, the tell lands
        // capture AT the drawn moment — a pass window is transient (the gap
        // shrinks 460->0 across the overtake), so the name and the amber
        // sample ride the same frame the tell is lit
        openAll = await page.evaluate(() => {
            const d = window.__cometHDTest.defend()
            if (!d.drawn) return null
            const g = window.__cometHDTest.game()
            const P = g.karts[0]
            const ahead = g.karts.find((k) => k.place === P.place - 1)
            // the amber band AS DRAWN on the HUD canvas (the 2D overlay over
            // the GL canvas — the player's truth), inside the contract rect.
            // The bloom overlay (#1016) shares the class and sorts before it,
            // so the HUD is the pointer-events-none canvas WITHOUT data-hdbloom.
            const hud = document.querySelector('canvas.pointer-events-none:not([data-hdbloom])')
            const amberIn = (r) => new Promise((res) => {
                if (!hud) return res(-2)
                const img = new Image()
                img.onload = () => {
                    const c = document.createElement('canvas')
                    c.width = img.width; c.height = img.height
                    const x = c.getContext('2d')
                    x.drawImage(img, 0, 0)
                    const d0 = x.getImageData(Math.round(r.x), Math.round(r.y), Math.max(1, Math.round(r.w)), Math.max(1, Math.round(r.h))).data
                    let n = 0
                    for (let i = 0; i < d0.length; i += 4) {
                        const rr = d0[i], gg = d0[i + 1], bb = d0[i + 2]
                        if (rr > 210 && gg > 170 && bb < 120) n++
                    }
                    res(n)
                }
                img.onerror = () => res(-1)
                img.src = hud.toDataURL('image/png')
            })
            return amberIn(d.rect).then((amber) => ({
                d, tick: window.__cometHDTest.probe().tick,
                aheadName: ahead ? ahead.name : null, place: P.place, amber,
            }))
        })
        if (openAll) break
    }
    if (!openAll) openAll = { d: { drawn: false, name: null, gapPx: -1, rect: {} }, aheadName: null, place: -1, tick: -1, amber: -1 }
    R.check('the window opens when a rival is closed on and names the kart ahead',
        openAll.d.drawn === true && openAll.d.name === openAll.aheadName && openAll.aheadName !== null,
        `drawn ${openAll.d.drawn}, tell names ${openAll.d.name}, place-${openAll.place - 1} is ${openAll.aheadName}, tick ${openAll.tick}`)
    R.check('the named gap sits inside the sim window (60-460px)',
        openAll.d.gapPx > 60 && openAll.d.gapPx < 460, `gapPx ${openAll.d.gapPx}`)
    R.check('the band is really drawn — amber pixels inside the contract rect',
        openAll.amber > 20, `${openAll.amber} amber px in rect ${openAll.d.rect.w}x${openAll.d.rect.h} at y${openAll.d.rect.y}`)
    await page.evaluate(() => {
        const g = window.__cometHDTest.game()
        g.karts[0].lap -= 2 // a lap behind: the progress gap leaves the window for good
        window.__game.step({}, 20)
    })
    await page.waitForTimeout(120) // one rAF: the closed tell redraws clear
    const closed = await page.evaluate(() => window.__cometHDTest.defend())
    R.check('a lap behind, the tell closes — nothing drawn, nobody named',
        closed.drawn === false && closed.name === null, `drawn ${closed.drawn}, name ${closed.name}`)
    R.check('zero page errors across the defend session', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
    await page.close()
} catch (e) {
    R.check('defend session completed', false, e.message)
}

R.exit(browser)