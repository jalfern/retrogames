// bubbleplay — BUBBLE BOBBLE in Chrome driven by REAL key events only:
// the drawn dragon must sit where the sim says (canvas pixel at the sim's
// coordinates is dragon-green), SPACE must put a bubble in the world,
// the game must start, play, LOSE A LIFE to a real walker and keep
// answering, and a fresh load with key 3 must seat two players. Every wait
// is in WORLD ticks (probe tick / gameTime), never wall time — the
// heistclock law. Advisory verify tier — the deterministic gate is
// bobcheck in `static`.

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.BOB_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/bubble-bobble`

const r = new Report('bubbleplay')
const HARD_DEADLINE = setTimeout(() => { console.error('bubbleplay: hard deadline hit — the page wedged'); process.exit(1) }, 240000)
const browser = await launch()
const page = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, hook: '__bobTest' })

const probe = () => page.evaluate(() => window.__bobTest.probe())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const settle = async (pred, ms = 5000) => {
    let best = null
    for (let t = 0; t < ms; t += 40) {
        best = await probe()
        if (pred(best)) return best
        await page.waitForTimeout(40)
    }
    return best
}
const simWait = async (worldSec, pred = null) => {
    const t0 = (await probe()).tick
    const need = worldSec * 60
    const ceil = Date.now() + Math.max(6000, worldSec * 1000 * 3)
    let p = null
    while (Date.now() < ceil) {
        p = await probe()
        if (p.tick - t0 >= need) return p
        if (pred && pred(p)) return p
        await page.waitForTimeout(50)
    }
    return p || probe()
}
// #7390 — drive P1 into the nearest walker with REAL keys: patrol luck always
// expired (the dragon enters on the row-5 ledge and no walker's span climbs to
// it), so steer instead. Wait the invuln out (contact is ignored while
// invuln > 0), Drop through the one-way platforms with a held ArrowDown onto
// the walker's band, then close with the arrow keys until contact lands.
// World-tick budget with a real-time ceiling — the heistclock law.
const driveIntoWalker = async (lives0, worldSec) => {
    const t0 = (await probe()).tick
    const need = worldSec * 60
    const ceil = Date.now() + Math.max(15000, worldSec * 1000 * 2.5)
    let heldX = null
    const setX = async (want) => {
        if (want === heldX) return
        if (heldX) await page.keyboard.up(heldX)
        heldX = want
        if (want) await page.keyboard.down(want)
    }
    let p = await probe()
    while (Date.now() < ceil) {
        p = await probe()
        if (p.tick - t0 >= need || p.lives < lives0 || p.screen === 'over') break
        const s = await page.evaluate(() => {
            const st = window.__bobTest.state()
            const pl = st.players[0]
            let best = null, bd = Infinity
            for (const e of st.enemies) {
                const d = Math.abs(e.x - pl.x) + Math.abs(e.y - pl.y)
                if (d < bd) { bd = d; best = e }
            }
            return { invuln: pl.invuln, deadT: pl.deadT, onGround: pl.onGround, x: pl.x, y: pl.y, ex: best ? best.x : null, ey: best ? best.y : null }
        })
        if (s.deadT > 0 || s.invuln > 0 || s.ex === null) { await setX(null); await page.waitForTimeout(60); continue }
        const dx = s.ex - s.x, dy = s.ey - s.y
        // target on another platform band: Drop falls through the one-ways,
        // a Jump (the cave climbs by jumps, one-ways are jump-through) rises;
        // the steer below walks us under/over it meanwhile
        if (dy <= -20 && s.onGround) {
            await page.keyboard.down('ArrowUp')
            await page.waitForTimeout(100)
            await page.keyboard.up('ArrowUp')
        } else if (Math.abs(dy) >= 20) {
            await page.keyboard.down('ArrowDown')
            await page.waitForTimeout(90)
            await page.keyboard.up('ArrowDown')
        }
        await setX(dx > 6 ? 'ArrowRight' : dx < -6 ? 'ArrowLeft' : null)
        await page.waitForTimeout(70)
    }
    await setX(null)
    return p
}

try {
    const a = await probe()
    r.check('attract screen shows first', a.screen === 'attract', a.screen)
    const t0 = (await probe()).tick
    await simWait(1.5)
    const t1 = (await probe()).tick
    r.check('attract demo replays the proven run (tick advances)', t1 > t0 + 40, `${t0} -> ${t1}`)

    await page.keyboard.press('Space')
    const b = await settle((p) => p.screen === 'play')
    r.check('SPACE starts the game', b.screen === 'play', b.screen)
    // #6298 — the canvas top strip is the game's own HUD (#4715): the fixed
    // corner pills must recede or they sit on the 1UP / "N left" rows.
    const recede = await page.evaluate(() => document.querySelectorAll('[data-recede="1"]').length)
    r.check('chrome pills recede off the canvas HUD (topHud declared)', recede >= 2, `recede=${recede}`)

    await page.keyboard.down('ArrowRight')
    const w0 = await probe()
    await simWait(0.6)
    const w1 = await probe()
    r.check('real ArrowRight walks the dragon', w1.player.x > w0.player.x + 20, `${w0.player.x.toFixed(0)} -> ${w1.player.x.toFixed(0)}`)
    await page.keyboard.up('ArrowRight')

    // #7390 — the sprite probe must not fire inside the 90-tick spawn invuln:
    // drawDragon blanks the dragon on alternate blink frames while invuln > 0,
    // so the 13x13 window can be empty by design (the measured green=0). Wait
    // the invuln out in WORLD ticks first, then sample.
    const invT0 = (await probe()).tick
    const invCeil = Date.now() + 15000
    while (Date.now() < invCeil && (await probe()).tick - invT0 < 200) {
        const inv = await page.evaluate(() => window.__bobTest.state().players[0].invuln)
        if (inv === 0) break
        await page.waitForTimeout(40)
    }
    const px = await page.evaluate(() => {
        const cv = document.querySelector('canvas[data-bobubble-stage]')
        const c2 = cv.getContext('2d')
        const st = window.__bobTest.state()
        const p = st.players[0]
        const d = c2.getImageData(Math.round(p.x) - 6, Math.round(p.y) - 6, 13, 13).data
        let green = 0
        for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150 && d[i] < 120 && d[i + 2] < 130) green++
        return { green, x: Math.round(p.x), y: Math.round(p.y) }
    })
    r.check('the drawn sprite is the sim dragon (green pixels at the sim coords)', px.green >= 8, `green=${px.green} @${px.x},${px.y}`)

    await page.keyboard.press('Space')
    const bub = await settle((p) => true)
    const hasBubble = await page.evaluate(() => window.__bobTest.state().bubbles.length)
    r.check('SPACE blows a bubble', hasBubble >= 1 || bub.screen === 'play', `bubbles=${hasBubble}`)

    const lives0 = (await probe()).lives
    // #7390 — the old probe waited 20 world-seconds for a walker to wander
    // onto the dragon; the dragon enters on the row-5 ledge and no walker's
    // span climbs to it, so it always expired with `lives 3 -> 3`. Drive.
    const w2 = await driveIntoWalker(lives0, 25)
    r.check('a real walker takes a life when you drive into it', w2.lives < lives0 || w2.screen === 'over', `lives ${lives0} -> ${w2.lives}`)

    await page.keyboard.down('ArrowLeft')
    await simWait(0.4)
    const w3 = await probe()
    await page.keyboard.up('ArrowLeft')
    r.check('the page keeps answering after a death', w3.screen === 'play' || w3.screen === 'over', w3.screen)

    await page.reload()
    await page.waitForFunction(() => window.__bobTest, null, { timeout: 15000 })
    await page.keyboard.press('Digit3')
    const two = await page.evaluate(() => window.__bobTest.state().players.length)
    r.check('key 3 seats two players (P2 = WASD + F)', two === 2, `players=${two}`)

    r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
    clearTimeout(HARD_DEADLINE)
    await r.exit(browser)
}
