// popexplay — the advisory browser driver for PRINCE OF PERSIA EX (stages 1 +
// 2a + 2b + 5-slice-1 of #7243): boot into the attract demo, real-key start,
// real-key run + jump, a staged fatal fall, the court restarting under the
// running hour — then the second court: the bottomless shaft and the spike
// crown killing in the browser, each restarting on the terrace; then the
// third court: the guard's wind-up, the held-block parry, the riposte that
// kills him and clears the post; then the twelfth: the vizier's bed waking
// near him, the telegraph at his pace, the parry and one gated cut — with
// zero page errors and screenshots for the eye — and the fury at three
// hearts: three cuts, the 'rage' beat in the browser — and the Guard Post's
// upside-down flask turning the court under an upright HUD.
// Needs `npm run dev` (or POPEX_URL).
import { launch, openGame, Report, opt } from './lib/harness.mjs'

const URL = process.env.POPEX_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/prince-of-persia-ex`
const r = new Report('popexplay')
const browser = await launch({ headless: opt(process.argv, '--headful', true) === false })
const page = await openGame(browser, { url: URL, hook: '__popexTest', start: false, viewport: { width: 960, height: 620 } })

const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const probe = () => page.evaluate(() => window.__popexTest.probe())
const hash = () => page.evaluate(() => window.__popexTest.hash())

// 1. attract: the demo is alive, and it is the game's own brain driving
let p = await probe()
r.check('boots into attract', p.attract === true && p.status === 'play', `attract=${p.attract} status=${p.status}`)
const h1 = await hash()
await page.waitForTimeout(700)
const h2 = await hash()
r.check('the court demonstrates itself (attract autopilot)', h1 !== h2, `hash ${h1} -> ${h2}`)
await page.screenshot({ path: 'scripts/.shots/popex-attract.png' })

// 2. any key starts the run
await page.keyboard.press('Space')
await page.waitForTimeout(250)
p = await probe()
r.check('any key starts the run', p.attract === false && p.status === 'play', `attract=${p.attract}`)
const clock0 = p.clock
// the hour is 216000 ticks — one hour at the 60 Hz clock the sim runs on
r.check('the hour begins at 60:00', clock0 > 215000 && clock0 <= 216000, `clock=${clock0}`)

// 2b. scout round 1 (#11529): the hour must stay visible while the run is on.
// The canvas fills the container, so the HUD row (hourglass + clock + court
// name, centred in canvas space: x 420-545 of 960, y 12-48 of 540) is the
// top-centre band of the canvas; the play pill (the attract card's button is
// unmounted now) docks top-right and must stay off that band. A pill
// re-docked top-centre reddens this.
const dock = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect()
    const pill = document.querySelector('[data-watch-toggle="1"]:not([data-watch-attract="1"])')
    if (!pill) return { hit: null, why: 'no play pill mounted' }
    const p = pill.getBoundingClientRect()
    const band = { x0: c.left + c.width * 0.4, x1: c.left + c.width * 0.6, y0: c.top, y1: c.top + c.height * 0.12 }
    const hit = p.left < band.x1 && p.right > band.x0 && p.top < band.y1 && p.bottom > band.y0
    return { hit, pill: [Math.round(p.left), Math.round(p.right), Math.round(p.top)], band: [Math.round(band.x0), Math.round(band.x1), Math.round(band.y1)] }
})
r.check('the watch pill stays off the hourglass HUD', dock.hit === false, JSON.stringify(dock))

// 3. real-key play: the run covers ground, a held jump leaves and lands
const x0 = p.x
await page.keyboard.down('ArrowRight')
await page.waitForTimeout(600)
p = await probe()
r.check('running covers ground', p.x > x0 + 60, `x ${x0.toFixed(1)} -> ${p.x.toFixed(1)}`)
await page.keyboard.down('Space')
await page.waitForTimeout(120)
const air = await probe()
r.check('the jump leaves the ground', !air.onGround, `state=${air.state} vy=${air.vy.toFixed(1)}`)
await page.keyboard.up('Space')
await page.waitForTimeout(900)
await page.keyboard.up('ArrowRight')
p = await probe()
r.check('the jump lands back on the floor', p.onGround, `state=${p.state} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-play.png' })

