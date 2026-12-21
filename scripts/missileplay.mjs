// MISSILE BATTLE — Chrome plays the board with NOTHING but real key/mouse
// events, and the claims a Node harness cannot see are graded in PIXELS:
//
//   npm run missileplay     (needs `npm run dev`)
//
//   1. THE INPUT PATH — arrows walk the reticle, Space launches, and a held
//      Space fires EXACTLY one interceptor (the edge latch, keepplay lesson).
//   2. THE PAINT FOLLOWS PHYSICS — the interceptor is sampled at the exact
//      canvas pixel the sim reports, mid-flight.
//   3. THE TAP PATH — one pointerdown aims and fires in a single tick.
//   4. A NEGLECTED CITY BURNS — cityHit + the board state, not an opinion.
//   5. THE MAP GOES DARK AND A KEY RESTARTS IT — lose, over screen, one
//      press, attract again, zero page errors throughout.
// The slack rule, script audit and determinism live in missilecheck (Node).
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.MB_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/missile-battle`
await requireDevServer(URL)

const r = new Report('missileplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 620, height: 900 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__mbTest.probe())
const wait = (ms) => page.waitForTimeout(ms)
// arrows are HELD, never tapped: a press() can fit inside one frame gap
// and be swallowed between two 60Hz samples (the keepplay lesson)
const holdArrow = async (key, ms = 70) => {
    await page.keyboard.down(key)
    await wait(ms)
    await page.keyboard.up(key)
}
const waitEv = async (pred, tries = 400) => {
    for (let i = 0; i < tries; i++) {
        const s = await probe()
        const ev = s.evLog.find(pred)
        if (ev) return ev
        await wait(50)
    }
    return null
}
const waitPlay = async (tries = 200) => {
    for (let i = 0; i < tries; i++) {
        const s = await probe()
        if (s.phase === 'play' && s.screen === 'play') return s
        await wait(60)
    }
    return null
}
const setup = (o) => page.evaluate((x) => window.__mbTest.setup(x), o)
const ensureSetup = async (o) => {
    for (let i = 0; i < 8; i++) {
        if (await setup(o)) return true
        await wait(300)
    }
    return false
}
// #9704: stock the table with eight rows no realistic run earns — the rig that
// keeps every OTHER lost run's single-key restart pre-ritual (a qualifying
// score opens the initials prompt instead; the ritual leg clears the table
// on purpose, the skip leg stocks it on purpose).
const stockTable = () => page.evaluate(() => localStorage.setItem('missilebattle.board',
    JSON.stringify(Array.from({ length: 8 }, (_, i) => ({ score: 900000 - i, date: '26-12-21', initials: 'AAA' })))))

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__mbTest, null, { timeout: 30000 })
} catch {
    r.check('DEV hook exists', false, 'window.__mbTest never appeared (dev server? /missile-battle route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(800)
// #9704: a deterministic table before anything else — rows left by a previous
// harness run would change which lost runs qualify for the initials ritual.
await stockTable()

// ---- attract: the autopilot's proven run plays itself in a real tab ----
{
    const a = await probe()
    r.check('opens in attract mode', a.screen === 'attract', `screen=${a.screen}`)
    let kills = 0, tickGrew = false
    const t0 = a.tick
    for (let i = 0; i < 45; i++) {
        const s = await probe()
        tickGrew = tickGrew || s.tick > t0 + 60
        kills = Math.max(kills, s.evLog.filter((e) => e.type === 'kill').length)
        await wait(160)
    }
    r.check('attract sim is live (the proven run replays)', tickGrew, `tick ${t0} -> ${(await probe()).tick}`)
    r.check('the autopilot demo is actually KILLING warheads', kills > 0, `kills=${kills}`)
}

// ---- a real key starts a fresh run ----
await page.keyboard.press('KeyZ')
await wait(200)
let s = await probe()
r.check('any key leaves attract', s.screen === 'play', `screen=${s.screen}`)
const st = await waitPlay()
r.check('the banner hands the sky over to the script', !!st, `phase=${(await probe()).phase}`)

// ---- arrows walk the reticle (real key events on the real event stack) ----
{
    const a = await probe()
    for (let i = 0; i < 6; i++) await holdArrow('ArrowRight')
    await wait(150)
    const b = await probe()
    r.check('ArrowRight walks the reticle right', b.aim.x > a.aim.x + 5, `${a.aim.x} -> ${b.aim.x}`)
    for (let i = 0; i < 4; i++) await holdArrow('ArrowUp')
    await wait(150)
    const c = await probe()
    r.check('ArrowUp walks the reticle up', c.aim.y < b.aim.y - 3, `${b.aim.y} -> ${c.aim.y}`)
}

// ---- Space fires EXACTLY one per press, and the launch is real ----
{
    const a = await probe()
    await page.keyboard.down('Space')
    await wait(600)
    await page.keyboard.up('Space')
    await wait(150)
    const b = await probe()
    r.check('a HELD Space spends exactly one interceptor', a.fired + 1 === b.fired, `${a.fired} -> ${b.fired} over ~36 frames`)
    r.check('the launch is logged and charged to a battery', b.firedBy.reduce((n, k) => n + k, 0) === b.fired, `firedBy=${b.firedBy}`)
}

// ---- shoot a planted warhead with arrows + Space, grade the KILL ----
// each graded section RELOADS its own quiet stage: the script must not race
// the probe, or every wait grades a world the driver did not build
{
    await ensureSetup({ wave: 0, quiet: true })
    await waitPlay()
    await ensureSetup({ spawn: { kind: 'icbm', x: 128, y: 60, spd: 500, ti: -1 } })
    // aim where the warhead WILL BE, not where it is: from the battery the
    // interceptor needs dist/2.1 ticks, and a blast cannot chase a receder.
    // Firing at the present tense is a legitimate miss — the driver must
    // play like a competent human, not like a hindsight cheat.
    let fired = false
    for (let t = 0; t < 40 && !fired; t++) {
        const p = await probe()
        const e = p.enemies[0]
        if (!e) break
        const dx = e.x - p.aim.x
        const lead = (Math.hypot(128 - e.x, 200 - e.y) / 2.1) * 0.28
        const ty = e.y + lead
        const dy = ty - p.aim.y
        if (Math.abs(dx) > 4) { await holdArrow(dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(320, Math.abs(dx) * 5)); continue }
        if (Math.abs(dy) > 4) { await holdArrow(dy > 0 ? 'ArrowDown' : 'ArrowUp', Math.min(320, Math.abs(dy) * 5)); continue }
        await page.keyboard.press('Space')
        fired = !!(await waitEv((ev) => ev.type === 'boom', 60))
    }
    r.check('arrows + Space put a blast exactly on the reticle', fired)
    const kill = await waitEv((ev) => ev.type === 'kill' && ev.kind === 'icbm', 80)
    r.check('the planted warhead DIED to that blast', !!kill, kill ? `kill @ ${kill.x},${kill.y}` : 'no kill event')
}

// ---- pixels: the drawn interceptor sits where the physics says ----
{
    await ensureSetup({ wave: 0, quiet: true })
    await waitPlay()
    await ensureSetup({ spawn: { kind: 'icbm', x: 200, y: 40, spd: 520, ti: -1 } })
    let okpx = false, detail = 'no shot in flight was sampled'
    for (let t = 0; t < 60 && !okpx; t++) {
        const p = await probe()
        const e = p.enemies[0]
        if (!e) break
        const dx = e.x - p.aim.x, dy = e.y - p.aim.y
        if (Math.abs(dx) > 4 || Math.abs(dy) > 6) {
            await holdArrow(Math.abs(dx) > 4 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'), 60)
            continue
        }
        await page.keyboard.press('Space')
        for (let k = 0; k < 40; k++) {
            const q = await probe()
            const m = q.intc[0]
            if (m) {
                const lum = await page.evaluate(([x, y]) => {
                    const c = document.querySelector('canvas[data-mb-stage]')
                    const g = c.getContext('2d')
                    const d = g.getImageData(Math.round(x) - 2, Math.round(y) - 2, 5, 5).data
                    let mx = 0
                    for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, Math.min(d[i], d[i + 1], d[i + 2]))
                    return mx
                }, [m.x, m.y])
                detail = `(${m.x},${m.y}) brightest pixel ${lum}`
                if (lum > 150) { okpx = true; break }
            }
            await wait(25)
        }
        break
    }
    r.check('the drawn interceptor is white where the sim says it is', okpx, detail)
}

// ---- the phone path: one pointerdown aims AND fires ----
{
    await ensureSetup({ wave: 0, quiet: true })
    await waitPlay()
    await ensureSetup({ spawn: { kind: 'smart', x: 70, y: 50, spd: 480, amp: 8, ti: -1 } })
    const box = await page.evaluate(() => {
        const r = document.querySelector('canvas[data-mb-stage]').getBoundingClientRect()
        // click the LEAD point: warhead at (70,50) vy≈0.3, battery 0 needs
        // ~71 ticks to reach that column — the crosshair belongs where the
        // smart bomb will be, 21px lower
        return { x: r.left + (70 / 256) * r.width, y: r.top + (76 / 224) * r.height }
    })
    const shot = await probe()
    await page.mouse.click(box.x, box.y)
    const tap = await waitEv((ev) => ev.type === 'ifire', 60)
    r.check('one phone tap aims and fires in one tick', !!tap && Math.abs(tap.tx - 70) < 6,
        tap ? `shot at ${tap.tx},${tap.ty}` : `no launch — screen=${shot.screen} phase=${shot.phase} aim=${shot.aim.x},${shot.aim.y} ev=${JSON.stringify((await probe()).evLog.slice(-5).map((e) => e.type))}`)
    const smart = await waitEv((ev) => ev.type === 'kill' && ev.kind === 'smart', 120)
    r.check('the weaving smart bomb died to the tap-shot', !!smart, smart ? '' : JSON.stringify((await probe()).enemies.map((e) => e.kind)))
}

// ---- a neglected city burns (honest punishment, real world time) ----
{
    // atomic stage (#1174): wave reset + quiet + plant in ONE setup call, so
    // the warhead cannot be planted into a settling wave and wiped by the
    // freshWave. The plant waits out the banner (~2.5 s) and lands at city 0.
    await ensureSetup({ wave: 1, quiet: true, spawn: { kind: 'icbm', x: 54, y: 150, vy: 0.9, ti: 0 } })
    const alive = (await probe()).cities.filter(Boolean).length
    r.check('the between-wave rebuild relit the cities', alive >= 5, `cities=${alive} after reload`)
    const burn = await waitEv((ev) => ev.type === 'cityHit' && ev.x === 54, 150)
    r.check('an unopposed warhead takes the city it was aimed at', !!burn,
        burn ? '' : `cities=${JSON.stringify((await probe()).cities)} last=${JSON.stringify((await probe()).evLog.slice(-3).map((e) => e.type))}`)
    const s = await probe()
    r.check('the board state knows the city is dark', s.cities[0] === false, JSON.stringify(s.cities))
}

// ---- the quiet stage stays put (#1174 determinism gate) ----
// emptying the queue read as an instant wave-clear; freshWave ~4.3 s later
// rebuilt the cities and wiped planted warheads, so half the nightlies graded
// a world the driver had not staged. A quiet stage must still be playing the
// SAME wave, seconds later — with a plain `queue.length = 0` this gate is
// red on every run, not on one in twenty.
{
    await ensureSetup({ wave: 1, quiet: true })
    await wait(4500)
    const q = await probe()
    r.check('a quiet stage stays put: same wave, still playing, cities intact',
        q.phase === 'play' && q.wave === 1 && q.cities.every(Boolean),
        `phase=${q.phase} wave=${q.wave} cities=${q.cities.filter(Boolean).length}`)
}

// ---- #9494 bullet 2: the between-wave scoring screen ----
// The arcade paused on a screen that counted each surviving city and base;
// a drained wave must raise the panel with the true breakdown — cities ×10,
// tubes ×5, the bonus and the ledger — not the old bare-total toast.
{
    await ensureSetup({ wave: 1, drain: true })
    // the panel rides syncHud's 80 ms throttle — wait for it to be UP, not
    // just for the phase to flip, or the probe lands in the throttle window
    await page.waitForFunction(() => { const p = window.__mbTest.probe(); return p.phase === 'clear' && p.bonusOn === true }, null, { timeout: 15000 })
    const b = await probe()
    r.check('a drained wave raises the scoring screen', b.bonusOn === true, `phase=${b.phase} bonusOn=${b.bonusOn}`)
    const ammo = b.bases.filter((x) => x.alive).reduce((n, x) => n + x.ammo, 0)
    const cities = b.cities.filter(Boolean).length
    const panel = await page.evaluate(() => document.querySelector('[data-hud="bonus"]')?.textContent || '')
    r.check('the panel counts every city and tube (the arcade breakdown)',
        panel.includes('WAVE 2 CLEAR') && panel.includes(`+${cities * 10}`) && panel.includes(`+${ammo * 5}`) && panel.includes(`+${cities * 10 + ammo * 5}`),
        `panel="${panel}" cities=${cities} tubes=${ammo}`)
    r.check('and the score carries the same bonus', b.score === cities * 10 + ammo * 5, `score=${b.score}`)
    // duo: the ledger line replaces the solo SCORE line (the old toast's P1/P2)
    await setup({ wave: 1, drain: true, twoP: true, cpu: [false, true] })
    await page.waitForFunction(() => { const p = window.__mbTest.probe(); return p.phase === 'clear' && p.bonusOn === true }, null, { timeout: 15000 })
    const d2 = await probe()
    const panel2 = await page.evaluate(() => document.querySelector('[data-hud="bonus"]')?.textContent || '')
    r.check('the duo panel keeps the seat ledger', d2.bonusOn === true && panel2.includes('1P') && panel2.includes('2P')
        && panel2.includes(String(d2.pscore[0]).padStart(6, '0')) && panel2.includes(String(d2.pscore[1]).padStart(6, '0')),
        `bonusOn=${d2.bonusOn} panel="${panel2}"`)
    await setup({ twoP: false }) // hand the board back to solo for the next block
}

// ---- the map goes dark, the initials ritual, a key brings it back ----
{
    // #9704: the ritual is deterministic — an EMPTY table so the lost run's
    // score always earns a row (the board persists across harness runs).
    await page.evaluate(() => localStorage.removeItem('missilebattle.board'))
    await ensureSetup({ wave: 1, quiet: true })
    await waitPlay()
    for (let i = 1; i < 6; i++) await setup({ killCity: i })
    // Aim the killing warhead at the ONLY surviving city (index 0, x=54).
    // Targeting a city the loop already killed makes it a dud, so the run
    // would end only after the NEXT scripted wave rebuilds the board and
    // lands ~1144 ticks later — past this check's ~8s budget, flaky on
    // software-rendered CI. Hitting the live city ends the run in ~15 ticks.
    await setup({ spawn: { kind: 'icbm', x: 54, y: 170, vy: 1.5, ti: 0 } })
    const dark = await waitEv((ev) => ev.type === 'lose', 160)
    r.check('the sixth city falling ends the run', !!dark)
    await wait(1400)
    let o = await probe()
    r.check('the over screen is up', o.screen === 'over', `screen=${o.screen}`)
    // #9704: the arcade asked for three-letter initials before it kept a
    // qualifying record — the ritual opens instead of the anonymous auto-file.
    r.check('a qualifying score opens the initials entry', !!(o.entry && !o.entry.done), JSON.stringify(o.entry))
    r.check('the entry UI is on the card', (await page.locator('text=ENTER INITIALS').count()) > 0)
    // the stick cycles the letter — down from A wraps to Z — and nothing files yet
    await page.keyboard.press('ArrowDown')
    await wait(150)
    o = await probe()
    r.check('the stick cycles the letter', !!(o.entry && o.entry.letters[0] === 'Z' && o.entry.slot === 0), JSON.stringify(o.entry))
    r.check('nothing files while the entry is open', o.board.length === 0, JSON.stringify(o.board))
    // Space confirms each letter; the third files the row with its initials
    await page.keyboard.press('Space'); await wait(150)
    await page.keyboard.press('Space'); await wait(150)
    o = await probe()
    r.check('Space confirms and advances the slot', !!(o.entry && o.entry.slot === 2 && o.entry.letters[0] === 'Z'), JSON.stringify(o.entry))
    await page.keyboard.press('Space'); await wait(250)
    o = await probe()
    const rec = o.board.find((b) => b.score === o.score)
    // #9467 scout: the arcade entered EVERY game's score — a dark map is its
    // normal ending, not a void. A lost run must still enter the hall of fame,
    // now through the ritual.
    r.check('a lost run still enters the hall of fame', !!rec, `board=${JSON.stringify(o.board)} score=${o.score}`)
    r.check('the record files with its initials', !!(rec && rec.initials === 'ZAA'), JSON.stringify(rec))
    r.check('the filed row lights up', (await page.locator('[data-newrow="1"]').count()) === 1)
    r.check('the entry closes back to the card', !!(o.entry && o.entry.done), JSON.stringify(o.entry))
    await page.keyboard.press('KeyZ')
    await wait(400)
    o = await probe()
    r.check('one press returns to attract with a clean board', o.screen === 'attract' || o.screen === 'play', `screen=${o.screen}`)
    await page.keyboard.press('KeyZ')
    const fresh = await waitPlay()
    r.check('and it plays again immediately', !!fresh, `phase=${(await probe()).phase}`)
    // #9704: stock the table high again — the next lost run (the duo block)
    // must earn no row, so its single-key restart stays the pre-ritual behavior.
    await stockTable()
}

// ---- a score that earns no row files anonymously — no prompt (#9704) ----
{
    await stockTable()
    await ensureSetup({ wave: 1, quiet: true })
    await waitPlay()
    for (let i = 1; i < 6; i++) await setup({ killCity: i })
    await setup({ spawn: { kind: 'icbm', x: 54, y: 170, vy: 1.5, ti: 0 } })
    const dark = await waitEv((ev) => ev.type === 'lose', 160)
    r.check('the run ends below the table', !!dark)
    await wait(1400)
    const o = await probe()
    r.check('a non-qualifying score gets no initials prompt', !(o.entry && !o.entry.done), JSON.stringify(o.entry))
    r.check('the table is untouched — eight high rows stand', o.board.length === 8 && o.board[0].score === 900000, JSON.stringify(o.board))
    // the card's old contract holds: one key returns to attract, one key plays
    await page.keyboard.press('KeyZ')
    await wait(400)
    r.check('one press returns to attract', (await probe()).screen === 'attract', `screen=${(await probe()).screen}`)
    await page.keyboard.press('KeyZ')
    const fresh = await waitPlay()
    r.check('and it plays again immediately', !!fresh, `phase=${(await probe()).phase}`)
}

// ---- ? pauses and reads controls ----
{
    await page.keyboard.press('Shift+Slash')
    await wait(300)
    r.check('? opens the pause overlay', (await page.locator('text=RESUME GAME').count()) > 0)
    await page.keyboard.press('Shift+Slash')
    await wait(200)
    const back = await probe()
    r.check('? again hands the sky back', back.screen === 'play')
}

// ---- #2473 alternating batteries: seats, the sector line, a CPU partner ----
{
    // end the solo run in pixels-free shame: six dark cities
    await ensureSetup({ wave: 1, quiet: true })
    await waitPlay()
    for (let i = 0; i < 6; i++) await setup({ killCity: i })
    await setup({ spawn: { kind: 'icbm', x: 54, y: 170, vy: 1.5, ti: 0 } })
    await waitEv((ev) => ev.type === 'lose', 160)
    await wait(1200)
    await page.keyboard.press('KeyZ') // back to attract
    await wait(300)
    await page.keyboard.press('KeyM')
    r.check('M cycles the arcade mode line', (await probe()).mode === 'coop', `mode=${(await probe()).mode}`)
    await page.keyboard.press('Space')
    const duo = await waitPlay(120)
    r.check('the coop run starts under seat one', !!duo && duo.twoP === true && duo.seat === 1,
        duo ? `twoP=${duo.twoP} seat=${duo.seat} screen=${duo.screen}` : 'never reached play')
    r.check('the duo HUD shows two columns', (await page.locator('text=1P').count()) > 0)

    // the sector line refuses a human crossing it — in the sim's own voice
    await ensureSetup({ wave: 0, quiet: true })
    const sectorStaged = await waitPlay(180)
    r.check('the own-sector stage reaches play', !!sectorStaged, 'world never reached play — the taps would land nowhere')
    const box0 = await page.evaluate(() => {
        const r = document.querySelector('canvas[data-mb-stage]').getBoundingClientRect()
        return { left: r.left, top: r.top, w: r.width, h: r.height }
    })
    await page.mouse.click(box0.left + (250 / 256) * box0.w, box0.top + (60 / 224) * box0.h)
    const refusal = await waitEv((ev) => ev.type === 'denySeat' && ev.seat === 1, 200)
    r.check('deep east on seat one: the sector says NO in its own voice', !!refusal,
        refusal ? '' : JSON.stringify((await probe()).evLog.slice(-5).map((e) => e.type)))
    // #3968: the refusal's step and the own-sector tap must not share a frame
    // window. The sim's fire edge-latch (fireHeld) eats a tap whose step still
    // sees the latch UP: the refusal's own step raises it, and on a saturated
    // box the driver's observe+click round-trip fits inside one frame gap, so
    // the tap is consumed against the latch and NO event is ever pushed —
    // "no launch" with fired 0 -> 0 and ev=[go, denySeat] (nightly
    // 46214214175, after #3969's pre-stage wait). Settle first: wait for a
    // full step AFTER the refusal's tick — that step carries no fire input, so
    // the latch is down. Then tap, and re-tap while no launch is observable:
    // a starved box may still drop the tap, and the check must grade the
    // first real launch, never a silence. The log may already hold a launch
    // the wait missed — check it before re-clicking, so a retry never spends
    // a second interceptor on a tap that already fired.
    if (refusal) {
        for (let i = 0; i < 40; i++) {
            if ((await probe()).tick > refusal.tick + 1) break
            await wait(50)
        }
    }
    const fired0 = (await probe()).fired
    let own = null
    for (let attempt = 0; attempt < 3 && !own; attempt++) {
        if (attempt > 0) own = (await probe()).evLog.find((ev) => ev.type === 'ifire') || null
        if (!own) {
            await page.mouse.click(box0.left + (54 / 256) * box0.w, box0.top + (60 / 224) * box0.h)
            own = await waitEv((ev) => ev.type === 'ifire', 60)
        }
    }
    const fired = (await probe()).fired
    r.check('inside its own sector the partner fires freely', !!own && (own.bat === 0 || own.bat === 1) && fired > fired0,
        own ? `bat=${own.bat}` : `no launch — fired ${fired0} -> ${fired}, ev=${JSON.stringify((await probe()).evLog.slice(-5).map((e) => e.type))}`)

    // seat two: SATURATION lands on the amber east and the autopilot takes
    // the keys nobody is touching
    await ensureSetup({ wave: 1 })
    const s2 = await waitPlay(140)
    r.check('wave two belongs to seat two', !!s2 && s2.seat === 2, `seat=${(await probe()).seat}`)
    // seat two is the autopilot's watch: the human console is DARK — the
    // arcade's dead second panel. Not a refusal, silence: no launch on the
    // partner's sky while the autopilot holds it. (In 2 HUMAN the sector
    // law covers the same line out loud, with denySeat — proven above on
    // seat one's watch.)
    const evLen = (await probe()).evLog.length
    await page.mouse.click(box0.left + (20 / 256) * box0.w, box0.top + (60 / 224) * box0.h)
    await wait(1000)
    const after = await probe()
    const crossed = after.evLog.slice(evLen).some((e) => e.type === 'ifire' && e.tx < 100)
    r.check('the human console is dark on the autopilot watch', !crossed,
        crossed ? 'a human interceptor flew on the CPU seat\'s watch' : '')
    let cpuShot = false
    for (let i = 0; i < 200 && !cpuShot; i++) { cpuShot = (await probe()).intc.length > 0; if (!cpuShot) await wait(50) }
    r.check('the CPU seat fires with nobody touching the keys', cpuShot)
    const earned = await waitEv((ev) => ev.type === 'kill' && ev.seat === 2, 400)
    r.check('seat two bags kills on its own watch', !!earned, earned ? '' : JSON.stringify((await probe()).enemies.map((e) => e.kind)))
    r.check('the amber column paid up', (await probe()).pscore[1] > 0, `pscore=${JSON.stringify((await probe()).pscore)}`)

    // and the wheel comes off: the rig sets the mode directly (the M-key
    // cycle was proven above; forcing a second duo loss would need impacts
    // the rig's pokes deliberately skip)
    await setup({ mode: 'solo' })
    r.check('the arcade mode returns to SOLO cleanly', (await probe()).mode === 'solo', `mode=${(await probe()).mode}`)
}

r.check('zero page errors for the whole session', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
