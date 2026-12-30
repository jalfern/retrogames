// ssxmodelcheck — proves the CC0 hero rider ships and poses as designed
// (#548): the GLB loads, every sim state maps to a distinct pose at
// chase-cam distance, real keys drive poses through the sim, and the game
// stays winnable with the hero rig in. Run with `npm run dev` up:
//   npm run ssxmodelcheck   (DEV_PORT overrides the port)

import { launch, requireDevServer, Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const URL = process.env.SSX_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/ssx?lite=1`
const POSES = ['stand', 'tuck', 'crouch', 'air', 'grab', 'tumble',
    'grabFlat', 'grabIndy', 'grabMethod', 'grabSalis', 'grabNose', 'grabTail']
const NEIGHBOURS = [
    ['stand', 'crouch'], ['crouch', 'tuck'], ['tuck', 'air'],
    ['air', 'grab'], ['grab', 'tumble'], ['stand', 'air'],
    // #791 slice 6: the six named grabs read as six bodies, not one pose
    ['grabFlat', 'grabIndy'], ['grabIndy', 'grabMethod'], ['grabSalis', 'grabFlat'], ['grabNose', 'grabTail'],
]
const DIFF_MIN = 40
// #9771: the mirror pair — flat (left reach, +yaw twist) vs indy (right
// reach, -yaw twist) — narrows under the #967/#971/#980 arm IK: both reach
// hands snap onto the same nose-edge band, so the crop keeps only the torso
// twist and the elbow side. Measured separation 22.0–34.0 counts against a
// 4.0 same-pose noise floor (three stable re-captures, drift 0.0; the run1
// 22.0 and the probe 34.0 differ only by where the demo hero stands when the
// pause lands). 12 = half the worst separation, 3x the noise. The reach-side
// law itself is gated precisely by REACH_HAND below (flat=l, indy=r, d<=0.2).
const DIFF_MIN_PAIR = { 'grabFlat|grabIndy': 12 }
const SETTLE = 900

const chanDiff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0)

// #11135: the stick pad's verb row is DECLARED once in src/games/SSX/index.jsx
// and rendered from that one literal (data-ssx-trick={code}). Derive the
// expected set from the declaration so the next verb join cannot stale these
// legs silently the way #10692's PUNCH staled them at 5 chips — the DOM is
// checked against the source, and a declaration the check cannot read fails
// loud (exit 2), never passes.
// (import.meta.dirname, not `new URL` — this file shadows the global URL with
// the dev-server address string.)
const srcText = readFileSync(join(import.meta.dirname, '..', 'src', 'games', 'SSX', 'index.jsx'), 'utf8')
const rowMatch = srcText.match(/\[\['JUMP', 'Space'\][^\n]*?\]\]/)
const padCodes = rowMatch ? [...rowMatch[0].matchAll(/\['[A-Z]+', '([A-Za-z]+)'\]/g)].map((m) => m[1]) : null
if (!padCodes || padCodes.length === 0) {
    console.error('ssxmodelcheck: cannot derive the stick-pad verb row from src/games/SSX/index.jsx — the literal moved or changed shape; update the derivation (loud, by design).')
    process.exit(2)
}

const r = new Report('ssxmodelcheck')
await requireDevServer(URL)
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 900, height: 640 } })
let pageErrors = 0
page.on('pageerror', () => { pageErrors++ })
// #11135: the board rack (#11055) multiplies a board mod onto the human
// seats, and a fresh browser's default is the rack's FIRST board — FREESTYLE
// (top x0.96, "TURNS + TRICK LINES"). The CPU field's pace is ABSOLUTE
// (sim.js: CFG.top * PACE[seat]), so the hero's 4% top deficit flips the
// seed-0 tournament from champion to 2nd — 21/30, proven both on the clean
// state and from this page's live state (none/BX/ALPINE all win, FREESTYLE
// is the one losing strapping). The rack is a player choice; the witness
// straps BX — "A BALANCE OF BOTH", gate 0 (rides from the first boot), top
// x1.01, the closest strapping to the class stats this leg's premise was
// written against. It rides the saved-pick localStorage — the same door a
// real player's pick does (progress.js loadBoard).
await page.addInitScript(() => { try { localStorage.setItem('ssx.board.v1', JSON.stringify('BX')) } catch { /* private mode */ } })
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })

const sig = () => page.evaluate(() => {
    const c = document.querySelector('canvas[data-ssx-stage]')
    const t = document.createElement('canvas')
    t.width = 40; t.height = 40
    const x = t.getContext('2d')
    // tight crop on the hero — the pack crowd (#620) must not enter the
    // pose-diff window, or rider colour noise masquerades as pose motion
    x.drawImage(c, c.width * 0.44, c.height * 0.54, c.width * 0.12, c.height * 0.26, 0, 0, 40, 40)
    const d = x.getImageData(0, 0, 40, 40).data
    const rows = new Array(40).fill(0); const cols = new Array(40).fill(0)
    for (let py = 0; py < 40; py++) {
        for (let px = 0; px < 40; px++) {
            const i = (py * 40 + px) * 4
            const g = d[i] * 0.34 + d[i + 1] * 0.5 + d[i + 2] * 0.16
            if (g < 150) { rows[py]++; cols[px]++ }
        }
    }
    return [...rows, ...cols]
})

await page.keyboard.press('ArrowRight')
// #780: the heat now opens on a summit-vista countdown — capture poses only
// once the run phase has started and the swoop has landed, or the hero sits
// 30 m away on the vista and pose diffs measure snow, not the rig.
await page.waitForFunction(() => window.__ssxTest.cam().phase === 'run', null, { timeout: 8000 }).catch(() => {})
// #975: the shelf swap is async and now visibly replaces primitives — settle
// the world before any pixel signature, or the swap lands between two "same"
// captures and reads as pose noise.
await page.waitForFunction(() => window.__ssxTest.shelf().attached, null, { timeout: 25000 }).catch(() => {})
await page.waitForTimeout(1600)

// #1621: the summit cloud sea — mounted below the gate, and the board breaks
// through it on the drop (one-shot mist burst + whoosh in the renderer).
const cld = await page.evaluate(() => window.__ssxTest.clouds())
r.check('#1621 the cloud sea is mounted at the gate (>=40 puffs)', cld && cld.count >= 40, JSON.stringify(cld))
r.check('#1621 the layer hangs below the gate altitude', !!(cld && cld.top < cld.gateY && cld.layerY < cld.top), JSON.stringify(cld))
const cloudPunched = await page.waitForFunction(() => window.__ssxTest.clouds().punched, null, { timeout: 20000 }).then(() => true).catch(() => false)
r.check('#1621 the board breaks through the sea on the drop', cloudPunched)

r.check('hero GLB loads (>=40 bones)', await page.waitForFunction(() => window.__ssxTest.hero().ready, null, { timeout: 15000 }).then(() => page.evaluate(() => window.__ssxTest.hero().bones)).then((n) => n >= 40).catch(() => false))

// #975: the shelf swap keeps its promises in a real browser — the day glade
// lands as shelf GLBs (it used to be deleted by the swap), and once every
// model arrives not a single primitive placeholder is left standing.
let shelfSnap = null
await page.waitForFunction(() => window.__ssxTest.shelf().attached, null, { timeout: 25000 }).catch(() => {})
await page.waitForTimeout(1200)
shelfSnap = await page.evaluate(() => window.__ssxTest.shelf())
r.check('#975 shelf attached: >=60 GLB clones in the world', shelfSnap.attached && shelfSnap.models >= 60, JSON.stringify(shelfSnap))
r.check('#975 the day glade is plan data: >=14 slots on the day course', shelfSnap.gladeN >= 14, JSON.stringify(shelfSnap))
r.check('#975 full shelf leaves zero placeholders (glade included)', shelfSnap.ph === 0 && shelfSnap.gladePh === 0, JSON.stringify(shelfSnap))

const pressQuestion = async () => {
    await page.keyboard.down('Shift')
    await page.keyboard.press('Slash')
    await page.keyboard.up('Shift')
}

await pressQuestion()
await page.waitForTimeout(400)

// On software GL the six rigs can take seconds to converge (blend lerp is
// per RENDER frame); wait-until-still beats a fixed settle at any box speed.
const settle = async () => {
    let prev = await sig()
    for (let i = 0; i < 24; i++) {
        await page.waitForTimeout(250)
        const s = await sig()
        if (chanDiff(prev, s) < 6) return s
        prev = s
    }
    return prev
}

const poseNames = {}
const pauseTick = await page.evaluate(() => window.__ssxTest.probe().tick)
const sigs = {}
for (const p of POSES) {
    await page.evaluate((n) => window.__ssxTest.setPose(n), p)
    sigs[p] = await settle()
    poseNames[p] = await page.evaluate(() => window.__ssxTest.hero().pose)
}
await page.evaluate(() => window.__ssxTest.setPose('stand'))
const standB = await settle()
for (const p of POSES) r.check(`pose override "${p}" reaches hero`, poseNames[p] === p, poseNames[p])

const same = chanDiff(sigs.stand, standB)
r.check('paused during pose capture (tick frozen)', (await page.evaluate(() => window.__ssxTest.probe().tick)) === pauseTick)
r.check('paused scene is stable (same-pose diff small)', same < 8, same.toFixed(2))

for (const [a, b] of NEIGHBOURS) {
    const d = chanDiff(sigs[a], sigs[b])
    const floor = DIFF_MIN_PAIR[`${a}|${b}`] ?? DIFF_MIN
    r.check(`poses ${a} vs ${b} distinct`, d > floor, `diff ${d.toFixed(1)} (floor ${floor})`)
}

await pressQuestion()
await page.evaluate(() => window.__ssxTest.setPose(null))
await page.waitForFunction(() => window.__ssxTest.probe().tick > 300, null, { timeout: 15000 })
await page.waitForTimeout(200)

// #9771: the boot lands on SELECT — its demo sim runs (the pose capture above
// rode it) but keys never reach a sim there: ArrowRight/Space belong to the
// menu, and the old ArrowUp/Space legs below read the menu's no-ops as rig
// failures. Space confirms the venue — the session's first ride is always the
// warmup practice slope (sim.js: "Warmup stays solo"), and the practice line
// chains straight into heat 1 (#8002 item 5). place() (#8544 QA hook) drops
// the rider just short of the practice line so the chain fires in seconds
// instead of the ~38 s descent; the rig legs then run on the real 6-rider race
// they were always meant to test.
await page.keyboard.press('Space')
await page.waitForFunction(() => {
    const p = window.__ssxTest.probe()
    return p.screen === 'play' && p.mode === 'warmup'
}, null, { timeout: 15000 })
await page.evaluate(() => window.__ssxTest.place(733, 12))
await page.waitForFunction(() => {
    const p = window.__ssxTest.probe()
    return p.screen === 'play' && p.mode === 'race' && p.phase === 'run' && window.__ssxTest.riders().length === 6
}, null, { timeout: 30000 })

// real keys on the race — tuck is a held input (sim.js: r.tuck = !!inp.tuck)
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(600)
const tk = await page.evaluate(() => ({ p: window.__ssxTest.probe().p.tuck, h: window.__ssxTest.hero().pose }))
r.check('real ArrowUp -> sim tuck -> hero tuck', tk.p === true && tk.h === 'tuck', JSON.stringify(tk))
await page.keyboard.up('ArrowUp')

// #9771: a second, different Space — on the race this is the jump-charge
// input (hold compresses, release snaps the ollie); heroPose only maps it to
// crouch while the rider is grounded (tumble/air/grab precede it), and the
// start slope is clean this early in the run.
await page.keyboard.down('Space')
await page.waitForTimeout(350)
const cr = await page.evaluate(() => ({ h: window.__ssxTest.hero().pose }))
r.check('real Space charge -> hero crouch', cr.h === 'crouch', JSON.stringify(cr))
await page.keyboard.up('Space')

const t0 = await page.evaluate(() => window.__ssxTest.probe().tick)
await page.waitForTimeout(500)
const t1 = await page.evaluate(() => window.__ssxTest.probe().tick)
r.check('sim still runs with hero rig', t1 > t0, `${t0} -> ${t1}`)

// #620: the CPU field — five more rigged bodies, posed by the same pipeline.
const packOk = await page.waitForFunction(
    () => window.__ssxTest.riders().every((x) => x.hero === 1), null, { timeout: 20000 },
).then(() => true).catch(() => false)
const pack = await page.evaluate(() => window.__ssxTest.riders())
r.check('all six riders load real rigs', packOk, JSON.stringify(pack.map((x) => x.hero)))
r.check('every pack rig carries the full skeleton', pack.every((x) => x.bones >= 40), JSON.stringify(pack.map((x) => x.bones)))
await page.evaluate(() => window.__ssxTest.setPose('tuck'))
await page.waitForTimeout(SETTLE)
const posed = await page.evaluate(() => window.__ssxTest.riders())
r.check('pose override reaches all six riders', posed.every((x) => x.pose === 'tuck'), JSON.stringify(posed.map((x) => x.pose)))
await page.evaluate(() => window.__ssxTest.setPose(null))
const fps = await page.evaluate(() => window.__ssxTest.fps())
r.check('six skinned riders hold a renderable frame rate (>= 8 fps under software GL)', fps >= 8, `${fps} fps`)

// #11135 premise, re-recorded: the race is winnable with the hero rider
// carrying the strap this page sets (BX, above). The leg still guards
// balance — a sim drift that makes the field unbeatable on BX turns it red
// again. FREESTYLE (the fresh-browser default) is the one losing strapping
// on the default venue: a rack trade-off, recorded here so the next rotation
// does not re-hunt it.
const prog = await page.evaluate(() => window.__ssxTest.prognose())
r.check('race still winnable with hero rider', String(prog).startsWith('WINNABLE'), String(prog))

// #615 rider polish: grab depth, boot weld, Idle breath, per-rider liveries,
// per-theme contact shadow. Bone keys must be the GLTF-sanitised runtime names
// ("foot.l" -> "footl"): dotted keys were silently no-op offsets once.
const dotted = await page.evaluate(() => window.__ssxTest.boneNames().filter((k) => k.includes('.')))
r.check('hero bone keys carry no dots (GLTF sanitised)', dotted.length === 0, JSON.stringify(dotted))

await pressQuestion()
await page.waitForTimeout(300)

const poseProbe = async (p) => {
    await page.evaluate((n) => window.__ssxTest.setPose(n), p)
    let prev = null
    for (let i = 0; i < 28; i++) {
        await page.waitForTimeout(250)
        const g = await page.evaluate(() => JSON.stringify(window.__ssxTest.grabReach()))
        if (prev === g) break
        prev = g
    }
    return {
        grab: await page.evaluate(() => window.__ssxTest.grabReach()),
        boot: await page.evaluate(() => window.__ssxTest.bootClear()),
    }
}

// #883: the ankle IK solves the weld per frame, so every hero pose must keep
// the boots on the deck — not just the four the old gate measured. Tumble is
// exempt: a crash peeling the feet off the board is the point.
for (const p of POSES.filter((x) => x !== 'tumble')) {
    const { boot } = await poseProbe(p)
    const welded = ['l', 'r'].every((s) => boot[s] <= 0.02 && boot[s] >= -0.06)
    r.check(`boots stay welded to the deck in ${p}`, welded, JSON.stringify(boot))
}
const gp = await poseProbe('grab')
const reachOk = gp.grab.l && gp.grab.r && gp.grab.l.d <= 0.3 && gp.grab.r.d <= 0.3
r.check('grab pose reaches the nose-edge band (both hands)', reachOk,
    `l ${gp.grab.l?.d} r ${gp.grab.r?.d}`)

// #967: named-grab reach hands are IK-solved onto the band, not hand-tuned.
// Indy/Flat reach (and the generic grab) land on it via the scapula-drop;
// #971 added the spine side-flex so Method (the one-arm back-cross) closes the
// last span; #980 fixes the roll-space→parent-space conversion the solve's
// final block was skipping — Salis, the mirrored cross whose span closes at
// the elbow, was frozen 0.41 m out by the degenerate directions. Mutants: drop
// solveGrabHand → all gated hands red (0.44–0.68 baseline); disable the
// side-flex block → Method red (~0.34) while Indy/Flat stay green; feed
// roll-space points straight into worldToLocal (the pre-#980 block) → Salis
// red ~0.41 while Method/Indy/Flat stay green.
const REACH_HAND = { grabFlat: 'l', grabIndy: 'r', grabMethod: 'r', grabSalis: 'l' }
for (const [p, side] of Object.entries(REACH_HAND)) {
    const { grab } = await poseProbe(p)
    const d = grab[side]?.d
    r.check(`${p} reach hand touches the nose-edge band (arm IK)`, Number.isFinite(d) && d <= 0.2, `${side} ${d}`)
}
const gpNose = await poseProbe('grabNose')
r.check('grabNose reach hand lands on the band (IK tightens the posed 0.18)', gpNose.grab.l?.d <= 0.12, `l ${gpNose.grab.l?.d}`)

const breath = await page.evaluate(() => window.__ssxTest.standBreath())
r.check('stand pose breathes (Idle ring moves the rig)', breath !== null && breath >= 0.015, String(breath))

const boards = await page.evaluate(() => window.__ssxTest.boardInfo())
r.check('all six boards carry a livery decal', boards.every((b) => b.decal === true), JSON.stringify(boards.map((b) => b.decal)))
r.check('board bib numbers are unique per rider', new Set(boards.map((b) => b.num)).size === 6, JSON.stringify(boards.map((b) => b.num)))

// #986: the pack casts real shadow-mapped shadows — the fake blob ellipse
// (#548/#615) is gone. Mutants: drop `renderer.shadowMap.enabled` (or
// `sun.castShadow`) → the caster check goes red; pin `sun.target` at the
// origin instead of following the pack → the follow check goes red once the
// run has left the start gate.
const shadowBy = {}
for (const t of ['day', 'night', 'dusk']) {
    await page.evaluate((th) => window.__ssxTest.setTheme(th), t)
    await page.waitForTimeout(400)
    shadowBy[t] = await page.evaluate(() => window.__ssxTest.shadowInfo())
}
await page.evaluate(() => window.__ssxTest.setTheme('day'))
await page.waitForTimeout(300)
const shd = shadowBy.day
r.check('sun is a real shadow caster, not a fake blob',
    shd.enabled && shd.lightCast && shd.blob === false && shd.casters >= 8, JSON.stringify(shd))
r.check('terrain receives the cast shadows', shd.receivers >= 1, `receivers ${shd.receivers}`)
// #9771: the ortho pin was stale, not drifting — #5746 deliberately widened
// the shadow box from ±16 m to ±26 m so the pack keeps its own shadow on the
// whole course. The tightness law is carried by follow (hero vs sun-target
// distance; sun.target follows g.riders[0], so structurally ~0).
r.check('shadow box follows the pack tightly', Math.abs(shd.follow) < 2 && shd.ortho <= 26 && shd.mapSize >= 512,
    JSON.stringify({ follow: shd.follow, ortho: shd.ortho, mapSize: shd.mapSize }))
r.check('shadow light is per-theme',
    new Set(['day', 'night', 'dusk'].map((t) => `${shadowBy[t].sun}/${shadowBy[t].hemi}`)).size === 3,
    JSON.stringify(Object.fromEntries(Object.entries(shadowBy).map(([t, v]) => [t, `${v.sun}/${v.hemi}`]))))
// ---- #844: touch trick-pad + wipeout scene (fresh page, pad forced on) ----
// #9771: the old flow missed two things. SSX's pad default is 'full'
// (games.js #3108), which unmounts BOTH the stick and the trick row — and
// the page never left SELECT, where `play` is false, so nothing mounted and
// every leg below read nulls. ?padtype=stick forces the mount type
// (urlPadType wins over storage; stick is in the game's supports), and
// Space confirms the venue so the pad appears over the warmup run — solo,
// on the slope, which is all these legs need.
const page2 = await browser.newPage({ viewport: { width: 480, height: 800 } })
page2.on('pageerror', () => { pageErrors++ })
await page2.goto(`${URL}&touchpad=1&padtype=stick`, { waitUntil: 'load' })
await page2.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
r.check('touch trick-pad layer mounts (?touchpad=1)', await page2.evaluate(() => window.__ssxTest.touchpad()))
await page2.keyboard.press('ArrowRight')
await page2.waitForFunction(() => window.__ssxTest.cam().phase === 'run', null, { timeout: 10000 }).catch(() => {})
await page2.keyboard.press('Space')
await page2.waitForFunction(() => {
    const p = window.__ssxTest.probe()
    return p.screen === 'play' && p.phase === 'run'
}, null, { timeout: 15000 })
await page2.waitForTimeout(1200)
const trBtns = await page2.evaluate(() => Array.from(document.querySelectorAll('[data-ssx-trick]')).map((b) => b.dataset.ssxTrick))
// #10021 scout round 12: the STICK arm swaps the VC bar for the game-side pad,
// so the pad itself must carry the ride verbs — registry law "codes are
// identical across types" (#3108). TILT keeps three (its VC bar owns A/B).
// #11135: the expected set is derived from the declared row above, not
// hardcoded — #10692's PUNCH join staled this leg at 5 chips.
r.check('stick pad carries JUMP/BST + GRAB/FLIP/INV/PUNCH (FRNT retired — #894 tilt steers flips; verbs joined #10021, PUNCH #10692, set derived #11135)',
    trBtns.join(',') === padCodes.join(','), trBtns.join(','))

// #894: the physical analogue stick — always-visible base + knob; x is analog
// steer depth (through the #791 press ramp), y tilt picks body verbs.
const stickBox = await page2.evaluate(() => {
    const b = document.querySelector('[data-ssx-stick]')
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }
})
r.check('analog stick mounts on the touch pad (always-visible, ≥110px)', !!stickBox && stickBox.w >= 110, JSON.stringify(stickBox))
if (stickBox) {
    const knobAt = () => page2.evaluate(() => {
        const k = document.querySelector('[data-ssx-stick-knob]')
        return k ? getComputedStyle(k).transform : null
    })
    r.check('stick knob rests at the base centre', (await knobAt()) === 'none' || /matrix\(1, 0, 0, 1, -22, -22\)|matrix\(1, 0, 0, 1, -2[0-9](\.[0-9]+)?, -2[0-9](\.[0-9]+)?\)/.test(await knobAt() || ''), await knobAt())
    // depth: shallow tilt ≠ deep tilt, and past the rim the input saturates
    await page2.mouse.move(stickBox.x, stickBox.y)
    await page2.mouse.down()
    await page2.mouse.move(stickBox.x + 20, stickBox.y, { steps: 4 })
    const shallow = await page2.evaluate(() => window.__ssxTest.stick())
    await page2.mouse.move(stickBox.x + 60, stickBox.y, { steps: 4 })
    const deep = await page2.evaluate(() => window.__ssxTest.stick())
    await page2.mouse.move(stickBox.x + 140, stickBox.y, { steps: 4 })
    const past = await page2.evaluate(() => window.__ssxTest.stick())
    await page2.mouse.up()
    const rest = await page2.evaluate(() => window.__ssxTest.stick())
    r.check('stick depth is analog: shallow < deep, saturating at ±1',
        shallow.active && deep.active && deep.x > shallow.x + 0.2 && shallow.x > 0.3 && shallow.x < 0.9 && past.x === 1,
        JSON.stringify({ shallow: shallow.x, deep: deep.x, past: past.x }))
    r.check('stick releases to center — depth clears', !rest.active && rest.x === 0, JSON.stringify(rest))
    // steer sign: holding the stick right actually moves the rider +x
    const x0 = await page2.evaluate(() => window.__ssxTest.probe().p.x)
    await page2.mouse.move(stickBox.x, stickBox.y)
    await page2.mouse.down()
    await page2.mouse.move(stickBox.x + 40, stickBox.y, { steps: 6 })
    await page2.waitForTimeout(700)
    const steerNow = await page2.evaluate(() => ({ x: window.__ssxTest.probe().p.x, st: window.__ssxTest.stick(), press: window.__ssxTest.probe().p.press }))
    await page2.mouse.up()
    r.check('stick right carves right (+x) at depth — press ramps through the sim',
        steerNow.st.x >= 0.9 && steerNow.x > x0 + 0.05 && Math.abs(steerNow.st.y) < 0.4 && steerNow.press > 0.5,
        JSON.stringify({ dx: +(steerNow.x - x0).toFixed(3), st: steerNow.st, press: +steerNow.press.toFixed(2) }))
    // body verbs: forward tilt tucks + arms a FRONT flip; back tilt scrubs
    await page2.mouse.move(stickBox.x, stickBox.y)
    await page2.mouse.down()
    await page2.mouse.move(stickBox.x, stickBox.y - 26, { steps: 4 })
    const fwd = await page2.evaluate(() => window.__ssxTest.stick())
    await page2.mouse.move(stickBox.x, stickBox.y + 26, { steps: 4 })
    const back = await page2.evaluate(() => window.__ssxTest.stick())
    await page2.mouse.up()
    r.check('tilt forward tucks + commits FRONT (dir 2); tilt back scrubs (dir 1)',
        fwd.tuck && !fwd.scrub && fwd.flipDir === 2 && back.scrub && !back.tuck && back.flipDir === 1,
        JSON.stringify({ fwd, back }))
}

const btnBox = async (code) => page2.evaluate((c) => {
    const b = document.querySelector(`[data-ssx-trick="${c}"]`)
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}, code)

const grabBtn = await btnBox('KeyX')
const flipBtn = await btnBox('KeyZ')
const invBtn = await btnBox('KeyV')
r.check('trick buttons are on-screen', !!(grabBtn && flipBtn && invBtn),
    JSON.stringify({ grabBtn, flipBtn, invBtn }))

if (grabBtn) {
    // #9829 item 1: GRAB left the held-key set — the chip pulses the sim
    // latch instead (one input tick per tap, so a tap that fits inside one
    // frame gap still banks; the airTrick leg below proves the latch, the
    // trusted-touch tap leg below proves the finger's own gesture). A chip
    // press must NOT touch the held-key set any more.
    await page2.mouse.move(grabBtn.x, grabBtn.y)
    await page2.mouse.down()
    const held = await page2.evaluate(() => window.__ssxTest.keys.has('KeyX'))
    await page2.mouse.up()
    const rel = await page2.evaluate(() => window.__ssxTest.keys.has('KeyX'))
    r.check('GRAB chip pulses the latch, not the held-key set (#9829 item 1)', !held && !rel, `${held}/${rel}`)
}
if (flipBtn) {
    await page2.mouse.move(flipBtn.x, flipBtn.y)
    await page2.mouse.down()
    const held = await page2.evaluate(() => window.__ssxTest.keys.has('KeyZ'))
    await page2.mouse.up()
    const rel = await page2.evaluate(() => window.__ssxTest.keys.has('KeyZ'))
    r.check('FLIP button press reaches the held-key set', held && !rel, `${held}/${rel}`)
}

// #10021 scout round 12: the verbs the STICK arm used to lack must exist AND
// fly — a chip that only lights is the same gap as no chip.
const jumpBtn = await btnBox('Space')
const bstBtn = await btnBox('ShiftLeft')
r.check('JUMP/BST chips are on-screen (#10021)', !!(jumpBtn && bstBtn), JSON.stringify({ jumpBtn, bstBtn }))
if (jumpBtn) {
    // grounded first: the course's kickers auto-launch, and an air check that
    // passes on pre-existing air proves nothing.
    await page2.waitForFunction(() => !window.__ssxTest.probe().p.air, null, { timeout: 4000 }).catch(() => {})
    await page2.mouse.move(jumpBtn.x, jumpBtn.y)
    await page2.mouse.down()
    const held = await page2.evaluate(() => window.__ssxTest.keys.has('Space'))
    // hold so the sim SEES the crouch (a sub-frame tap never sets r.crouch,
    // and the release pop — vy = 3 + crouchT*4 — never fires); 500 ms gives
    // vy≈5, ~0.45 s of air at G=22.
    await page2.waitForTimeout(500)
    await page2.mouse.up() // the ollie pops on release
    const rel = await page2.evaluate(() => window.__ssxTest.keys.has('Space'))
    const flew = await page2.waitForFunction(() => window.__ssxTest.probe().p.air, null, { timeout: 3000 }).then(() => true).catch(() => false)
    r.check('JUMP chip ollies — held-key set + the sim leaves the ground (#10021)', held && !rel && flew, `${held}/${rel}/air=${flew}`)
}
if (bstBtn) {
    await page2.evaluate(() => window.__ssxTest.meterFull())
    await page2.mouse.move(bstBtn.x, bstBtn.y)
    await page2.mouse.down()
    await page2.waitForTimeout(600)
    const q = await page2.evaluate(() => ({ held: window.__ssxTest.keys.has('ShiftLeft'), boost: window.__ssxTest.probe().p.boost, meter: window.__ssxTest.probe().p.meter }))
    await page2.mouse.up()
    r.check('BST chip drains the full meter into boost (#10021)', q.held && q.boost === true && q.meter < 100,
        JSON.stringify({ held: q.held, boost: q.boost, meter: Math.round(q.meter) }))
}

// mid-air: GRAB button latches a real grab in the sim; INV then rolls the
// board (the grab stays latched after the button lifts, exactly as on keys).
// NOTE the probe's grab field swap: p.grabKind carries the latch (r.grab),
// p.grab carries the kind — read grabKind/grabName for "grabbed".
const airTrick = async () => {
    await page2.evaluate(() => { window.__ssxTest.keys.delete('KeyX'); window.__ssxTest.keys.delete('KeyV') })
    await page2.keyboard.down('Space')
    await page2.waitForTimeout(600)
    await page2.keyboard.up('Space')
    if (!grabBtn || !invBtn) return null
    await page2.mouse.move(grabBtn.x, grabBtn.y)
    await page2.mouse.down()
    await page2.waitForTimeout(100)
    const g1 = await page2.evaluate(() => window.__ssxTest.probe().p)
    await page2.mouse.up()
    await page2.mouse.move(invBtn.x, invBtn.y)
    await page2.mouse.down()
    await page2.waitForTimeout(150)
    const g2 = await page2.evaluate(() => window.__ssxTest.probe().p)
    await page2.mouse.up()
    return { g1, g2 }
}
let air = null
for (let i = 0; i < 3 && !(air && air.g1.air && air.g1.grabKind === 1 && Math.abs(air.g2.invert) > 1); i++) {
    air = await airTrick()
    if (!air) break
    await page2.waitForTimeout(300)
}
r.check('mid-air GRAB button banks a grab in the sim', !!(air && air.g1.air && air.g1.grabKind === 1 && air.g1.grabName),
    JSON.stringify(air && { air: air.g1.air, grabKind: air.g1.grabKind, grabName: air.g1.grabName }))
r.check('INV button rolls the board (invert) after the grab', !!(air && Math.abs(air.g2.invert) > 1),
    air ? String(air.g2.invert.toFixed(1)) : 'no air')

// #9829 item 1: the trusted-touch TAP leg — the gesture a finger actually
// makes. A CDP touchStart+touchEnd pair on the GRAB chip (0 ms hold in the
// worst case — the pair fits inside ONE frame gap, the starvation the
// round-8 leg saw pay a bare AIR) latches the sim grab, the chip's light
// follows the latch, a second tap lets go mid-air, and a single tap's grab
// banks at landing end to end.
const tapClient = await page2.context().newCDPSession(page2)
const tapGrab = async () => {
    await tapClient.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: grabBtn.x, y: grabBtn.y }] })
    await tapClient.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
const tapJump = async () => {
    await page2.evaluate(() => { window.__ssxTest.keys.delete('KeyX'); window.__ssxTest.center() })
    await page2.keyboard.down('Space')
    await page2.waitForTimeout(500)
    await page2.keyboard.up('Space')
    await page2.waitForTimeout(250)
}
const lampLit = async () => {
    await page2.waitForTimeout(120) // the latch-light sync rides the next frame
    return page2.evaluate(() => {
        const b = document.querySelector('[data-ssx-trick="KeyX"]')
        return !!b && b.className.includes('bg-cyan-400')
    })
}
let tapBank = null
for (let i = 0; i < 3 && !tapBank; i++) {
    await tapJump()
    const mid = await page2.evaluate(() => window.__ssxTest.probe().p)
    if (!mid.air || mid.grabKind !== 0) { await page2.waitForTimeout(300); continue }
    await tapGrab()
    const after = await page2.evaluate(() => window.__ssxTest.probe().p)
    await page2.waitForFunction(() => !window.__ssxTest.probe().p.air, null, { timeout: 6000 }).catch(() => {})
    const landed = await page2.evaluate(() => window.__ssxTest.probe().p)
    if (after.air && after.grabKind === 1 && /INDY|MUTE|METHOD|SALISBURY|NOSEGRAB|TAILGRAB/.test(landed.lastTrick || '')) {
        tapBank = { mid, after, landed }
    }
    await page2.waitForTimeout(300)
}
r.check('trusted-touch TAP banks a grab at landing with no held key (#9829 item 1)',
    !!tapBank, JSON.stringify(tapBank ? { latch: tapBank.after.grabKind, trick: tapBank.landed.lastTrick } : 'no air'))
let tapRel = null
for (let i = 0; i < 4 && !tapRel; i++) {
    await tapJump()
    const mid = await page2.evaluate(() => window.__ssxTest.probe().p)
    if (!mid.air || mid.grabKind !== 0) { await page2.waitForTimeout(300); continue }
    await tapGrab()
    await tapGrab() // the second tap: let go — the count pulse toggles twice even inside one frame gap
    await page2.waitForTimeout(60)
    const rel = await page2.evaluate(() => window.__ssxTest.probe().p)
    const unlit = await lampLit()
    // air STILL true at the probe: the latch went off mid-air, so only the
    // second tap could have done it (a landing would have ended the airtime)
    if (rel.air && rel.grabKind === 0 && !unlit) tapRel = { air: rel.air, latch: rel.grabKind, lampOff: !unlit }
    await page2.waitForTimeout(300)
}
r.check('a second tap releases the latch in the air and the lamp follows (#9829 item 1)',
    !!tapRel, JSON.stringify(tapRel || 'no clean in-air tap/release pair'))

// #894 (the #873 answer): the FLIP button ALONE throws the back flip (the
// ledger goes positive); FLIP held WITH a forward stick tilt commits the FRONT
// flip (ledger negative) — one button, the tilt steers the direction, so the
// whole flip economy reaches touch without the retired FRNT key.
const tiltFlip = async (tiltFwd) => {
    await page2.evaluate(() => { window.__ssxTest.keys.delete('KeyZ'); window.__ssxTest.keys.delete('KeyC'); window.__ssxTest.center() })
    await page2.keyboard.down('Space')
    await page2.waitForTimeout(500)
    await page2.keyboard.up('Space')
    if (!stickBox) return null
    await page2.mouse.move(stickBox.x, stickBox.y)
    await page2.mouse.down()
    if (tiltFwd) await page2.mouse.move(stickBox.x, stickBox.y - 26, { steps: 4 })
    await page2.keyboard.down('KeyZ')
    await page2.waitForTimeout(160)
    const f = await page2.evaluate(() => window.__ssxTest.probe().p)
    await page2.keyboard.up('KeyZ')
    await page2.mouse.up()
    return f
}
let front = null
for (let i = 0; i < 3 && !(front && front.air && front.flip < -20); i++) {
    front = await tiltFlip(true)
    if (!front) break
    await page2.waitForTimeout(250)
}
r.check('FLIP + forward stick tilt banks a FRONT-flip (flip ledger negative)',
    !!(front && front.air && front.flip < -20),
    front ? `air ${front.air} flip ${front.flip.toFixed(0)}` : 'no air')
let backF = null
for (let i = 0; i < 3 && !(backF && backF.air && backF.flip > 20); i++) {
    backF = await tiltFlip(false)
    if (!backF) break
    await page2.waitForTimeout(250)
}
r.check('FLIP alone (neutral stick) still throws the BACK flip (ledger positive)',
    !!(backF && backF.air && backF.flip > 20),
    backF ? `air ${backF.air} flip ${backF.flip.toFixed(0)}` : 'no air')

// wipeout: shove the rider past the valley-wall line — the crash must throw a
// spray blast and tear the board off (debris), not just freeze the rider.
const crashes0 = await page2.evaluate(() => window.__ssxTest.probe().p.crashes)
await page2.evaluate(() => window.__ssxTest.nudgeWall())
let wDebris = 0; let wSpray = 0; let wCrashes = crashes0
for (let i = 0; i < 12 && !(wDebris >= 1 && wCrashes > crashes0); i++) {
    await page2.waitForTimeout(300)
    const w = await page2.evaluate(() => ({ w: window.__ssxTest.wipeout(), c: window.__ssxTest.probe().p.crashes }))
    wDebris = Math.max(wDebris, w.w.debris)
    wSpray = Math.max(wSpray, w.w.spray)
    wCrashes = Math.max(wCrashes, w.c)
}
r.check('wall crash bumps the crash ledger', wCrashes > crashes0, `${crashes0} -> ${wCrashes}`)
r.check('wipeout tears the board off (debris flies)', wDebris >= 1, String(wDebris))
r.check('wipeout throws a snow blast (live spray particles)', wSpray >= 12, String(wSpray))

// #10101 scout round 13: presence is not tappability. #10021 moved the stick
// row into the VC actzone's lane, and the actzone — the bar's duplicate A/B,
// the SAME codes chips 1-2 carry (#3108) — sat on top of GRAB/FLIP/INV and
// swallowed their taps: a stick player's grab landed as BST, a tap on INV
// ollied. The existence leg up top passed while three of five verbs were dead.
// hideActions retires the actzone on the stick arm; this leg pins the law:
// every chip wins its OWN hit-test, and no actzone is aboard to bury them.
//
// The leg needs its own TOUCH page, and it runs LAST on purpose: the legs
// above ride page2's live warmup at a fixed course timeline, and this page's
// entry flow would shift it (the position-sensitive legs went red when it
// ran mid-script). VirtualControls also self-hides on a trusted keydown (the
// desktop law — a physical keyboard means no touch pad), and page2 entered by
// keyboard, so page2 can never show the actzone at all. The burial lived on
// phones, which send no keydowns — this page enters by tap (attract → card),
// the environment where the law actually bites.
const page3 = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
page3.on('pageerror', () => { pageErrors++ })
await page3.goto(`${URL}&touchpad=1&padtype=stick`, { waitUntil: 'load' })
await page3.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
await page3.waitForTimeout(1000)
await page3.touchscreen.tap(195, 422) // attract: any tap starts
for (let i = 0; i < 40; i++) { if ((await page3.evaluate(() => window.__ssxTest.probe().screen)) !== 'attract') break; await page3.waitForTimeout(150) }
const card3 = await page3.evaluate(() => { const b = document.querySelector('[data-rider]:not([data-locked])'); if (!b) return null; const rc = b.getBoundingClientRect(); return { x: rc.x + rc.width / 2, y: rc.y + rc.height / 2 } })
if (card3) await page3.touchscreen.tap(card3.x, card3.y)
await page3.waitForFunction(() => { const p = window.__ssxTest.probe(); return p.screen === 'play' && p.phase === 'run' }, null, { timeout: 15000 }).catch(() => {})
await page3.waitForTimeout(900)
const chipHits = await page3.evaluate(() => Array.from(document.querySelectorAll('[data-ssx-trick]')).map((b) => {
    const rc = b.getBoundingClientRect()
    const win = document.elementsFromPoint(rc.x + rc.width / 2, rc.y + rc.height / 2).find((e) => e.dataset && (e.dataset.ssxTrick || e.dataset.vc))
    return `${b.dataset.ssxTrick}:${win ? (win.dataset.ssxTrick ? 'chip' : 'vc=' + win.dataset.vc) : 'none'}`
}))
const actzoneGone = await page3.evaluate(() => !document.querySelector('[data-vc="actzone"]'))
// #11135: the count is derived from the declared row, not hardcoded at 5 —
// #10692's PUNCH join made the sixth chip stale here.
r.check('stick chips are TAPPABLE — every chip wins its own hit-test, actzone retired on the arm (#10101; count derived #11135)',
    chipHits.length === padCodes.length && chipHits.every((h) => h.endsWith(':chip')) && actzoneGone, chipHits.join(' '))

// scout r28 (#11129) — the phone FULL pad's steer anchor on the brightest
// surface on the shelf: SSX's snow is the brightest by its own look law, and
// the floating stick's white well ghosts to nothing on it — #7444's "a dim
// disc a thumb can find" fails in intent, not in letter. SSX passes
// stickWell, flooring the zone with #894's own dark radial so the ring and
// knob keep the family glass. The leg reads the cure off the live DOM on the
// phone portrait page (the FULL pad is the phone default): the well exists
// inside the fixed-stick zone and is painted. Pre-fix this leg is red (no
// well node at all).
const page5 = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
page5.on('pageerror', () => { pageErrors++ })
await page5.goto(`${URL}&touchpad=1`, { waitUntil: 'load' })
await page5.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
await page5.waitForTimeout(800)
await page5.touchscreen.tap(195, 422) // attract: any tap starts
for (let i = 0; i < 40; i++) { if ((await page5.evaluate(() => window.__ssxTest.probe().screen)) !== 'attract') break; await page5.waitForTimeout(150) }
const card5 = await page5.evaluate(() => { const b = document.querySelector('[data-rider]:not([data-locked])'); if (!b) return null; const rc = b.getBoundingClientRect(); return { x: rc.x + rc.width / 2, y: rc.y + rc.height / 2 } })
if (card5) await page5.touchscreen.tap(card5.x, card5.y)
await page5.waitForFunction(() => { const p = window.__ssxTest.probe(); return p.screen === 'play' && p.phase === 'run' }, null, { timeout: 15000 }).catch(() => {})
await page5.waitForTimeout(600)
const well = await page5.evaluate(() => {
    const w = document.querySelector('[data-vc="fixedstick"] [data-stick-well="1"]')
    if (!w) return null
    return { bg: getComputedStyle(w).backgroundImage.slice(0, 30), vis: getComputedStyle(w).visibility }
})
r.check("phone FULL-pad stick wears SSX's dark well on the snow (#11129)", !!well && well.bg.includes('radial-gradient') && well.vis !== 'hidden', JSON.stringify(well))

// #10135 — the landscape select column: the outer scrolls, the inner centers.
// justify-center on an overflow-visible box clipped the header off-screen on a
// landscape phone (rect probe: header at −60, 2P chip + hint below the fold,
// unreachable in both directions). This page is the orientation the law bites
// in — 844×390, fine pointer so the 2P chip renders — and it reads the cure
// off the live DOM: the container is not overflow-visible, the header is on
// screen at scroll 0, and a scroll to the bottom brings the chip + hint into
// view. Pre-fix this leg is red on the exact burial (headerTop < 0,
// overflowY visible).
const page4 = await browser.newPage({ viewport: { width: 844, height: 390 } })
page4.on('pageerror', () => { pageErrors++ })
await page4.goto(URL, { waitUntil: 'load' })
await page4.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
await page4.waitForTimeout(600)
await page4.keyboard.press('ArrowRight') // attract -> select
for (let i = 0; i < 40; i++) { if ((await page4.evaluate(() => window.__ssxTest.probe().screen)) === 'select') break; await page4.waitForTimeout(150) }
const sel = await page4.evaluate(() => {
    const cont = document.querySelector('[data-screen="select"]')
    if (!cont) return null
    const cs = getComputedStyle(cont)
    const divs = [...cont.querySelectorAll('div')]
    const header = divs.find((d) => d.textContent.trim() === 'CHARACTER SELECT')
    const headerTop = header ? header.getBoundingClientRect().top : -999
    const scrollable = cont.scrollHeight > cont.clientHeight
    cont.scrollTop = cont.scrollHeight // the bottom of the column must be reachable
    const inView = (el) => { const rc = el.getBoundingClientRect(); return rc.top >= -1 && rc.bottom <= innerHeight + 1 }
    const chip = cont.querySelector('[data-toggle-2p]')
    const hint = divs[divs.length - 1]
    return { overflowY: cs.overflowY, headerTop: Math.round(headerTop), scrollable, chipInView: chip ? inView(chip) : null, hintInView: inView(hint) }
})
r.check('the landscape select column scrolls instead of clipping its header (#10135)',
    !!sel && sel.overflowY !== 'visible' && sel.headerTop >= 0 && sel.scrollable && sel.chipInView === true && sel.hintInView === true,
    sel ? JSON.stringify(sel) : 'no select screen')

// #11187 — compact landscape: the WATCH pill must clear the shell footer band.
// Round 29's scout (844×390, trusted touch): the corridor pill (#3960's compact
// placement, bottom 2rem — the footer's own anchor) painted over the
// JALFERN.COM / SSX footer line: chrome over chrome, both harder to read at a
// glance than either needs to be. The lift docks the pill in the one clear
// strip — above the footer text, below the TILT trick row (8.25rem). Two arms
// read the live DOM mid-run: FULL (footer + VC-bar clearance) and TILT (the
// centred trick row joins the measurement, and must actually be there). Both
// arms are red pre-fix on the exact overlap.
{
    const pillArm = async (qs, armName) => {
        const p6 = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
        p6.on('pageerror', () => { pageErrors++ })
        await p6.goto(`${URL}&${qs}`, { waitUntil: 'load' })
        await p6.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
        await p6.waitForTimeout(800)
        await p6.touchscreen.tap(422, 195) // attract: any tap starts
        for (let i = 0; i < 40; i++) { if ((await p6.evaluate(() => window.__ssxTest.probe().screen)) !== 'attract') break; await p6.waitForTimeout(150) }
        const card6 = await p6.evaluate(() => { const b = document.querySelector('[data-rider]:not([data-locked])'); if (!b) return null; const rc = b.getBoundingClientRect(); return { x: rc.x + rc.width / 2, y: rc.y + rc.height / 2 } })
        if (card6) await p6.touchscreen.tap(card6.x, card6.y)
        await p6.waitForFunction(() => { const q = window.__ssxTest.probe(); return q.screen === 'play' && q.phase === 'run' }, null, { timeout: 20000 }).catch(() => {})
        await p6.waitForTimeout(900)
        const g6 = await p6.evaluate(() => {
            const rc = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }
            const ov = (a, b) => (a && b)
                ? Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
                : 0
            const footer = document.querySelector('[data-footer="1"]')
            const parts = [footer?.querySelector('h1'), footer?.querySelector('p')].filter(Boolean).map(rc)
            const text = parts.length ? { x: Math.min(...parts.map((q) => q.x)), y: Math.min(...parts.map((q) => q.y)), w: Math.max(...parts.map((q) => q.x + q.w)) - Math.min(...parts.map((q) => q.x)), h: Math.max(...parts.map((q) => q.y + q.h)) - Math.min(...parts.map((q) => q.y)) } : null
            const btns = Array.from(document.querySelectorAll('button'))
            const pill = rc(btns.find((b) => /WATCH/i.test(b.textContent || '')))
            const chips = Array.from(document.querySelectorAll('[data-ssx-trick]')).map(rc)
            // pad leaves, padfitcheck's own skip set: the containers ('1',
            // actzone, stick, facediamond) would flag everything inside them —
            // only the leaf targets can cover the pill.
            const skipVc = new Set(['1', 'actzone', 'stick', 'facediamond'])
            const leaves = Array.from(document.querySelectorAll('[data-vc]'))
                .filter((el) => !skipVc.has(el.getAttribute('data-vc')))
                .map(rc)
            return {
                pill,
                onScreen: !!pill && pill.x >= -1 && pill.y >= -1 && pill.x + pill.w <= innerWidth + 1 && pill.y + pill.h <= innerHeight + 1,
                footerOverlap: text ? ov(pill, text) : null,
                chipOverlap: chips.reduce((m, c) => Math.max(m, ov(pill, c)), 0),
                leafOverlap: leaves.reduce((m, c) => Math.max(m, ov(pill, c)), 0),
                chipCount: chips.length,
            }
        })
        r.check(`${armName} 844×390: the WATCH pill clears the footer text, the trick row and the pad (#11187)`,
            !!g6 && g6.onScreen && g6.footerOverlap === 0 && g6.chipOverlap === 0 && g6.leafOverlap === 0 && (armName !== 'TILT' || g6.chipCount > 0),
            g6 ? JSON.stringify({ onScreen: g6.onScreen, footerOverlap: Math.round(g6.footerOverlap ?? -1), chipOverlap: Math.round(g6.chipOverlap), leafOverlap: Math.round(g6.leafOverlap), chips: g6.chipCount }) : 'no measurement')
        await p6.close()
    }
    await pillArm('touchpad=1', 'FULL')
    await pillArm('touchpad=1&padtype=tilt', 'TILT')
}