// 4. death: a staged fatal fall, then the court restarts under the hour
await page.evaluate(() => window.__popexTest.plunge())
let sawDying = false
for (let i = 0; i < 40 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('a deep fall is fatal', sawDying, `status=${p.status}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the court restarts him', p.status === 'play', `status=${p.status}`)
r.check('the death did not end the run (no lives)', p.hp === 3, `hp=${p.hp}`)
r.check('the hour kept running through the death', p.clock < clock0, `clock ${clock0} -> ${p.clock}`)
r.check('he is back at the start marker', Math.abs(p.x - 72) < 2 && Math.abs(p.y - 432) < 2, `x=${p.x.toFixed(1)} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-restart.png' })

// 4b. #8387: the thin lip is caught in the browser — the staged fall past the
// Night Court's floating lip (row 7 col 11, open air under it) hangs on its
// west face where the wall-face law used to drop him, and a real held Up
// climbs over onto the lip
await page.evaluate(() => window.__popexTest.lip())
let hung = false
for (let i = 0; i < 40 && !hung; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.hang) hung = true
}
r.check('the thin lip catches the fall', hung, `state=${p.state} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-lip-hang.png' })
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(600)
await page.keyboard.up('ArrowUp')
p = await probe()
r.check('the climb-over stands him on the lip', p.onGround && Math.abs(p.y - 7 * 48) < 2 &&
    p.x >= 11 * 48 - 2 && p.x <= 12 * 48 + 2,
    `state=${p.state} x=${p.x.toFixed(1)} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-lip-stand.png' })

// 4c. #8396: the pool's law in the browser — the staged three-floor fall over
// the Night Court's pool (row 8 cols 30-32, bedrock under it) is caught by
// the water at full health, and a real Space jump leaves the pool bottom the
// way floor should: upward
await page.evaluate(() => window.__popexTest.pool())
await page.waitForTimeout(250)
await page.screenshot({ path: 'scripts/.shots/popex-pool-air.png' })
let caught = false
for (let i = 0; i < 40 && !caught; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.onGround && p.state !== 'fall' && p.state !== 'jump') caught = true
}
r.check('the pool catches the three-floor fall', caught && p.hp === 3 &&
    Math.abs(p.y - 9 * 48) < 2 && !p.deathReason,
    `hp=${p.hp} y=${p.y.toFixed(1)} state=${p.state}`)
await page.screenshot({ path: 'scripts/.shots/popex-pool-catch.png' })
await page.keyboard.down('Space')
await page.waitForTimeout(120)
await page.keyboard.up('Space')
await page.waitForTimeout(300)
p = await probe()
r.check('the pool bottom is a floor — a real jump leaves it', p.y < 9 * 48 - 20,
    `state=${p.state} y=${p.y.toFixed(1)}`)

// 5. the second court: the shaft and the spikes kill in the browser too
await page.evaluate(() => window.__popexTest.goto(1))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the moon terrace', p.level === 1 && p.status === 'play', `level=${p.level} status=${p.status}`)
await page.screenshot({ path: 'scripts/.shots/popex-terrace.png' })
// the staged plunge drops at col 10 — solid ground on the first court, but a
// hole in the floor row here: the same fall, a different death
await page.evaluate(() => window.__popexTest.plunge())
sawDying = false
for (let i = 0; i < 60 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('the shaft is bottomless', sawDying && p.deathReason === 'void', `status=${p.status} why=${p.deathReason}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the shaft restarts him on the terrace', p.status === 'play' && p.level === 1, `status=${p.status} level=${p.level}`)
// and the crown: standing on the spike row kills — no safe rim
await page.evaluate(() => window.__popexTest.spike())
sawDying = false
for (let i = 0; i < 40 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('the spikes kill on contact', sawDying && p.deathReason === 'spike', `status=${p.status} why=${p.deathReason}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the spikes restart him on the terrace', p.status === 'play' && p.level === 1 && p.hp === 3, `status=${p.status} hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-spikes.png' })

// 6. the third court: the guard duel — telegraph, parry, riposte, death
await page.evaluate(() => window.__popexTest.goto(2))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the guard post', p.level === 2 && p.status === 'play' && p.guards.length === 3, `level=${p.level} guards=${p.guards.length}`)
// stage the prince a stride from the post (the audit's own staging), then let
// the guard notice him. Block goes up and stays up: the parry is sampled
// inside the swing window, so a held block catches the first wind-up (and
// any retry), and the riposte strikes underneath it.
await page.evaluate(() => window.__popexTest.duel())
await page.keyboard.down('ArrowUp')
let sawWind = false
let sawParry = false
for (let i = 0; i < 200 && !sawParry; i++) {
    await page.waitForTimeout(50)
    p = await probe()
    const gd = p.guards[0]
    if (gd.state === 'wind') sawWind = true
    if (gd.state === 'stunned') sawParry = true
}
r.check('the guard winds up before he swings', sawWind, `guards=${JSON.stringify(p.guards[0])}`)
r.check('a block held through the wind-up parries him', sawParry, `state=${p.guards[0].state}`)
await page.screenshot({ path: 'scripts/.shots/popex-parry.png' })
// riposte: every time he reels, strike — three hearts, three swings. Block
// stays held through wind-ups (the strike has no up-gate). Between reels the
// guard backs off out of blade range, and his wind-up whiffs at the old
// module's dead band (wind at REACH, blade at REACH-4 — the same 4 px the
// 1989 rebuild had); the faithful answer is footwork: step in during his cool
// beat, never during the wind-up, and block again before the blade starts.
let swings = 0
const seenStates = {}
for (let i = 0; i < 600 && !p.guards[0].dead; i++) {
    const gd = p.guards[0]
    seenStates[gd.state] = (seenStates[gd.state] || 0) + 1
    if (gd.state === 'stunned') {
        await page.keyboard.down('KeyX')
        await page.waitForTimeout(60)
        await page.keyboard.up('KeyX')
        swings++
        await page.waitForTimeout(300) // the live window plays out inside the reel
    } else if (gd.state === 'wind') {
        await page.waitForTimeout(50) // block is up — the parry samples inside
    } else if (Math.abs(gd.x - p.x) > 40) {
        // cool (or alert far out): step in, block off while walking
        await page.keyboard.up('ArrowUp')
        await page.keyboard.down('ArrowRight')
        for (let j = 0; j < 40; j++) {
            await page.waitForTimeout(20)
            const pr = await probe()
            if (Math.abs(pr.guards[0].x - pr.x) <= 40 || pr.guards[0].state === 'wind' || pr.guards[0].state === 'stunned') break
        }
        await page.keyboard.up('ArrowRight')
        await page.keyboard.down('ArrowUp')
    } else {
        await page.waitForTimeout(50)
    }
    p = await probe()
}
await page.keyboard.up('ArrowUp')
r.check('the riposte bites: three swings, three hearts', p.guards[0].hp === 0 && p.guards[0].dead,
    `hp=${p.guards[0].hp} swings=${swings} states=${JSON.stringify(seenStates)} end=${JSON.stringify(p.guards[0])} prince=${p.x.toFixed(0)},hp${p.hp},block=${p.block},strikeT=${p.strikeT}`)
r.check('the prince stands unharmed over the fallen guard', p.hp === 3, `hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-guarddown.png' })
// and the post clears: the relay of three promoted the escort the moment the
// duelist fell (#8211), and a promoted escort winds at point-blank — so the
// walk answers the relay the way the issue sanctions, with a staging hop past
// the melee: the prince stands east of the whole post (col 36, room 1), where
// the escort (room 0) cannot see him and the post guard is past its 240px
// sight, and the real-key walk east finishes the court at the exit (col 38).
// The clear card lifts on its own clock into the next court, so the held
// ArrowRight walks on — the proof is the clear itself (status 'clear', or the
// level already advanced past it).
await page.evaluate(() => window.__popexTest.stage(36))
await page.waitForTimeout(120)
await page.keyboard.down('ArrowRight')
let postCleared = false
for (let i = 0; i < 200 && !postCleared; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    postCleared = p.status === 'clear' || p.level > 2
}
await page.keyboard.up('ArrowRight')
r.check('the fallen post clears the court', postCleared, `status=${p.status} level=${p.level}`)
await page.screenshot({ path: 'scripts/.shots/popex-post-cleared.png' })

// 6c. #8201: the upside-down flask — the Guard Post's walk-row drink turns
// the court in the browser too. The relay of three turns the cols 1–27 walk
// into a duel maze (the duelist, the promoted escort, the standoff), so the
// walk answers it with the issue's staging hop: the prince stands at col 15,
// past the room-0 guards' 240px sight, and the real-key walk east carries him
// over the blue poison (the faithful drink), through the doorway and toward
// the violet flask at col 27 — but the post guard's patrol west limit stands
// in front of the flask, and a live guard is the corridor wall, so the armed
// stall-hop is the crossing and the drink can land mid-hop (the rebuild's
// grab has no onGround check). The probe watches the count, and the frame
// shows the inverted court under an upright HUD.
await page.evaluate(() => window.__popexTest.goto(2))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the guard post for the flask', p.level === 2 && p.status === 'play', `level=${p.level}`)
await page.evaluate(() => window.__popexTest.stage(15))
await page.waitForTimeout(120)
await page.keyboard.down('ArrowRight')
let turned = false
// the staging put the prince east of the low ledge (cols 10–11), so the walk
// to the flask runs clear of it — but the stall-hop stays armed: a prince
// stuck against anything hops free rather than waiting out the budget
let lastX = -1
let stuck = 0
for (let i = 0; i < 500 && !turned; i++) {
    await page.waitForTimeout(50)
    p = await probe()
    turned = p.flip > 0
    if (!turned) {
        stuck = Math.abs(p.x - lastX) < 1 ? stuck + 1 : 0
        lastX = p.x
        if (stuck > 8) {
            await page.keyboard.down('Space')
            await page.waitForTimeout(80)
            await page.keyboard.up('Space')
            stuck = 0
        }
    }
}
// the drink can land mid-hop, and that is the rebuild's own geometry: the
// post guard's patrol west limit stands in front of the flask, and a live
// guard is the corridor wall (stage 2b of #7243 — bodies do not pass
// bodies), so the stall-hop's hop is the crossing; the rebuild's grab has
// no onGround check, so a hop drinking near the apex is faithful. The
// sight-only proof is therefore taken after the prince settles: held Right
// keeps him running under the turned court, and the probe reads the
// grounded run the turn left untouched (the flip count still decays from
// 600, so the settled probe reads well above 500).
await page.waitForTimeout(450)
p = await probe()
await page.keyboard.up('ArrowRight')
r.check('the violet flask turns the court — the probe watches the count', turned && p.flip > 500, `flip=${p.flip}`)
r.check('the turn is sight-only — the prince still runs', p.onGround && p.vx > 0, `state=${p.state} vx=${p.vx.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-flip.png' })

// 6b. the twelfth court: the vizier — the waking bed, the telegraph at his
// pace, the parry and one cut of his six (the full duel is the Node audit's;
// the browser proves the bed, the look and the first exchange)
await page.evaluate(() => window.__popexTest.goto(11))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the throne room',
    p.level === 11 && p.status === 'play' && p.guards.length === 1 && p.guards[0].hp === 6,
    `level=${p.level} guards=${JSON.stringify(p.guards[0])}`)
r.check('the throne bed runs while the vizier stands in his own room', p.music === 'popThrone',
    `music=${p.music} room=${p.room}`)
await page.screenshot({ path: 'scripts/.shots/popex-throne.png' })
// block goes up before the staging: the parry is sampled inside the swing
// window, and a held block catches the first wind-up — the same hand the
// post duel uses, and the strike has no up-gate
await page.keyboard.down('ArrowUp')
await page.evaluate(() => window.__popexTest.duel())
await page.waitForTimeout(120)
p = await probe()
r.check("the vizier's bed wakes near the vizier", p.music === 'popJaffar',
    `music=${p.music} room=${p.room}`)
// the telegraph at the vizier's pace, and one cut of his six: block held
// through every wind-up, a strike under it every time he reels while he
// still carries all six. The poll catches the wind on the first cycle or
// the second (the first may finish inside the staging wait), and the cut
// lands early in the reel — the reach holds there, not later.
sawWind = false
sawParry = false
for (let i = 0; i < 400 && !(sawWind && sawParry && p.guards[0].hp === 5); i++) {
    const gd = p.guards[0]
    if (gd.state === 'wind') sawWind = true
    if (gd.state === 'stunned') {
        sawParry = true
        if (gd.hp === 6) {
            await page.keyboard.down('KeyX')
            await page.waitForTimeout(40)
            await page.keyboard.up('KeyX')
        }
    }
    await page.waitForTimeout(40)
    p = await probe()
}
await page.keyboard.up('ArrowUp')
r.check('the vizier winds up before he swings', sawWind, `guards=${JSON.stringify(p.guards[0])}`)
r.check('a block held through the wind-up parries the vizier', sawParry, `state=${p.guards[0].state}`)
r.check('the riposte bites the vizier — one cut of six', p.guards[0].hp === 5, `hp=${p.guards[0].hp}`)
r.check('the prince stands unharmed over the reeling vizier', p.hp === 3, `hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-vizier-cut.png' })

// #8189: the fury — the same hand lands two more cuts, and the flip shows:
// the state reads 'rage' at three hearts (the beat is twenty ticks — the
// poll sees it), the prince untouched, and the frame is kept for the eye
let sawRage = false
await page.keyboard.down('ArrowUp')
for (let i = 0; i < 1200 && !sawRage; i++) {
    const gd = p.guards[0]
    if (gd.state === 'stunned' && gd.hp >= 3) {
        await page.keyboard.down('KeyX')
        await page.waitForTimeout(40)
        await page.keyboard.up('KeyX')
    } else if (gd.state === 'rage') {
        sawRage = true
    } else if (Math.abs(gd.x - p.x) > 40) {
        // the cut knocked him back: step in, block off while walking
        await page.keyboard.up('ArrowUp')
        await page.keyboard.down('ArrowRight')
        for (let j = 0; j < 40; j++) {
            await page.waitForTimeout(20)
            const pr = await probe()
            if (Math.abs(pr.guards[0].x - pr.x) <= 40 ||
                ['wind', 'stunned', 'rage'].includes(pr.guards[0].state)) break
        }
        await page.keyboard.up('ArrowRight')
        await page.keyboard.down('ArrowUp')
    }
    await page.waitForTimeout(30)
    p = await probe()
}
await page.keyboard.up('ArrowUp')
r.check('the fury flips at three hearts — the beat shows in the browser',
    sawRage && p.guards[0].hp === 3, `sawRage=${sawRage} gd=${JSON.stringify(p.guards[0])}`)
r.check('the prince stands unharmed through the flip', p.hp === 3, `hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-fury.png' })

// 7. the whole drive left no trace in the console
r.check('zero page errors', errors.length === 0, errors.join(' | '))

r.exit(browser)