// ---- #12528: the heat-end card scopes its three places ----
// Scout round 37 (#12528, slot c): the interlude card carried THREE places in
// three scopes with nothing marking which quantity belonged where — the yellow
// line is THIS HEAT's place, the rows are the cumulative tourney book, the
// footer is the cut law's verdict. In heat 1 the scopes agree by accident
// (one heat banked); from heat 2 the yellow line and the rows' order diverge
// and one card reads as a contradiction. The fix is labels, not numbers
// (#7893's spirit): this leg books a heat with the finishNow lever, reads the
// live interlude DOM and pins the scopes — plus the numbers staying put.
{
    const p7 = await browser.newPage({ viewport: { width: 900, height: 640 } })
    p7.on('pageerror', () => { pageErrors++ })
    await p7.goto(URL, { waitUntil: 'load' })
    await p7.waitForFunction(() => !!window.__ssxTest, null, { timeout: 15000 })
    await p7.keyboard.press('ArrowRight') // attract -> select (#8002 item 4)
    for (let i = 0; i < 40; i++) { if ((await p7.evaluate(() => window.__ssxTest.probe().screen)) === 'select') break; await p7.waitForTimeout(150) }
    await p7.keyboard.press('Space') // confirm -> RACE; first race of a session opens on the warmup
    await p7.waitForFunction(() => { const q = window.__ssxTest.probe(); return q.screen === 'play' && q.phase === 'run' }, null, { timeout: 30000 })
    // the practice line books the warmup and chains the session's first heat (#8002 item 5)
    await p7.evaluate(() => window.__ssxTest.finishNow())
    await p7.waitForFunction(() => { const q = window.__ssxTest.probe(); return q.mode === 'race' && q.phase === 'run' && q.heat === 0 }, null, { timeout: 40000 })
    await p7.evaluate(() => window.__ssxTest.finishNow())
    await p7.waitForFunction(() => !!document.querySelector('[data-heatend="1"]'), null, { timeout: 30000 })
    const txt = await p7.evaluate(() => document.querySelector('[data-heatend="1"]').innerText)
    const rows = await p7.evaluate(() => [...document.querySelectorAll('[data-heatend="1"] .tabular-nums')].map((el) => Number(el.textContent)))
    r.check('#12528 the heat-end card names each place\'s scope — THIS HEAT on the yellow line, TOURNEY on the rows',
        /THIS HEAT · YOU FINISHED P\d/.test(txt) && /TOURNEY · CUMULATIVE POINTS/.test(txt), txt.replace(/\n/g, ' | ').slice(0, 200))
    r.check('#12528 the scopes are labels, not numbers — the YOU row still banks the heat\'s 10 pts and the footer reads NEXT HEAT LOADING',
        rows[0] === 10 && /NEXT HEAT LOADING/.test(txt), JSON.stringify({ rows, tail: txt.split('\n').pop() }))
    await p7.close()
}

r.check('zero page errors', pageErrors === 0, String(pageErrors))
await page.close()
await page2.close()
await page3.close()
await page4.close()
await browser.close()
r.exit()
